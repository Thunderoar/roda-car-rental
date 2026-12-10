-- Import into the existing Roda database before publishing the verification release.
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

-- The local and hosted bookings.id columns use different collations.
SET @booking_collation = (
    SELECT COLLATION_NAME FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bookings' AND COLUMN_NAME = 'id'
);

SET @driver_ddl = CONCAT('CREATE TABLE IF NOT EXISTS booking_drivers (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    booking_id CHAR(36) NOT NULL,
    slot TINYINT UNSIGNED NOT NULL,
    revision_id BIGINT UNSIGNED NOT NULL,
    assigned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    removed_at DATETIME NULL,
    FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
    FOREIGN KEY (revision_id) REFERENCES licence_revisions(id) ON DELETE CASCADE,
    INDEX idx_booking_drivers (booking_id, removed_at, slot)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=', @booking_collation);
PREPARE create_driver_table FROM @driver_ddl;
EXECUTE create_driver_table;
DEALLOCATE PREPARE create_driver_table;

SET @check_ddl = CONCAT('CREATE TABLE IF NOT EXISTS booking_licence_checks (
    booking_id CHAR(36) PRIMARY KEY,
    allow_pending_payment TINYINT(1) NOT NULL DEFAULT 0,
    release_pending_hold_after DATETIME NULL,
    handover_checked_at DATETIME NULL,
    handover_checked_by INT UNSIGNED NULL,
    handover_checker_name VARCHAR(120) NULL,
    handover_method VARCHAR(24) NULL,
    FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
    FOREIGN KEY (handover_checked_by) REFERENCES accounts(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=', @booking_collation);
PREPARE create_check_table FROM @check_ddl;
EXECUTE create_check_table;
DEALLOCATE PREPARE create_check_table;

-- Keep the recorded legacy result as history. The old profile record cannot establish
-- who drove any particular booking or how a review was performed.
INSERT INTO licence_revisions (user_id, is_profile, driver_name, licence, expiry, status, legacy_status)
SELECT v.user_id, 1, a.name, v.licence,
       CASE WHEN CAST(v.expiry AS CHAR) LIKE '0000-%' THEN '1900-01-01' ELSE v.expiry END,
       'Pending', v.status
FROM verification v JOIN accounts a ON a.id = v.user_id
WHERE NOT EXISTS (SELECT 1 FROM licence_revisions r WHERE r.user_id = v.user_id AND r.is_profile = 1);
