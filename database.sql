CREATE DATABASE IF NOT EXISTS roda_rental CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE roda_rental;

CREATE TABLE IF NOT EXISTS accounts (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(190) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    avatar LONGTEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS bookings (
    id CHAR(36) PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL,
    reference_code VARCHAR(30) NOT NULL UNIQUE,
    car_id VARCHAR(40) NOT NULL,
    name VARCHAR(120) NOT NULL,
    phone VARCHAR(30) NOT NULL,
    email VARCHAR(190) NOT NULL,
    location VARCHAR(80) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    days TINYINT UNSIGNED NOT NULL,
    total DECIMAL(10, 2) NOT NULL,
    status VARCHAR(40) NOT NULL DEFAULT 'Menunggu pengesahan',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_bookings_account FOREIGN KEY (user_id) REFERENCES accounts(id) ON DELETE CASCADE,
    INDEX idx_bookings_user (user_id),
    INDEX idx_bookings_car_dates (car_id, start_date, end_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
USE roda_rental;
CREATE TABLE IF NOT EXISTS staff (user_id INT UNSIGNED PRIMARY KEY, FOREIGN KEY(user_id) REFERENCES accounts(id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS verification (user_id INT UNSIGNED PRIMARY KEY, licence VARCHAR(80) NOT NULL, expiry DATE NOT NULL, status ENUM('Pending','Approved','Rejected') DEFAULT 'Pending', FOREIGN KEY(user_id) REFERENCES accounts(id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS payments (id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, booking_id CHAR(36) NOT NULL, amount DECIMAL(10,2) NOT NULL, reference VARCHAR(100) NOT NULL UNIQUE, status ENUM('Pending','Approved','Rejected') DEFAULT 'Pending', FOREIGN KEY(booking_id) REFERENCES bookings(id) ON DELETE CASCADE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

USE roda_rental;
CREATE TABLE IF NOT EXISTS employees (user_id INT UNSIGNED PRIMARY KEY, active TINYINT NOT NULL DEFAULT 1, FOREIGN KEY(user_id) REFERENCES accounts(id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS vehicle_locations (car_id VARCHAR(40) PRIMARY KEY, address VARCHAR(255) NOT NULL, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS rental_settings (setting_key VARCHAR(40) PRIMARY KEY, setting_value MEDIUMTEXT NOT NULL);
CREATE TABLE IF NOT EXISTS payment_details (payment_id INT UNSIGNED PRIMARY KEY, method VARCHAR(10) NOT NULL, receipt MEDIUMTEXT NULL, FOREIGN KEY(payment_id) REFERENCES payments(id) ON DELETE CASCADE);

USE roda_rental;
CREATE TABLE IF NOT EXISTS vehicles (id VARCHAR(40) PRIMARY KEY,name VARCHAR(120) NOT NULL,category VARCHAR(30) NOT NULL,price DECIMAL(10,2) NOT NULL,seats INT NOT NULL,transmission VARCHAR(20) NOT NULL,fuel VARCHAR(20) NOT NULL,location VARCHAR(255) NOT NULL,plate VARCHAR(30) UNIQUE NULL,year INT NULL,colour VARCHAR(40) NOT NULL DEFAULT '',mileage INT NOT NULL DEFAULT 0,description VARCHAR(500) NOT NULL DEFAULT '',image MEDIUMTEXT NULL,status ENUM('Available','Maintenance','Unavailable') NOT NULL DEFAULT 'Available',archived TINYINT NOT NULL DEFAULT 0) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
CREATE TABLE IF NOT EXISTS vehicle_activity_logs (id INT AUTO_INCREMENT PRIMARY KEY,car_id VARCHAR(40) NOT NULL,actor_id INT UNSIGNED NOT NULL,action VARCHAR(40) NOT NULL,created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS vehicle_maintenance (
    id INT AUTO_INCREMENT PRIMARY KEY,
    car_id VARCHAR(40) NOT NULL,
    notes VARCHAR(500) NOT NULL,
    actor_id INT UNSIGNED NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    service_type VARCHAR(24) NULL,
    service_date DATE NULL,
    odometer_km INT UNSIGNED NULL,
    maintenance_hold TINYINT UNSIGNED NULL,
    request_token CHAR(32) CHARACTER SET ascii NULL,
    UNIQUE INDEX uq_maintenance_request (car_id, actor_id, request_token),
    INDEX idx_maintenance_vehicle (car_id, id)
);
INSERT IGNORE INTO vehicles(id,name,category,price,seats,transmission,fuel,location) VALUES('axia','Perodua Axia','Kompak','95','5','Auto','Petrol','Kuala Lumpur');
INSERT IGNORE INTO vehicles(id,name,category,price,seats,transmission,fuel,location) VALUES('myvi','Perodua Myvi','Kompak','120','5','Auto','Petrol','Kuala Lumpur');
INSERT IGNORE INTO vehicles(id,name,category,price,seats,transmission,fuel,location) VALUES('city','Honda City','Sedan','185','5','Auto','Petrol','KLIA');
INSERT IGNORE INTO vehicles(id,name,category,price,seats,transmission,fuel,location) VALUES('corolla','Toyota Corolla Altis','Sedan','230','5','Auto','Petrol','Johor Bahru');
INSERT IGNORE INTO vehicles(id,name,category,price,seats,transmission,fuel,location) VALUES('x50','Proton X50','SUV','260','5','Auto','Petrol','Pulau Pinang');
INSERT IGNORE INTO vehicles(id,name,category,price,seats,transmission,fuel,location) VALUES('vellfire','Toyota Vellfire','Premium','520','7','Auto','Petrol','Kuala Lumpur');
USE roda_rental;
CREATE TABLE IF NOT EXISTS rental_journey (booking_id CHAR(36) PRIMARY KEY, pickup_time TIME NOT NULL DEFAULT '10:00:00', return_time TIME NOT NULL DEFAULT '10:00:00', handover VARCHAR(12) NOT NULL DEFAULT 'Pickup', delivery_address VARCHAR(255) NOT NULL DEFAULT '', stage VARCHAR(40) NOT NULL DEFAULT '', note VARCHAR(500) NOT NULL DEFAULT '', FOREIGN KEY(booking_id) REFERENCES bookings(id) ON DELETE CASCADE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
CREATE TABLE IF NOT EXISTS rental_events (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, booking_id CHAR(36) NOT NULL, stage VARCHAR(40) NOT NULL, staff_name VARCHAR(120) NOT NULL, note VARCHAR(500) NOT NULL DEFAULT '', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(booking_id) REFERENCES bookings(id) ON DELETE CASCADE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS licence_revisions (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL,
    is_profile TINYINT(1) NOT NULL,
    driver_name VARCHAR(120) NOT NULL,
    licence VARCHAR(80) NOT NULL,
    expiry DATE NOT NULL,
    country CHAR(2) NOT NULL DEFAULT '',
    licence_class VARCHAR(24) NOT NULL DEFAULT '',
    licence_type VARCHAR(20) NOT NULL DEFAULT '',
    status ENUM('Pending','Approved','Changes required','Rejected') NOT NULL DEFAULT 'Pending',
    submitted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    superseded_at DATETIME NULL,
    reviewed_at DATETIME NULL,
    reviewed_by INT UNSIGNED NULL,
    reviewer_name VARCHAR(120) NULL,
    review_method VARCHAR(24) NULL,
    review_reason VARCHAR(500) NOT NULL DEFAULT '',
    evidence_requested_at DATETIME NULL,
    evidence_reason VARCHAR(500) NULL,
    legacy_status VARCHAR(20) NULL,
    FOREIGN KEY (user_id) REFERENCES accounts(id) ON DELETE CASCADE,
    FOREIGN KEY (reviewed_by) REFERENCES accounts(id) ON DELETE SET NULL,
    INDEX idx_licence_profile (user_id, is_profile, id),
    INDEX idx_licence_queue (status, superseded_at, submitted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS booking_drivers (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    booking_id CHAR(36) NOT NULL,
    slot TINYINT UNSIGNED NOT NULL,
    revision_id BIGINT UNSIGNED NOT NULL,
    assigned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    removed_at DATETIME NULL,
    FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
    FOREIGN KEY (revision_id) REFERENCES licence_revisions(id) ON DELETE CASCADE,
    INDEX idx_booking_drivers (booking_id, removed_at, slot)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS booking_licence_checks (
    booking_id CHAR(36) PRIMARY KEY,
    allow_pending_payment TINYINT(1) NOT NULL DEFAULT 0,
    release_pending_hold_after DATETIME NULL,
    handover_checked_at DATETIME NULL,
    handover_checked_by INT UNSIGNED NULL,
    handover_checker_name VARCHAR(120) NULL,
    handover_method VARCHAR(24) NULL,
    FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
    FOREIGN KEY (handover_checked_by) REFERENCES accounts(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS licence_evidence (
    revision_id BIGINT UNSIGNED PRIMARY KEY,
    mime VARCHAR(32) NOT NULL,
    content MEDIUMBLOB NOT NULL,
    uploaded_at DATETIME NOT NULL,
    expires_at DATETIME NOT NULL,
    CONSTRAINT fk_licence_evidence_revision FOREIGN KEY (revision_id)
        REFERENCES licence_revisions(id) ON DELETE CASCADE,
    INDEX idx_licence_evidence_expiry (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
