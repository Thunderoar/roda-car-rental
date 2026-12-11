# Publishing Roda to InfinityFree

Run commands from the Summation source directory. The release tool uses Python 3, Git, PHP CLI and Node.js.

## One-command File Manager release

```bash
python3 deploy/release.py browser
```

This command builds the site, opens the Roda account in Chrome, compares the live webroot with the release, saves a rollback ZIP for files being replaced, and uploads a ZIP containing only the changed public files. It downloads the published files to verify their bytes and checks that the public fleet page renders. The command skips the upload when the live files already match.

The first run, or a run after the session expires, pauses at InfinityFree sign-in. Sign in in the Chrome window and the command continues automatically. The dedicated browser profile lives in your local Roda state directory and keeps sign-in separate from your regular browser. Use a graphical desktop with Google Chrome installed. If Playwright is unavailable locally, the command installs the pinned package into that same state directory with `npm`.

If a browser upload only partially completes, the command reports which file failed verification. The rollback archive contains the previous versions of files being replaced and can be uploaded with **Upload & Unzip** in `/htdocs`. The command leaves private configuration, customer uploads and the database outside the release.

## Direct FTPS

```bash
python3 deploy/release.py plan
python3 deploy/release.py publish
```

`plan` builds the current source and compares its files with the live webroot. `publish` builds again and updates only the differing files. To publish the exact ZIP you previously previewed, run `publish` with the ZIP path printed by `plan`.

Both commands prompt for Roda’s **hosting account password**, available under **FTP Details** in the InfinityFree dashboard. That password is separate from the GitHub sign-in. The prompt keeps it out of the command line and files. The target is Roda’s `if0_43581282` hosting account at `ftpupload.net:21`, using verified explicit FTPS, encrypted transfers, and `/htdocs`.

If the connection drops, run `python3 deploy/release.py check`. It signs in and reads the current homepage without making changes. Its output distinguishes the control connection, sign-in, passive socket, data-channel TLS handshake and transfer completion. If the first read fails over TLS 1.3, it retries once over TLS 1.2 with certificate verification and encryption still enabled. `probe` checks the control connection without asking for credentials. If both encrypted data connections fail, use the File Manager ZIP below.

On 9 December 2026, Roda’s hosting account authenticated successfully, and `SIZE index.html` reported 127,802 bytes. The host accepted `RETR`, but the passive TLS handshake reset before any file data arrived. Python and curl both reproduced it over the laptop’s current network, using TLS 1.2, TLS 1.3 and several passive ports. File Manager downloaded the same file successfully. That confirms the browser workflow is available on this connection. A direct FTPS check from a second network would help distinguish a network-path problem from a hosting-side one. [InfinityFree data-connection troubleshooting](https://forum.infinityfree.com/t/unable-to-ftp-for-new-account-and-domain/120145/4)

The tool saves the previous bytes locally before replacing files, verifies each upload, and updates `index.html` last. It prints the rollback ZIP location. If a publish fails, it attempts to restore the files changed by that attempt. The restore command checks for intervening edits before replacing files.

```bash
python3 deploy/release.py restore /absolute/path/to/rollback.zip
```

After publishing, open the public homepage and check the fleet photos, **Browse cars**, and the availability calendar. When the release changes accounts or checkout, also verify the affected flow with a designated test account. FTP verifies the uploaded files. Browser checks verify how the host runs them. [Live Roda](https://roda-car-rental.site.je/)

## File Manager alternative

```bash
python3 deploy/release.py build
```

On the Roda account in InfinityFree, open File Manager, enter `/htdocs`, choose **Upload & Unzip**, and select the generated `roda-htdocs.zip`. Leave the extraction folder empty to extract into `/htdocs`. Save the files you will replace before uploading through the browser. [InfinityFree backup guidance](https://forum.infinityfree.com/t/how-to-backup-your-website/49304)

The release is built from an explicit list of public files. `SistemSewaanKereta.html` becomes `index.html`. `infinityfree.patch` carries the existing hosted session, configuration, receipt and booking compatibility changes. If the patch conflicts with a source edit, reconcile and test the hosted changes before building again. The tool checks PHP and JavaScript syntax and uses asset hashes to refresh the homepage’s stylesheet and scripts when they change. Credentials, SQL files, uploads, Git metadata and the deployment tools stay outside the archive. [InfinityFree file limits](https://forum.infinityfree.com/t/file-size-and-upload-limits/49308)

## Database updates

The staff workspace starts at `/staff/login.php`. The release includes `admin/.htaccess` to block access to any files from older releases under `/admin/`. Preserve this file when publishing over an existing installation. Existing owner grants and active employee accounts carry over from the database.

Use phpMyAdmin for a release that adds or changes tables. Export the current database privately, apply the tested additive migration to the existing Roda database, and then publish the app. The rental journey migration in `migrations/004-rental-journey.sql` is already applied to the live Roda database. Code rollback restores files only. [InfinityFree database access](https://forum.infinityfree.com/t/connecting-to-mysql-from-an-external-application/49339)

Apply `migrations/007-fleet-maintenance.sql` before publishing the updated fleet maintenance form. Existing service notes stay in the history. Fresh installs get the updated fields from `database.sql`.

### Demo fleet

`demo-fleet.sql` adds the 16-car Besut campus catalog to empty `vehicles` and `vehicle_locations` tables. It belongs inside the demo seed transaction. Prices are illustrative daily rates informed by [WAHDAH's Terengganu catalog](https://www.wahdah.my/cars/terengganu). Model years, colours and odometer readings are populated for the example inventory. The photos represent the models and are credited in `fleet-photos/credits.html`. For real rental units, enter verified registration plates and replace the example data with the operator's inventory details and photos.

### Driving licence verification

Before installing the verification release on an existing database, apply `migrations/005-licence-verification.sql` and then `migrations/006-licence-evidence.sql`. Fresh installs get the same tables from `database.sql`.

Set the rules for probationary and foreign licences in the owner dashboard after checking the rental insurer's terms. With the default manual-review rules, staff record their decision for each exception. The customer sees the review status and any requested correction. Verify the driver's licence and identity at pickup or delivery before recording key handover.

Remote evidence is disabled by default. Enabling it lets staff ask for a photo for a specific pending revision. The PHP GD extension must support the accepted image formats. Photos are removed on review and become inaccessible after seven days. Evidence actions remove expired images. For physical removal on schedule even when staff are idle, arrange a database maintenance job to run `DELETE FROM licence_evidence WHERE expires_at <= UTC_TIMESTAMP()`.

## Database errors

Roda returns an error reference in the response when it catches a database or application failure. Temporary database failures return HTTP 503. Booking, payment, and licence writes have a four-second per-connection lock-wait limit and keep their transaction checks. Check the booking or payment record before repeating a write if the connection dropped.

The application records the reference, action, error category, SQLSTATE and numeric driver code in a bounded log. It excludes submitted fields and raw SQL error messages. Hosted sites write this log to `roda-runtime/application-errors.log` beside the public webroot when PHP can write there. An existing absolute directory outside the public webroot can be configured with `RODA_DB_LOG_DIR`. Otherwise the application uses the PHP error log, where available.

## Google Maps camera

The default release uses Google satellite embeds with a transition between pickup points. To enable a single Google map that pans between points, set `RODA_GOOGLE_MAPS_BROWSER_KEY` in the release environment. Use a browser key restricted to the Roda website and the Maps JavaScript API. The key is visible in the generated homepage. Google requires a production key from a billing-enabled project. [Google Maps setup](https://developers.google.com/maps/documentation/javascript/get-api-key) · [Key restrictions](https://developers.google.com/maps/api-security-best-practices)

## Why this workflow

| Method | When to use it |
| --- | --- |
| Local FTPS tool | Routine release with a preview, file verification and a local rollback copy. |
| File Manager ZIP | Manual upload when you already have the InfinityFree dashboard open or the local FTP connection is unavailable. |
| GitHub Actions | An option if the team later wants to authorize CI to access hosting credentials. GitHub’s deployment environment controls vary by repository visibility and plan. |

InfinityFree’s free tier supports FTPS and external build automation. It offers direct Git integration on premium hosting. Roda can stay on the current free host using the local workflow. [InfinityFree FTPS](https://forum.infinityfree.com/t/unable-to-ftp-for-new-account-and-domain/120145/2) · [InfinityFree Git guidance](https://forum.infinityfree.com/t/filezilla-upload-file-limit/107885/18) · [GitHub environments](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments)
