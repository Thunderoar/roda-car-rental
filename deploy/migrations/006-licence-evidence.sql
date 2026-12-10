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
