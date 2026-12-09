-- Import into the existing Roda database after the hosted fleet migration.
-- The existing bookings.id uses CHAR(36) with utf8mb4_unicode_ci.
CREATE TABLE IF NOT EXISTS rental_journey (
    booking_id CHAR(36) PRIMARY KEY,
    pickup_time TIME NOT NULL DEFAULT '10:00:00',
    return_time TIME NOT NULL DEFAULT '10:00:00',
    handover VARCHAR(12) NOT NULL DEFAULT 'Pickup',
    delivery_address VARCHAR(255) NOT NULL DEFAULT '',
    stage VARCHAR(40) NOT NULL DEFAULT '',
    note VARCHAR(500) NOT NULL DEFAULT '',
    FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS rental_events (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    booking_id CHAR(36) NOT NULL,
    stage VARCHAR(40) NOT NULL,
    staff_name VARCHAR(120) NOT NULL,
    note VARCHAR(500) NOT NULL DEFAULT '',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
