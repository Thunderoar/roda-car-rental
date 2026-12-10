ALTER TABLE vehicle_maintenance
    ADD COLUMN IF NOT EXISTS service_type VARCHAR(24) NULL,
    ADD COLUMN IF NOT EXISTS service_date DATE NULL,
    ADD COLUMN IF NOT EXISTS odometer_km INT UNSIGNED NULL,
    ADD COLUMN IF NOT EXISTS maintenance_hold TINYINT UNSIGNED NULL,
    ADD COLUMN IF NOT EXISTS request_token CHAR(32) CHARACTER SET ascii NULL,
    ADD UNIQUE INDEX IF NOT EXISTS uq_maintenance_request (car_id, actor_id, request_token),
    ADD INDEX IF NOT EXISTS idx_maintenance_vehicle (car_id, id);
