RODA — XAMPP PHP 8.1+ / MySQL
1. Back up existing database. Extract Summation into htdocs.
2. Existing database: import upgrade.sql only. New installation: import database.sql.
3. Open http://localhost/Summation/SistemSewaanKereta.html and register your own admin account normally.
4. In phpMyAdmin SQL, grant admin access to that account (replace email):
INSERT INTO roda_rental.staff(user_id) SELECT id FROM roda_rental.accounts WHERE email='your-admin@example.com';
5. Login, click Management. Customer submits licence details, admin verifies and approves booking, customer submits bank transfer reference, admin checks actual bank statement and approves payment, then confirms booking after full payment. Mark ongoing and completed at handover/return.
No payment gateway, automatic licence verification, document upload or refund processing. Do not enter real personal data in a public demo. Configure HTTPS, access controls and production database credentials before deployment. Existing bookings retained. Cancel only pending bookings; delete history only cancelled/rejected bookings. Existing UI translations remain partial.

Separate admin portal: /Summation/admin/login.php. Register an account on customer site, then grant staff role using SQL as before. Re-import upgrade.sql to create missing payments table with matching booking ID collation. Existing tables are preserved. Admin dashboard includes booking, payment and verification management; fleet CRUD and reports are not implemented. PHP and JS syntax checked; live database/browser testing pending.

Navigation update: replace project files; existing working database needs no import. Admin and customer share one PHP session. Logout from either portal signs out both. Admin link appears in customer profile after server role check. SQL files use utf8mb4_general_ci for the known local database.
