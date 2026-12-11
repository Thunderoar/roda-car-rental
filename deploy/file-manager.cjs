'use strict';

const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { existsSync, mkdirSync, readFileSync } = require('node:fs');
const { homedir } = require('node:os');
const { basename, dirname, join } = require('node:path');

const account = 'https://dash.infinityfree.com/accounts/if0_43581282';
const production = {
    account,
    managerLink: `${account}/filemanager`,
    managerOrigin: 'https://filemanager.ai',
    site: 'https://roda-car-rental.site.je/',
};
const fileRow = (page, name) => page.getByRole('row', { name: `${name}, file`, exact: true });
const folderRow = (page, name) => page.getByRole('row', { name: `${name}, folder`, exact: true });
const hash = path => existsSync(path) ? createHash('sha256').update(readFileSync(path)).digest('hex') : null;
const json = path => JSON.parse(readFileSync(path, 'utf8'));

function loadPlaywright(state) {
    const packageName = 'playwright';
    const bundled = join(homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
    const runtime = join(state, 'browser-runtime');
    const installed = join(runtime, 'node_modules', packageName);
    for (const candidate of [packageName, installed, bundled]) {
        try {
            return require(candidate);
        } catch (error) {
            if (error.code !== 'MODULE_NOT_FOUND') throw error;
        }
    }
    console.log('Installing Playwright in the local Roda deployment directory.');
    mkdirSync(runtime, { recursive: true, mode: 0o700 });
    execFileSync('npm', ['install', '--prefix', runtime, '--no-save', '--no-audit', '--no-fund', 'playwright@1.62.1'], { stdio: 'inherit' });
    return require(installed);
}

async function openManager(context, urls) {
    const dashboard = context.pages()[0] || await context.newPage();
    await dashboard.goto(urls.account, { waitUntil: 'domcontentloaded' });
    if (dashboard.url() !== urls.account) {
        console.log('Sign in to InfinityFree in the browser window. This command will continue after sign-in.');
        const origin = new URL(urls.account).origin;
        try {
            await dashboard.waitForURL(url => url.origin === origin && /^\/accounts(?:\/|$)/.test(url.pathname), { timeout: 240_000 });
        } catch {
            throw new Error('InfinityFree sign-in did not finish. Run the command again when you can sign in.');
        }
        if (dashboard.url() !== urls.account) await dashboard.goto(urls.account, { waitUntil: 'domcontentloaded' });
    }
    const fileManager = dashboard.getByRole('link', { name: 'File Manager', exact: true }).filter({ visible: true }).first();
    const href = await fileManager.getAttribute('href');
    if (dashboard.url() !== urls.account || new URL(href, dashboard.url()).href !== urls.managerLink) {
        throw new Error('Could not verify the Roda hosting account or its File Manager link.');
    }
    const [manager] = await Promise.all([dashboard.waitForEvent('popup'), fileManager.click()]);
    await manager.waitForURL(url => url.origin === urls.managerOrigin);
    await manager.locator('#currentPath').waitFor();
    const initial = (await manager.locator('#currentPath').innerText()).trim();
    if (initial === '/') await enterFolder(manager, 'htdocs', '/htdocs');
    if (['admin', 'staff', 'fleet-photos', 'ocr', 'owner-photos'].some(folder => initial === `/htdocs/${folder}`)) {
        await enterFolder(manager, '..', '/htdocs');
    }
    await waitForDirectory(manager, '/htdocs');
    await fileRow(manager, 'index.html').waitFor();
    return manager;
}

async function waitForDirectory(page, path) {
    await page.waitForFunction(path => document.querySelector('#currentPath')?.textContent.trim() === path, path);
}

async function enterFolder(page, name, path) {
    await folderRow(page, name).getByText(name, { exact:true }).dblclick();
    await waitForDirectory(page, path);
}

async function snapshot(page, names, destination) {
    await waitForDirectory(page, '/htdocs');
    for (const folder of new Set(names.map(dirname))) {
        const namesInFolder = names.filter(name => dirname(name) === folder);
        if (!namesInFolder.length) continue;
        if (folder !== '.') {
            if (!(await folderRow(page, folder).count())) continue;
            await enterFolder(page, folder, `/htdocs/${folder}`);
            await folderRow(page, '..').waitFor();
        }
        for (const name of namesInFolder) {
            const row = fileRow(page, basename(name));
            if (!(await row.count())) continue;
            await row.getByText(basename(name), { exact: true }).click({ button: 'right' });
            const [download] = await Promise.all([
                page.waitForEvent('download', { timeout: 30000 }),
                page.getByRole('menu', { name: 'File actions context menu' }).getByRole('menuitem', { name: 'Download', exact: true }).click(),
            ]);
            const path = join(destination, name);
            mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
            await download.saveAs(path);
        }
        if (folder !== '.') {
            await enterFolder(page, '..', '/htdocs');
            await fileRow(page, 'index.html').waitFor();
        }
    }
}

async function upload(page, path) {
    await waitForDirectory(page, '/htdocs');
    await page.getByRole('button', { name: 'Upload files (Shift+U)', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Upload Files', exact: true });
    await dialog.getByRole('radio', { name: 'Upload and extract archive' }).click();
    const [chooser] = await Promise.all([
        page.waitForEvent('filechooser'),
        dialog.getByRole('button', { name: 'Select Archive File:', exact: true }).click(),
    ]);
    await chooser.setFiles(path);
    await dialog.getByRole('button', { name: 'Start upload', exact: true }).click();
    await dialog.waitFor({ state: 'hidden', timeout: 90000 });
}

async function verifySite(context, url) {
    const site = await context.newPage();
    await site.goto(url, { waitUntil: 'domcontentloaded' });
    await site.locator('#home-title, #guest-hero-title').waitFor({ timeout: 20000 });
    const cars = site.locator('#cars-grid .car-card');
    const empty = site.getByText(/Tiada kereta ditemui|No cars found/i).first();
    await cars.first().or(empty).waitFor({ timeout: 20000 });
    console.log(`Public homepage verified (${await cars.count()} visible fleet listings).`);
}

async function publishThroughBrowser(context, work, makeDelta, urls = production) {
    const manifest = json(join(work, 'release.json'));
    const names = Object.keys(manifest);
    const manager = await openManager(context, urls);
    console.log('Comparing the files in /htdocs with the release.');
    const before = join(work, 'before');
    await snapshot(manager, names, before);
    makeDelta();
    const changes = json(join(work, 'changes.json'));
    if (!changes.length) {
        console.log('All managed files already match. No upload needed.');
    } else {
        const recheck = join(work, 'recheck');
        await snapshot(manager, changes, recheck);
        for (const name of changes) {
            if (hash(join(before, name)) !== hash(join(recheck, name))) throw new Error(`Live file changed before upload: ${name}`);
        }
        console.log(`Uploading ${changes.length} changed file(s) through File Manager.`);
        await upload(manager, join(work, 'roda-update.zip'));
        const after = join(work, 'after');
        await snapshot(manager, changes, after);
        for (const name of changes) {
            if (hash(join(after, name)) !== manifest[name]) throw new Error(`Upload verification failed for ${name}. Use the printed rollback ZIP if recovery is needed.`);
        }
        console.log(`Verified ${changes.length} published file(s) byte-for-byte.`);
    }
    await verifySite(context, urls.site);
}

async function main() {
    const [work, state, python, releaseScript] = process.argv.slice(2);
    const profile = join(state, 'file-manager-profile');
    mkdirSync(profile, { recursive:true, mode:0o700 });
    const { chromium } = loadPlaywright(state);
    const browser = await chromium.launchPersistentContext(profile, {
        channel: 'chrome', headless: false, chromiumSandbox: true, acceptDownloads: true,
    });
    browser.setDefaultTimeout(15000);
    try {
        await publishThroughBrowser(browser, work, () => execFileSync(python, [releaseScript, '_browser-delta', work], { stdio: 'inherit' }));
    } finally {
        await browser.close();
    }
}

module.exports = { publishThroughBrowser };
if (require.main === module) {
    main().catch(error => {
        const message = String(error.message).replace(/(https?:\/\/[^\s'"?]+)\?[^\s'"\x1b]*/g, '$1');
        console.error(`Browser deployment failed: ${message}`);
        process.exitCode = 1;
    });
}
