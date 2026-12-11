#!/usr/bin/env python3
"""Build, compare, publish, and restore a Roda InfinityFree release."""

import argparse
from contextlib import contextmanager
from datetime import datetime, timezone
from fcntl import LOCK_EX, LOCK_NB, flock
from ftplib import FTP, FTP_TLS, all_errors, error_perm, error_reply
from getpass import getpass
from hashlib import sha256
from io import BytesIO
import json
import os
from pathlib import Path, PurePosixPath
import re
import ssl
import subprocess
import sys
from tempfile import TemporaryDirectory
from uuid import uuid4
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

DEPLOY = Path(__file__).resolve().parent
SOURCE = DEPLOY.parent
HOST = 'ftpupload.net'
USERNAME = 'if0_43581282'
WEBROOT = '/htdocs'
STATE = Path(os.environ.get('XDG_STATE_HOME') or (Path.home() / '.local/state')) / 'roda/releases'
DEFAULT_BUNDLE = STATE / 'roda-htdocs.zip'
ASSETS = ('workspace.css', 'premium.css', 'session.js', 'booking-calendar.js', 'booking-timeline.js', 'pickup-map.js', 'customer-icons.js', 'payment-ui.js', 'experience.js', 'journey.js')
PHOTOS = tuple(f'fleet-photos/{car}.webp' for car in (
    'alza', 'ativa', 'axia', 'bezza', 'city', 'corolla', 'corolla-cross', 'hrv',
    'innova', 'myvi', 'saga', 'vellfire', 'vios', 'x50', 'x70', 'yaris',
))
OWNER_PHOTOS = tuple(f'owner-photos/{photo}.webp' for photo in ('portrait', 'sports-car', 'mirror', 'campus', 'navy-suit'))
OCR_FILES = tuple(f'ocr/{name}' for name in (
    'LICENSE.txt', 'SOURCES.txt', 'tesseract.min.js', 'tesseract.min.js.LICENSE.txt', 'worker.min.js', 'worker.min.js.LICENSE.txt',
    'tesseract-core-lstm.js', 'tesseract-core-lstm.wasm', 'eng.traineddata.gz', 'msa.traineddata.gz',
))
FILES = (
    *PHOTOS, *OWNER_PHOTOS, 'fleet-photos/credits.html', 'home-hero.webp', 'home-backdrop.webp', 'vehicle-placeholder.svg', *ASSETS,
    'host.php', 'db-runtime.php', 'fleet.php', 'modules.php', 'licence-verification.php', 'licence-evidence.php', 'licence-scan.js', 'licence-layout.js', *OCR_FILES,
    'api.php', 'portal.php', 'vehicle-upload.php',
    'staff/guard.php', 'staff/fleet-ui.js', 'staff/licence-ui.js', 'staff/licence-review.js',
    'staff/login.php', 'staff/dashboard.php', 'staff/dashboard.js', 'staff/booking-register.js', 'staff/booking-details.js', 'staff/payment-register.js', 'staff/overview.js', 'staff/workspace.css',
    'admin/.htaccess', 'index.html',
)


DATA_CLOSED = (ConnectionResetError, BrokenPipeError, ssl.SSLEOFError)


class SecureFTP(FTP_TLS):
    def ntransfercmd(self, cmd, rest=None):
        if not self._prot_p:
            raise ValueError('Encrypted FTP data transfers must be enabled before downloading or uploading.')
        try:
            connection, size = FTP.ntransfercmd(self, cmd, rest)
        except (OSError, EOFError) as error:
            raise OSError(f'Open passive data socket: {error}') from error
        try:
            # Some explicit FTPS servers require the data socket to resume the control session.
            connection = self.context.wrap_socket(connection, server_hostname=self.host, session=self.sock.session)
        except (OSError, EOFError) as error:
            connection.close()
            raise OSError(f'Negotiate TLS on passive data socket: {error}') from error
        return connection, size

    def finish_transfer(self, connection):
        try:
            connection.unwrap().close()
        except DATA_CLOSED:
            # The data may be complete even when a host omits the TLS close notification.
            pass
        try:
            response = self.voidresp()
        except all_errors as error:
            raise OSError(f'Confirm transfer on the FTP control connection: {error}') from error
        if response[:3] not in {'226', '250'}:
            raise error_reply(response)

    def download(self, name):
        self.voidcmd('TYPE I')
        try:
            expected = self.size(name)
        except error_perm as error:
            if not_found(error):
                raise
            # RETR can report a precise file-not-found error when SIZE gives a generic denial.
            expected = None
        if expected is not None and not 0 <= expected <= file_limit(name):
            raise ValueError(f'Unexpected remote file size for {name}: {expected}')
        received = BytesIO()
        connection, announced_size = self.ntransfercmd(f'RETR {name}')
        with connection:
            if expected is None:
                expected = announced_size
            if expected is None or not 0 <= expected <= file_limit(name):
                raise ValueError(f'Could not verify the remote file size for {name}.')
            try:
                while chunk := connection.recv(65536):
                    received.write(chunk)
                    if received.tell() > expected:
                        raise OSError('Remote file grew during download.')
            except DATA_CLOSED as error:
                if received.tell() != expected:
                    raise OSError(f'Receive file data ({received.tell()}/{expected} bytes): {error}') from error
            if received.tell() != expected:
                raise OSError(f'Incomplete download ({received.tell()}/{expected} bytes).')
            self.finish_transfer(connection)
        return received.getvalue()

    def upload(self, name, data):
        self.voidcmd('TYPE I')
        with self.transfercmd(f'STOR {name}') as connection:
            connection.sendall(data)
            self.finish_transfer(connection)


@contextmanager
def ftp_step(label):
    try:
        yield
    except all_errors as error:
        raise OSError(f'{label}: {error}') from error


def digest(data):
    return sha256(data).hexdigest() if data is not None else None


def write_zip(path, files):
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    with TemporaryDirectory(dir=path.parent) as scratch:
        temporary = Path(scratch) / path.name
        with ZipFile(temporary, 'w', ZIP_DEFLATED, compresslevel=9) as archive:
            for name, data in files.items():
                entry = ZipInfo(name)
                entry.external_attr = 0o100644 << 16
                archive.writestr(entry, data, compress_type=ZIP_DEFLATED, compresslevel=9)
        temporary.chmod(0o600)
        os.replace(temporary, path)


def file_limit(name):
    return 1_000_000 if PurePosixPath(name).suffix in {'.html', '.php', '.js'} else 10_000_000


def read_zip(path, allowed, *, allow_empty=False):
    with ZipFile(path) as archive:
        names = archive.namelist()
        if len(names) != len(set(names)) or not set(names) <= allowed:
            raise ValueError('Archive contains duplicate or unexpected paths.')
        for item in archive.infolist():
            if item.file_size > file_limit(item.filename) or (item.file_size == 0 and not allow_empty):
                raise ValueError(f'Archive member has an unsupported size: {item.filename}')
        return {name: archive.read(name) for name in names}


def check_syntax(root):
    for name in FILES:
        path = root / name
        if path.suffix == '.php':
            subprocess.run(['php', '-l', str(path)], check=True, stdout=subprocess.DEVNULL)
        elif path.suffix == '.js':
            subprocess.run(['node', '--check', str(path)], check=True)
        if path.suffix in {'.html', '.php'}:
            inline = re.findall(r'<script(?:\s[^>]*)?>(.*?)</script>', path.read_text(), re.S | re.I)
            for number, script in enumerate(inline, 1):
                if script.strip():
                    result = subprocess.run(['node', '--check'], input=script, text=True, capture_output=True)
                    if result.returncode:
                        raise ValueError(f'{name}, inline script {number}: {result.stderr.strip()}')


def build(path):
    with TemporaryDirectory(prefix='roda-build-') as scratch:
        stage = Path(scratch)
        for name in FILES:
            if name == 'host.php':
                continue
            if name == 'admin/.htaccess':
                retired = stage / name
                retired.parent.mkdir(parents=True, exist_ok=True)
                retired.write_bytes((DEPLOY / 'retired-workspace.htaccess').read_bytes())
                continue
            original = SOURCE / ('SistemSewaanKereta.html' if name == 'index.html' else name)
            if not original.is_file() or original.resolve() != original:
                raise ValueError(f'Expected a regular source file: {original}')
            staged = stage / original.relative_to(SOURCE)
            staged.parent.mkdir(parents=True, exist_ok=True)
            staged.write_bytes(original.read_bytes())
        patch = DEPLOY / 'infinityfree.patch'
        result = subprocess.run(['git', 'apply', '--whitespace=nowarn', str(patch)], cwd=stage, capture_output=True, text=True)
        if result.returncode:
            raise ValueError('Hosted patch conflicts with the current source. Reconcile it before publishing.\n' + result.stderr.strip())
        index = stage / 'index.html'
        html = (stage / 'SistemSewaanKereta.html').read_text()
        browser_key = os.environ.get('RODA_GOOGLE_MAPS_BROWSER_KEY')
        if browser_key:
            if not re.fullmatch(r'[A-Za-z0-9_-]+', browser_key):
                raise ValueError('The Google Maps browser key has an invalid format.')
            html, matches = re.subn(
                r'(name="roda-google-maps-browser-key" content=")"',
                lambda match: f'{match[1]}{browser_key}"', html,
            )
            if matches != 1:
                raise ValueError('Expected one Google Maps browser key field on the homepage.')
        for asset in ASSETS:
            version = digest((stage / asset).read_bytes())[:12]
            markup = rf'((?:src|href)="{re.escape(asset)})(?:\?v=[^"&]+)?"'
            html, matches = re.subn(markup, lambda match: f'{match[1]}?v={version}"', html)
            if matches != 1:
                raise ValueError(f'Expected one homepage reference to {asset}.')
        index.write_text(html)
        check_syntax(stage)
        files = {name: (stage / name).read_bytes() for name in FILES}
        for name, data in files.items():
            if not 0 < len(data) <= file_limit(name):
                raise ValueError(f'File exceeds InfinityFree’s size limit or is empty: {name}')
        write_zip(path, files)
    print(f'Built {path} ({len(files)} files, SHA-256 {digest(path.read_bytes())})')


@contextmanager
def open_ftp(password, tls12=False):
    context = ssl.create_default_context()
    if tls12:
        context.maximum_version = ssl.TLSVersion.TLSv1_2
    ftp = SecureFTP(context=context, timeout=15)
    try:
        with ftp_step(f'Connect to {HOST}:21'):
            ftp.connect(HOST, 21)
        with ftp_step('Verify TLS on the FTP control connection'):
            ftp.auth()
        print(f'Connected over {ftp.sock.version()}.', flush=True)
        if password is not None:
            with ftp_step('Sign in to the InfinityFree hosting account'):
                ftp.login(USERNAME, password)
            print('Signed in to InfinityFree.', flush=True)
            with ftp_step('Enable encrypted data transfers and open /htdocs'):
                ftp.prot_p()
                ftp.cwd(WEBROOT)
        yield ftp
    finally:
        ftp.close()


@contextmanager
def connected(login=True):
    password = None
    if login:
        if not sys.stdin.isatty():
            raise ValueError('Run this command in a terminal to enter the InfinityFree hosting password privately.')
        password = getpass(f'InfinityFree hosting password for {USERNAME}: ')
        if not password:
            raise ValueError('A hosting password is required.')
    for tls12 in ((False, True) if login else (False,)):
        with open_ftp(password, tls12) as ftp:
            homepage = None
            if login:
                version = ftp.sock.version()
                try:
                    homepage = fetch(ftp, 'index.html')
                except OSError as error:
                    if tls12 or version != 'TLSv1.3':
                        raise
                    print(f'{error}\nRetrying the read-only preflight with TLS 1.2.', flush=True)
                    continue
                if not homepage or b'Roda' not in homepage:
                    raise ValueError('The FTP webroot did not contain the Roda homepage.')
            yield ftp, homepage
            return


def not_found(error):
    return str(error).startswith('550 ') and bool(re.search(r'no such file|not found|does not exist', str(error), re.I))


def fetch(ftp, name):
    try:
        return ftp.download(name)
    except error_perm as error:
        if not_found(error):
            return None
        raise OSError(f'Read {name} over the encrypted FTP data connection: {error}') from error
    except all_errors as error:
        raise OSError(f'Read {name} over the encrypted FTP data connection: {error}') from error


def ensure_parent(ftp, name):
    parent = str(PurePosixPath(name).parent)
    if parent == '.':
        return
    root = ftp.pwd()
    try:
        ftp.cwd(parent)
    except error_perm as error:
        if not not_found(error):
            raise
        ftp.mkd(parent)
    else:
        ftp.cwd(root)


def put(ftp, name, data):
    ensure_parent(ftp, name)
    path = PurePosixPath(name)
    temporary = str(path.with_name(f'{path.stem}.roda-{uuid4().hex}{path.suffix}'))
    renamed = False
    try:
        with ftp_step(f'Upload {name} over the encrypted FTP data connection'):
            ftp.upload(temporary, data)
        if fetch(ftp, temporary) != data:
            raise OSError(f'Temporary upload did not verify: {name}')
        with ftp_step(f'Activate {name} on the server'):
            ftp.rename(temporary, name)
        renamed = True
        if fetch(ftp, name) != data:
            raise OSError(f'Published bytes did not verify: {name}')
    finally:
        if not renamed:
            try:
                ftp.delete(temporary)
            except all_errors as error:
                if not not_found(error):
                    print(f'Could not clean temporary file {temporary}: {error}', file=sys.stderr)


def differences(ftp, release):
    result = {}
    for name in FILES:
        before = fetch(ftp, name)
        if before != release[name]:
            result[name] = before
            print(f'{"ADD" if before is None else "UPDATE":6} {name}')
    if not result:
        print('All managed files already match the release.')
    return result


def restore_paths(ftp, backup, after, names):
    checked = {}
    for name in names:
        current = fetch(ftp, name)
        previous = backup.get(name)
        if current == previous:
            continue
        if digest(current) != after[name]:
            raise OSError(f'File changed since release. Restore stopped at {name}.')
        checked[name] = previous
    for name, previous in checked.items():
        if previous is None:
            ftp.delete(name)
        else:
            put(ftp, name, previous)
        if fetch(ftp, name) != previous:
            raise OSError(f'Restore did not verify: {name}')


def publish(ftp, release, changed):
    stamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')
    rollback = STATE / f'rollback-{stamp}-{uuid4().hex[:8]}.zip'
    backup = {name: before for name, before in changed.items() if before is not None}
    after = {name: digest(release[name]) for name in changed}
    write_zip(rollback, {'rollback.json': json.dumps(after).encode(), **backup})
    print(f'Rollback copy: {rollback}', flush=True)
    attempted = []
    try:
        for name, before in changed.items():
            if fetch(ftp, name) != before:
                raise OSError(f'Live file changed during deployment: {name}')
            attempted.append(name)
            put(ftp, name, release[name])
    except (Exception, KeyboardInterrupt):
        try:
            restore_paths(ftp, backup, after, reversed(attempted))
            print('Previous files restored.')
        except Exception as restore_error:
            print(f'Automatic restore was incomplete: {restore_error}. Use {rollback}.', file=sys.stderr)
        raise
    print(f'Published and verified {len(changed)} file(s). Open https://roda-car-rental.site.je/ to check the site.')


def browser_delta(work):
    files = read_zip(work / 'release.zip', set(FILES))
    if set(files) != set(FILES):
        raise ValueError('Browser deployment expected a complete release ZIP.')
    previous = {}
    for name in FILES:
        path = work / 'before' / name
        if path.is_file():
            previous[name] = path.read_bytes()
    if b'Roda' not in previous.get('index.html', b''):
        raise ValueError('Could not back up the live Roda homepage. Upload stopped.')
    changes = {name: data for name, data in files.items() if previous.get(name) != data}
    if changes:
        stamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')
        backup = STATE / f'browser-rollback-{stamp}-{uuid4().hex[:8]}.zip'
        write_zip(backup, {name: previous[name] for name in changes if name in previous})
        write_zip(work / 'roda-update.zip', changes)
        print(f'Rollback copy: {backup}', flush=True)
        for name in changes:
            print(f'{"UPDATE" if name in previous else "ADD":6} {name}', flush=True)
    (work / 'changes.json').write_text(json.dumps(list(changes)))


def browser_publish():
    state = STATE.parent
    state.mkdir(mode=0o700, parents=True, exist_ok=True)
    lock = state / 'browser-release.lock'
    with lock.open('a') as guard:
        try:
            flock(guard, LOCK_EX | LOCK_NB)
        except BlockingIOError as error:
            raise ValueError('A Roda browser deployment is already running.') from error
        build(DEFAULT_BUNDLE)
        with TemporaryDirectory(prefix='roda-browser-', dir=state) as directory:
            work = Path(directory)
            (work / 'release.zip').write_bytes(DEFAULT_BUNDLE.read_bytes())
            files = read_zip(work / 'release.zip', set(FILES))
            (work / 'release.json').write_text(json.dumps({name: digest(data) for name, data in files.items()}))
            browser = DEPLOY / 'file-manager.cjs'
            code = subprocess.run(['node', str(browser), str(work), str(state), sys.executable, __file__]).returncode
            if code:
                raise SystemExit(code)


def main():
    if len(sys.argv) == 3 and sys.argv[1] == '_browser-delta':
        browser_delta(Path(sys.argv[2]))
        return
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='command', required=True)
    for command in ('build', 'plan', 'publish'):
        sub = commands.add_parser(command)
        sub.add_argument('archive', nargs='?', type=Path, help=f'Use a specific ZIP. Default: {DEFAULT_BUNDLE}')
    commands.add_parser('probe')
    commands.add_parser('browser', help='Build and publish through the InfinityFree browser File Manager')
    commands.add_parser('check', help='Sign in and read the live homepage without uploading')
    commands.add_parser('restore').add_argument('archive', type=Path)
    args = parser.parse_args()
    if args.command == 'browser':
        browser_publish()
        return
    if args.command == 'build':
        build((args.archive or DEFAULT_BUNDLE).expanduser())
        return
    if args.command == 'probe':
        with connected(login=False) as (ftp, _):
            print(f'{HOST}:21 supports verified explicit FTPS ({ftp.sock.version()}).')
        return
    if args.command == 'check':
        with connected() as (_, homepage):
            print(f'Read /htdocs/index.html over encrypted FTPS ({len(homepage)} bytes). No files changed.')
        return
    if args.archive is None:
        build(DEFAULT_BUNDLE)
    restoring = args.command == 'restore'
    allowed = set(FILES) | ({'rollback.json'} if restoring else set())
    files = read_zip((args.archive or DEFAULT_BUNDLE).expanduser(), allowed, allow_empty=restoring)
    if args.command == 'restore':
        after = json.loads(files.pop('rollback.json'))
        if not isinstance(after, dict) or not set(files) <= set(after) <= set(FILES):
            raise ValueError('Invalid rollback file list.')
        if any(not isinstance(value, str) or not re.fullmatch(r'[a-f0-9]{64}', value) for value in after.values()):
            raise ValueError('Invalid rollback hashes.')
        with connected() as (ftp, _):
            restore_paths(ftp, files, after, [name for name in reversed(FILES) if name in after])
        print('Rollback verified.')
        return
    if set(files) != set(FILES):
        raise ValueError('Expected a complete deployment bundle built by this tool.')
    with connected() as (ftp, _):
        changed = differences(ftp, files)
        if args.command == 'publish' and changed:
            publish(ftp, files, changed)


if __name__ == '__main__':
    try:
        main()
    except KeyboardInterrupt:
        sys.exit('Interrupted.')
    except Exception as error:
        sys.exit(f'Release failed: {error}')
