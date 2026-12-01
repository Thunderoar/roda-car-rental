# Roda

Roda is a Malay-language car rental request site. It needs PHP 8.1+ with `pdo_mysql` and `mbstring`, and a MySQL or MariaDB database with InnoDB. The catalog uses sample vehicle photos and prices. Bookings are recorded as requests awaiting confirmation. The app has no payment processing or operator confirmation screen.

## Run locally

1. Create an empty MySQL or MariaDB database, then import `database.sql` into it.
2. Copy `private/config.example.php` to `private/config.local.php` and enter the database connection details. You can also configure `RODA_DB_HOST`, `RODA_DB_PORT`, `RODA_DB_NAME`, `RODA_DB_USER` and `RODA_DB_PASSWORD` in the environment.
3. Run `php -S 127.0.0.1:8080 -t public` from the project directory and open `http://127.0.0.1:8080/`.

## Deploy on alwaysdata

1. Clone the GitHub repository or upload it over SSH/SFTP into an account directory such as `www/roda`.
2. Create a database and database user in the alwaysdata administration interface. Import `database.sql` into that database through phpMyAdmin or the MySQL CLI. [alwaysdata MariaDB documentation](https://help.alwaysdata.com/en/docs/web-hosting/databases/mariadb/)
3. Set the database environment variables or create `private/config.local.php` on the host. Keep permissions limited to the account running PHP.
4. Create a PHP site under **Web → Sites** with `www/roda/public` as the root directory. Open the site's HTTPS address and test registration, booking, and booking history after reload. [alwaysdata PHP documentation](https://help.alwaysdata.com/en/docs/web-hosting/languages/php/configuration/)

## Deploy on InfinityFree

1. Create a MySQL database in the hosting control panel and import `database.sql` into the new database through phpMyAdmin. Use the hostname, username, database name and hosting-account database password from the control panel. [InfinityFree database setup](https://forum.infinityfree.com/t/how-to-setup-a-new-mysql-database/49342)
2. Upload the contents of `public/` into the domain's `htdocs/`. Upload `private/config.php` and `private/.htaccess` into `htdocs/private/`. Before uploading database credentials, confirm that `https://YOUR-HOST/private/config.php` returns a forbidden response. Add `config.local.php` with the host settings in that protected directory. Keep `database.sql` and all Git metadata outside `htdocs`. [InfinityFree deployment guide](https://forum.infinityfree.com/t/how-to-migrate-your-website-to-infinityfree/49315)
3. Open the site's HTTPS address in a normal browser and test registration, booking, and booking history after reload. [InfinityFree HTTPS guide](https://forum.infinityfree.com/t/how-to-install-an-ssl-certificate/49324)
