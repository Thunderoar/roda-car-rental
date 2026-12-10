RODA V4 — Rental Journey
Existing database: back up first, then import upgrade_v4.sql in phpMyAdmin (after prior upgrades). Do not reimport the old dump over your existing records.
Fresh installation: import database.sql. See README.txt for setup.
Open SistemSewaanKereta.html via localhost. See README.txt for the current staff workspace URL.
Checkout: trip details, licence/payment, review. QR/bank deposit 20% or full; cash full at pickup. Delivery is a request, not automatic dispatch; staff must arrange it. No automatic payment gateway.
Staff: Bookings > Details > verify licence/payment > approve booking > rental journey. Full verified payment required before key handover. Update notes for pickup/delivery. Customer sees updates in My Bookings and Notifications.
Calendar is date-based (return date exclusive); no hourly booking or maintenance scheduling. Existing bookings without times display 10:00 as default; confirm actual times with staff. Existing active rentals can proceed to Returned.
PHP and JavaScript syntax checked. Database and browser end-to-end testing still required. Refund, favourites, formal receipt generation and inspection photo uploads are not implemented.
