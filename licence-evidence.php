<?php
declare(strict_types=1);

const LICENCE_EVIDENCE_DAYS = 7;
const LICENCE_EVIDENCE_MAX_BYTES = 1_572_864;
const LICENCE_EVIDENCE_ACTIONS = [
    'verify-evidence-submit',
    'staff-verify-evidence-request',
    'staff-verify-evidence-view',
];

function purgeExpiredLicenceEvidence(PDO $pdo): void
{
    $pdo->exec('DELETE FROM licence_evidence WHERE expires_at <= UTC_TIMESTAMP()');
}

function normaliseLicenceEvidence(mixed $image): string
{
    if (!is_string($image) || strlen($image) > (int) ceil(LICENCE_EVIDENCE_MAX_BYTES / 3) * 4 + 32
        || !preg_match('/^data:image\/(jpeg|png|webp);base64,/', $image, $match)) {
        respond(['error' => 'Upload a JPEG, PNG or WebP image up to 1.5 MB.', 'code' => 'licence.evidence_format'], 422);
    }
    $bytes = base64_decode(substr($image, strlen($match[0])), true);
    $details = $bytes === false ? false : @getimagesizefromstring($bytes);
    if ($bytes === false || strlen($bytes) > LICENCE_EVIDENCE_MAX_BYTES || !$details
        || $details['mime'] !== 'image/' . $match[1]
        || $details[0] < 1 || $details[1] < 1 || $details[0] * $details[1] > 6_000_000) {
        respond(['error' => 'Choose a supported licence image up to 1.5 MB and 6 megapixels.', 'code' => 'licence.evidence_format'], 422);
    }
    if (!function_exists('imagecreatefromstring') || !function_exists('imagejpeg')) {
        respond(['error' => 'Image uploads are unavailable. Contact Roda staff for an in-person check.', 'code' => 'licence.evidence_unavailable'], 503);
    }
    $source = @imagecreatefromstring($bytes);
    if ($source === false) {
        respond(['error' => 'The image could not be read. Try a clear photo of the licence.', 'code' => 'licence.evidence_format'], 422);
    }
    $scale = min(1, 2000 / max($details[0], $details[1]));
    $width = max(1, (int) round($details[0] * $scale));
    $height = max(1, (int) round($details[1] * $scale));
    $clean = imagecreatetruecolor($width, $height);
    imagefill($clean, 0, 0, imagecolorallocate($clean, 255, 255, 255));
    imagecopyresampled($clean, $source, 0, 0, 0, 0, $width, $height, $details[0], $details[1]);
    ob_start();
    $encoded = imagejpeg($clean, null, 88);
    $result = ob_get_clean();
    if (!$encoded || !is_string($result) || $result === '' || strlen($result) > LICENCE_EVIDENCE_MAX_BYTES) {
        respond(['error' => 'Try uploading a smaller photo of the licence.', 'code' => 'licence.evidence_format'], 422);
    }
    return $result;
}

function licenceEvidenceActions(PDO $pdo, array $user, string $action, array $data, bool $staff, array $policy): void
{
    if (!in_array($action, LICENCE_EVIDENCE_ACTIONS, true)) {
        return;
    }
    $customerUpload = $action === 'verify-evidence-submit';
    if ((!$customerUpload && !$staff) || ($policy['remoteEvidence'] ?? '') !== 'on-request') {
        respond(['error' => 'Remote licence evidence is unavailable.', 'code' => 'licence.evidence_disabled'], 403);
    }
    $revision = filter_var($data['revision'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    if ($revision === false) {
        respond(['error' => 'Select a licence submission.', 'code' => 'licence.revision_invalid'], 422);
    }
    $reason = $data['reason'] ?? '';
    if ($action === 'staff-verify-evidence-request'
        && (!is_string($reason) || trim($reason) === '' || strlen($reason) > 500)) {
        respond(['error' => 'Enter a reason for requesting the photo.', 'code' => 'licence.reason_required'], 422);
    }
    purgeExpiredLicenceEvidence($pdo);
    if ($customerUpload) {
        $check = $pdo->prepare("SELECT 1 FROM licence_revisions
            WHERE id=? AND user_id=? AND status='Pending' AND superseded_at IS NULL
              AND evidence_requested_at IS NOT NULL");
        $check->execute([$revision, $user['id']]);
        if (!$check->fetchColumn()) {
            respond(['error' => 'A current licence photo request is required.', 'code' => 'licence.evidence_no_request'], 404);
        }
        $image = normaliseLicenceEvidence($data['image'] ?? null);
    }

    $pdo->beginTransaction();
    $statement = $pdo->prepare("SELECT user_id, status, superseded_at, evidence_requested_at
        FROM licence_revisions WHERE id=? FOR UPDATE");
    $statement->execute([$revision]);
    $record = $statement->fetch();
    if (!$record || ($customerUpload && (int) $record['user_id'] !== (int) $user['id'])) {
        $pdo->rollBack();
        respond(['error' => 'Licence submission unavailable.', 'code' => 'licence.revision_missing'], 404);
    }
    if ($record['status'] !== 'Pending' || $record['superseded_at']) {
        $pdo->rollBack();
        respond(['error' => 'This licence submission has already been reviewed.', 'code' => 'licence.review_changed'], 409);
    }

    if ($action === 'staff-verify-evidence-request') {
        $statement = $pdo->prepare('UPDATE licence_revisions SET evidence_requested_at=UTC_TIMESTAMP(), evidence_reason=? WHERE id=?');
        $statement->execute([trim($reason), $revision]);
        $pdo->commit();
        respond(['ok' => true]);
    }
    if (!$record['evidence_requested_at']) {
        $pdo->rollBack();
        respond(['error' => 'A current licence photo request is required.', 'code' => 'licence.evidence_no_request'], 409);
    }

    if ($customerUpload) {
        $statement = $pdo->prepare('INSERT INTO licence_evidence (revision_id,mime,content,uploaded_at,expires_at)
            VALUES (?,\'image/jpeg\',?,UTC_TIMESTAMP(),DATE_ADD(UTC_TIMESTAMP(),INTERVAL ' . LICENCE_EVIDENCE_DAYS . ' DAY))
            ON DUPLICATE KEY UPDATE mime=VALUES(mime), content=VALUES(content), uploaded_at=VALUES(uploaded_at), expires_at=VALUES(expires_at)');
        $statement->bindValue(1, $revision, PDO::PARAM_INT);
        $statement->bindValue(2, $image, PDO::PARAM_LOB);
        $statement->execute();
        $pdo->commit();
        respond(['ok' => true, 'retentionDays' => LICENCE_EVIDENCE_DAYS]);
    }
    $statement = $pdo->prepare('SELECT mime,content,expires_at FROM licence_evidence WHERE revision_id=? AND expires_at>UTC_TIMESTAMP()');
    $statement->execute([$revision]);
    $proof = $statement->fetch();
    $pdo->commit();
    if (!$proof) {
        respond(['error' => 'The licence photo is unavailable or has expired.', 'code' => 'licence.evidence_missing'], 404);
    }
    header('Cache-Control: private, no-store');
    respond([
        'image' => 'data:' . $proof['mime'] . ';base64,' . base64_encode($proof['content']),
        'expiresAt' => str_replace(' ', 'T', $proof['expires_at']) . 'Z',
    ]);
}
