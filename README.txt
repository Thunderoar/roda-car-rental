RODA — XAMPP PHP 8.1+ / MySQL
1. Extract the Summation folder into XAMPP's htdocs folder. Start Apache and MySQL.
2. For a new installation, import database.sql in phpMyAdmin. The group handoff ZIP also includes database-demo.sql with the 16-car Besut demo fleet. Choose one installer for a fresh database. If your local database uses a different username or password, set it in config.php.
   For an existing V4 database, back it up and apply deploy/migrations/005-licence-verification.sql, 006-licence-evidence.sql and 007-fleet-maintenance.sql in order. Apply the earlier upgrades first if the database predates V4.
3. Open http://localhost/Summation/SistemSewaanKereta.html and register the owner's account normally.
4. In phpMyAdmin SQL, grant the owner role to that account (replace the email):
INSERT INTO roda_rental.staff(user_id) SELECT id FROM roda_rental.accounts WHERE email='owner@example.com';
5. Sign in to the staff workspace and review submissions in Customers & licences. Check every driver before approving a booking. After booking approval, the customer can arrange cash at handover or submit transfer proof from My bookings. Check full payment and the drivers' original licences before handing over the keys.
Staff review licences and payment evidence manually. The owner can enable requested licence photos and set probationary and foreign-licence policies. See deploy/README.md for the database and evidence requirements. Use sample data in demos.

Staff sign-in is at /Summation/staff/login.php. Use the staff workspace to manage bookings, payments, fleet and verification. Staff account access is maintained in the database by the site operator.

The staff workspace and customer site share one PHP session. Signing out from either signs out both. The return link to the staff workspace appears after the server checks staff access.
