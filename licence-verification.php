<?php
declare(strict_types=1);

const LICENCE_POLICY_DEFAULTS = ['probationary' => 'review', 'foreign' => 'review', 'remoteEvidence' => 'off'];
const LICENCE_REVIEW_METHODS = ['Physical', 'MyJPJ', 'Remote evidence', 'Manual review'];
const LICENCE_HANDOVER_METHODS = ['Physical', 'MyJPJ'];
const LICENCE_OPEN_BOOKINGS = ['Menunggu pengesahan', 'Diluluskan', 'Disahkan'];

function licenceQuery(PDO $pdo, string $sql, array $args = []): PDOStatement
{
    $statement = $pdo->prepare($sql);
    $statement->execute($args);
    return $statement;
}

function guardLicenceRequest(string $action): void
{
    if (!in_array($action, [
        'verify-submit', 'verify-details', 'booking-licence-update', 'payment-options', 'create-booking', 'pay-submit',
        'staff-verify', 'staff-verify-details', 'staff-licence-policy', 'staff-booking', 'staff-journey',
        'verify-evidence-submit', 'staff-verify-evidence-request', 'staff-verify-evidence-view',
        'payment-receipt', 'staff-receipt',
    ], true)) {
        return;
    }
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
        header('Allow: POST');
        respond(['error' => 'Use POST for this action.'], 405);
    }
    $contentType = strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '', 2)[0]));
    if ($contentType !== 'application/json') {
        respond(['error' => 'Send this request as JSON.'], 415);
    }
    $secure = function_exists('sessionCookieOptions')
        ? sessionCookieOptions()['secure'] : !in_array($_SERVER['HTTPS'] ?? '', ['', 'off'], true);
    $expectedOrigin = ($secure ? 'https://' : 'http://') . ($_SERVER['HTTP_HOST'] ?? '');
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    $fetchSite = $_SERVER['HTTP_SEC_FETCH_SITE'] ?? '';
    if (($origin !== '' && strcasecmp($origin, $expectedOrigin) !== 0)
        || !in_array($fetchSite, ['', 'same-origin', 'none'], true)) {
        respond(['error' => 'Open Roda directly to continue.'], 403);
    }
}

function licencePolicy(PDO $pdo): array
{
    $rows = licenceQuery($pdo, "SELECT setting_key,setting_value FROM rental_settings
        WHERE setting_key IN ('licence_probationary','licence_foreign','licence_remoteEvidence')")->fetchAll(PDO::FETCH_KEY_PAIR);
    $result = LICENCE_POLICY_DEFAULTS;
    foreach ($result as $key => $default) {
        $value = $rows['licence_' . $key] ?? $default;
        $allowed = $key === 'remoteEvidence' ? ['off', 'on-request'] : ['review', 'allow', 'deny'];
        if (in_array($value, $allowed, true)) {
            $result[$key] = $value;
        }
    }
    return $result;
}

function licenceRevisionId(mixed $value): int
{
    $id = filter_var($value, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    if ($id === false || (!is_string($value) && !is_int($value))) {
        respond(['error' => 'Select a valid licence submission.', 'code' => 'licence.revision_invalid'], 422);
    }
    return $id;
}

function licenceDate(mixed $value): bool
{
    if (!is_string($value) || !preg_match('/^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$/D', $value)) {
        return false;
    }
    $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value);
    return $date && $date->format('Y-m-d') === $value;
}

function licenceText(mixed $value, int $limit, string $label, bool $required = false): string
{
    if (!is_string($value) || strlen($value) > $limit || preg_match('/[\x00-\x1f\x7f]/', $value)) {
        respond(['error' => 'Check the ' . $label . '.'], 422);
    }
    $value = trim($value);
    if ($required && $value === '') {
        respond(['error' => 'Enter the ' . $label . '.'], 422);
    }
    return $value;
}

function licenceSubmission(array $data, string $fallbackName = ''): array
{
    $driverName = licenceText($data['driverName'] ?? $fallbackName, 120, 'driver name', true);
    $licence = licenceText($data['licence'] ?? '', 80, 'licence number', true);
    $country = strtoupper(licenceText($data['country'] ?? '', 2, 'issuing country'));
    $class = strtoupper(licenceText($data['licenceClass'] ?? '', 24, 'licence class'));
    $type = licenceText($data['licenceType'] ?? '', 20, 'licence type');
    $expiry = $data['expiry'] ?? null;
    if (($country !== '' && !preg_match('/^[A-Z]{2}$/D', $country))
        || ($type !== '' && !in_array($type, ['Full', 'Probationary', 'Learner', 'Other'], true))
        || !licenceDate($expiry) || $expiry < date('Y-m-d')) {
        respond(['error' => 'Check the issuing country, licence type and expiry date.', 'code' => 'licence.details_invalid'], 422);
    }
    return ['driver_name' => $driverName, 'licence' => $licence, 'expiry' => $expiry, 'country' => $country,
        'licence_class' => $class, 'licence_type' => $type];
}

function licenceMatches(array $record, array $submission): bool
{
    foreach ($submission as $field => $value) {
        if ($record[$field] !== $value) {
            return false;
        }
    }
    return true;
}

function licenceEvidenceExistsSql(string $alias = 'r'): string
{
    return 'EXISTS (SELECT 1 FROM licence_evidence le WHERE le.revision_id=' . $alias . '.id AND le.expires_at>UTC_TIMESTAMP())';
}

function currentLicence(PDO $pdo, int $userId, bool $lock = false): ?array
{
    $select = 'SELECT r.*, ' . licenceEvidenceExistsSql() . ' AS has_evidence FROM licence_revisions r
        WHERE r.user_id=? AND r.is_profile=1 AND r.superseded_at IS NULL ORDER BY r.id DESC LIMIT 1';
    $row = licenceQuery($pdo, $select . ($lock ? ' FOR UPDATE' : ''), [$userId])->fetch();
    return $row ?: null;
}

function writeLicenceRevision(PDO $pdo, int $userId, bool $profile, array $submission): array
{
    licenceQuery($pdo, 'INSERT INTO licence_revisions (user_id,is_profile,driver_name,licence,expiry,country,licence_class,licence_type,submitted_at)
        VALUES (?,?,?,?,?,?,?,?,UTC_TIMESTAMP())', [$userId, (int) $profile, ...array_values($submission)]);
    return licenceQuery($pdo, 'SELECT * FROM licence_revisions WHERE id=?', [$pdo->lastInsertId()])->fetch();
}

function retireLicenceRevision(PDO $pdo, int $revision): void
{
    licenceQuery($pdo, 'UPDATE licence_revisions SET superseded_at=UTC_TIMESTAMP(),evidence_requested_at=NULL,evidence_reason=NULL WHERE id=?', [$revision]);
    licenceQuery($pdo, 'DELETE FROM licence_evidence WHERE revision_id=?', [$revision]);
}

function saveCurrentLicence(PDO $pdo, int $userId, ?array $current, array $submission, bool $resubmit = false): array
{
    if ($current && licenceMatches($current, $submission)
        && (!$resubmit || !in_array($current['status'], ['Changes required', 'Rejected'], true))) {
        return $current;
    }
    if ($current) {
        retireLicenceRevision($pdo, (int) $current['id']);
    }
    return writeLicenceRevision($pdo, $userId, true, $submission);
}

function licenceTimestamp(?string $value): ?string
{
    return $value === null ? null : str_replace(' ', 'T', $value) . 'Z';
}

function licenceSummary(?array $record, bool $private = false): ?array
{
    if ($record === null) {
        return null;
    }
    $status = $record['status'];
    if ($record['expiry'] < date('Y-m-d') && in_array($status, ['Pending', 'Approved'], true)) {
        $status = 'Expired';
    }
    // Expose at most the last four characters and always hide short numbers completely.
    preg_match('/.{4}$/us', $record['licence'], $suffix);
    $masked = '••••' . (preg_match('/^.{5}/us', $record['licence']) ? ($suffix[0] ?? '') : '');
    $summary = [
        'id' => (int) $record['id'], 'revision' => (int) $record['id'], 'status' => $status,
        'licenceMasked' => $masked, 'driverName' => $record['driver_name'], 'expiry' => $record['expiry'],
        'country' => $record['country'], 'licenceClass' => $record['licence_class'], 'licenceType' => $record['licence_type'],
        'submittedAt' => $record['legacy_status'] === null ? licenceTimestamp($record['submitted_at']) : null,
        'reviewedAt' => licenceTimestamp($record['reviewed_at']),
        'reason' => $record['review_reason'], 'legacyStatus' => $record['legacy_status'],
        'method' => $record['review_method'], 'reviewedBy' => $record['reviewer_name'],
        'evidenceRequested' => (bool) $record['evidence_requested_at'], 'evidenceReason' => $record['evidence_reason'],
        'hasEvidence' => (bool) ($record['has_evidence'] ?? false), 'superseded' => (bool) $record['superseded_at'],
    ];
    if ($private) {
        $summary['licence'] = $record['licence'];
    }
    return $summary;
}

function licenceBlock(string $status, string $code, string $reason): array
{
    return ['status' => $status, 'reasonCode' => $code, 'reason' => $reason];
}

function licenceQualification(array $record, string $end, ?string $transmission, array $policy): ?array
{
    if ($record['expiry'] < max($end, date('Y-m-d'))) {
        return licenceBlock('Expired', 'expiry', 'The licence must be valid through the rental return date.');
    }
    if ($record['country'] === '' || $record['licence_class'] === '' || $record['licence_type'] === '') {
        return licenceBlock('Changes required', 'driver-details', 'Add the issuing country, licence class and licence type.');
    }
    if ($record['licence_type'] === 'Learner') {
        return licenceBlock('Rejected', 'learner', 'A learner licence cannot be used for a Roda rental.');
    }
    if ($record['country'] !== 'MY' && $policy['foreign'] === 'deny') {
        return licenceBlock('Rejected', 'foreign-policy', 'Roda policy currently does not accept foreign licences.');
    }
    if ($record['licence_type'] === 'Probationary' && $policy['probationary'] === 'deny') {
        return licenceBlock('Rejected', 'probationary-policy', 'Roda policy currently does not accept probationary licences.');
    }
    if ($record['country'] === 'MY') {
        $classes = preg_split('/[^A-Z0-9]+/', $record['licence_class']);
        $manualClass = in_array('D', $classes, true);
        $autoClass = in_array('DA', $classes, true);
        if (!$manualClass && !$autoClass) {
            return licenceBlock('Rejected', 'vehicle-class', 'A Malaysian licence must include the D or DA car class.');
        }
        if (!$manualClass && strcasecmp($transmission ?? '', 'Manual') === 0) {
            return licenceBlock('Rejected', 'manual-transmission', 'A DA licence cannot be used for this manual vehicle.');
        }
    }
    return null;
}

function licenceDriverAssessment(array $record, string $end, ?string $transmission, array $policy): array
{
    $status = $record['status'];
    if ($status === 'Changes required' || $status === 'Rejected') {
        return licenceBlock($status, $status === 'Rejected' ? 'rejected' : 'changes-required', $record['review_reason']);
    }
    if ($status !== 'Approved' && $record['superseded_at']) {
        return licenceBlock('Changes required', 'changes-required', 'Attach the updated licence submission to this booking.');
    }
    $qualification = licenceQualification($record, $end, $transmission, $policy);
    if ($qualification !== null) {
        return $qualification;
    }
    return $status === 'Approved' ? licenceBlock('Approved', '', '')
        : licenceBlock('Pending', 'pending', 'Roda staff are checking the driver’s licence.');
}

function licencePaymentOptions(PDO $pdo, bool $canPay, string $reason): array
{
    $data = ['canPay' => $canPay, 'reason' => $reason, 'qr' => '', 'bank' => '', 'methods' => []];
    if ($canPay) {
        $settings = licenceQuery($pdo, "SELECT setting_key,setting_value FROM rental_settings WHERE setting_key IN ('qr','bank')")->fetchAll(PDO::FETCH_KEY_PAIR);
        $data['qr'] = validImage($settings['qr'] ?? null) ? $settings['qr'] : '';
        $data['bank'] = trim($settings['bank'] ?? '');
        $data['methods'][] = 'Cash';
        if ($data['qr'] !== '') {
            $data['methods'][] = 'QR';
        }
        if ($data['bank'] !== '') {
            $data['methods'][] = 'Bank';
        }
    }
    return $data;
}

function licenceBookingAssessment(array $booking, array $drivers, array $check, array $policy): array
{
    $status = licenceBlock('Pending', 'missing-driver', 'Attach the primary driver’s licence to this booking.');
    $handoverCheckedAt = licenceTimestamp($check['handover_checked_at'] ?? null);
    $summaries = [];
    $evidenceRequired = false;
    foreach ($drivers as $driver) {
        $slot = (int) $driver['slot'];
        $assessment = $handoverCheckedAt === null
            ? licenceDriverAssessment($driver, $booking['end_date'], $booking['transmission'] ?? null, $policy)
            : licenceBlock('Approved', '', '');
        $summary = array_replace(licenceSummary($driver), $assessment, ['slot' => $slot, 'role' => $slot === 0 ? 'Primary' : 'Additional']);
        $summaries[] = $summary;
        $evidenceRequired = $evidenceRequired || ($summary['status'] === 'Pending' && $summary['evidenceRequested']
            && !$summary['hasEvidence'] && !$summary['superseded']);
        if ($slot === 0 || ($status['status'] === 'Approved' && $assessment['status'] !== 'Approved')) {
            $status = $assessment;
        }
    }

    $open = in_array($booking['status'], LICENCE_OPEN_BOOKINGS, true);
    $stage = $booking['stage'] ?? '';
    $deadline = $check['release_pending_hold_after'] ?? null;
    $reviewExpired = $booking['status'] === 'Menunggu pengesahan' && $deadline !== null
        && $deadline <= date('Y-m-d H:i:s') && empty($booking['has_payment']);
    $eligible = $status['status'] === 'Approved' && !$reviewExpired;
    $canPay = $eligible && $open && $handoverCheckedAt === null
        && ($booking['status'] !== 'Menunggu pengesahan' || !empty($check['allow_pending_payment']));
    if ($reviewExpired) {
        $status = licenceBlock('Expired', 'review-deadline', 'The verification window ended at pickup time. Choose new rental dates.');
    } elseif ($eligible && !$canPay && $booking['status'] === 'Menunggu pengesahan') {
        $status['reason'] = 'Wait for staff to approve the booking before paying.';
        $status['reasonCode'] = 'booking-approval';
    }
    return $status + [
        'drivers' => $summaries, 'canPay' => $canPay,
        'canReplace' => $open && !$reviewExpired && $handoverCheckedAt === null,
        'evidenceRequired' => $open && !$reviewExpired && $policy['remoteEvidence'] === 'on-request' && $evidenceRequired,
        'reviewExpired' => $reviewExpired,
        'reviewDeadline' => $deadline === null ? null : str_replace(' ', 'T', $deadline) . '+08:00',
        'handoverCheckedAt' => $handoverCheckedAt, 'handoverMethod' => $check['handover_method'] ?? null,
        'handoverCheckedBy' => $check['handover_checker_name'] ?? null,
        'readyForHandover' => $eligible && in_array($booking['status'], ['Diluluskan', 'Disahkan'], true)
            && in_array($stage, ['Ready', 'Delivery'], true) && $handoverCheckedAt === null
            && (float) ($booking['paid_amount'] ?? 0) >= (float) $booking['total'],
    ];
}

function licenceHoldCondition(string $alias): string
{
    return "NOT EXISTS (SELECT 1 FROM booking_licence_checks lc WHERE lc.booking_id=$alias.id
        AND lc.release_pending_hold_after <= ? AND $alias.status='Menunggu pengesahan'
        AND NOT EXISTS (SELECT 1 FROM payments held_payment WHERE held_payment.booking_id=$alias.id
            AND held_payment.status IN ('Pending','Approved')))";
}

function fleetBookingConflicts(PDO $pdo, string $carId, string $start, string $end): bool
{
    // A same-day rental occupies its pickup date. Other rentals keep an exclusive return date.
    $query = "SELECT 1 FROM bookings b WHERE b.car_id = ? AND b.status NOT IN ('Dibatalkan','Ditolak','Selesai')
        AND (b.start_date < ? OR (? = 1 AND b.start_date = ?))
        AND (b.end_date > ? OR (b.start_date = b.end_date AND b.end_date = ?))
        AND " . licenceHoldCondition('b') . ' LIMIT 1';
    return (bool) licenceQuery($pdo, $query, [$carId, $end, (int) ($start === $end), $end, $start, $start, date('Y-m-d H:i:s')])->fetchColumn();
}

function licenceFleetAvailability(PDO $pdo): array
{
    $query = "SELECT b.car_id AS carId,b.start_date AS start,b.end_date AS end,b.status FROM bookings b
        WHERE b.status NOT IN ('Dibatalkan','Ditolak','Selesai') AND b.end_date>=?";
    $today = date('Y-m-d');
    try {
        return licenceQuery($pdo, $query . ' AND ' . licenceHoldCondition('b'), [$today, date('Y-m-d H:i:s')])->fetchAll();
    } catch (PDOException $error) {
        // Keep public browsing available while the verification migration is staged.
        if ((int) ($error->errorInfo[1] ?? 0) !== 1146) {
            throw $error;
        }
        return licenceQuery($pdo, $query, [$today])->fetchAll();
    }
}

function licenceCheckoutAssessment(array $primary, array $additional, string $end, string $transmission, array $policy, bool $legacy): bool
{
    $assessment = licenceDriverAssessment($primary, $end, $transmission, $policy);
    if (!in_array($assessment['status'], ['Pending','Approved'], true)
        && (!$legacy || $assessment['reasonCode'] !== 'driver-details')) {
        respond(['error' => $assessment['reason'], 'code' => $assessment['reasonCode'], 'checkoutStep' => 'drivers'], 422);
    }
    foreach ($additional as $submission) {
        $blocked = licenceQualification($submission, $end, $transmission, $policy);
        if ($blocked) {
            respond(['error' => $submission['driver_name'] . ' · ' . $blocked['reason'], 'code' => $blocked['reasonCode'],
                'checkoutStep' => 'drivers'], 422);
        }
    }
    return $assessment['status'] !== 'Approved' || $additional !== [];
}

function licenceBookingState(PDO $pdo, array $booking, array $policy, bool $lock = false): array
{
    $id = $booking['id'];
    $clause = $lock ? ' FOR UPDATE' : '';
    $check = licenceQuery($pdo, 'SELECT * FROM booking_licence_checks WHERE booking_id=?' . $clause, [$id])->fetch() ?: [];
    $drivers = licenceQuery($pdo, 'SELECT d.slot,r.*, ' . licenceEvidenceExistsSql() . ' AS has_evidence
        FROM booking_drivers d JOIN licence_revisions r ON r.id=d.revision_id
        WHERE d.booking_id=? AND d.removed_at IS NULL ORDER BY d.slot' . $clause, [$id])->fetchAll();
    $booking += licenceQuery($pdo, 'SELECT v.transmission,j.stage FROM bookings b
        LEFT JOIN vehicles v ON v.id=b.car_id LEFT JOIN rental_journey j ON j.booking_id=b.id
        WHERE b.id=?', [$id])->fetch() ?: [];
    $booking += licenceQuery($pdo, "SELECT COALESCE(SUM(CASE WHEN status='Approved' THEN amount ELSE 0 END),0) AS paid_amount,
        COUNT(CASE WHEN status IN ('Pending','Approved') THEN 1 END) AS has_payment FROM payments WHERE booking_id=?", [$id])->fetch();
    return licenceBookingAssessment($booking, $drivers, $check, $policy);
}

function attachLicenceBookingSummaries(PDO $pdo, array $bookings, array $policy): array
{
    foreach (array_chunk($bookings, 200, true) as $chunk) {
        $ids = array_column($chunk, 'id');
        $parameters = implode(',', array_fill(0, count($ids), '?'));
        $checks = [];
        foreach (licenceQuery($pdo, "SELECT * FROM booking_licence_checks WHERE booking_id IN ($parameters)", $ids) as $row) {
            $checks[$row['booking_id']] = $row;
        }
        $drivers = [];
        foreach (licenceQuery($pdo, 'SELECT d.booking_id,d.slot,r.*, ' . licenceEvidenceExistsSql() . ' AS has_evidence
            FROM booking_drivers d JOIN licence_revisions r ON r.id=d.revision_id
            WHERE d.removed_at IS NULL AND d.booking_id IN (' . $parameters . ') ORDER BY d.slot', $ids) as $row) {
            $drivers[$row['booking_id']][] = $row;
        }
        foreach ($chunk as $index => $booking) {
            $id = $booking['id'];
            $bookings[$index]['licence'] = licenceBookingAssessment($booking, $drivers[$id] ?? [], $checks[$id] ?? [], $policy);
        }
    }
    return $bookings;
}

function licenceAdditionalSubmissions(array $data, array $primary): array
{
    $values = $data['additionalDrivers'] ?? [];
    if (!is_array($values) || !array_is_list($values) || count($values) > 2) {
        respond(['error' => 'Add up to two additional drivers.'], 422);
    }
    $drivers = [];
    $seen = [strtoupper($primary['licence']) => true];
    foreach ($values as $index => $value) {
        if (!is_array($value)) {
            respond(['error' => 'Check the additional driver details.'], 422);
        }
        $submission = licenceSubmission($value);
        $licence = strtoupper($submission['licence']);
        if (isset($seen[$licence])) {
            respond(['error' => 'Use a separate licence submission for each driver.', 'checkoutStep' => 'drivers'], 422);
        }
        $seen[$licence] = true;
        $drivers[$index + 1] = $submission;
    }
    return $drivers;
}

function setBookingDriver(PDO $pdo, string $bookingId, int $slot, ?array $previous, ?array $next): void
{
    if ($previous) {
        licenceQuery($pdo, 'UPDATE booking_drivers SET removed_at=UTC_TIMESTAMP()
            WHERE booking_id=? AND slot=? AND removed_at IS NULL', [$bookingId, $slot]);
        if ($slot !== 0) {
            retireLicenceRevision($pdo, (int) $previous['id']);
        }
    }
    if ($next) {
        licenceQuery($pdo, 'INSERT INTO booking_drivers(booking_id,slot,revision_id,assigned_at)
            VALUES(?,?,?,UTC_TIMESTAMP())', [$bookingId, $slot, $next['id']]);
    }
}

function licenceStaffExtra(array $record): array
{
    return ['bookingId' => $record['booking_id'] ?? null, 'role' => $record['is_profile'] ? 'Profile' : 'Additional',
        'customerName' => $record['customer_name'], 'customerId' => (int) $record['user_id']];
}

function licenceProfileAvatar(PDO $pdo, array $record): ?string
{
    if (!$record['is_profile']) return null;
    $avatar = licenceQuery($pdo, 'SELECT avatar FROM accounts WHERE id=?', [$record['user_id']])->fetchColumn();
    if (!is_string($avatar) || strlen($avatar) > 2_000_000
        || !preg_match('/^data:image\/(jpeg|png|webp);base64,/', $avatar, $parts)) return null;
    $bytes = base64_decode(substr($avatar, strlen($parts[0])), true);
    $image = $bytes === false ? false : @getimagesizefromstring($bytes);
    return $image && $image['mime'] === 'image/' . $parts[1] && $image[0] * $image[1] <= 6_000_000 ? $avatar : null;
}

function licenceStaffRecords(PDO $pdo, ?int $revision = null): array
{
    $where = $revision === null ? 'r.superseded_at IS NULL' : 'r.id=?';
    return licenceQuery($pdo, 'SELECT r.*,a.name AS customer_name,d.booking_id, ' . licenceEvidenceExistsSql() . ' AS has_evidence
        FROM licence_revisions r JOIN accounts a ON a.id=r.user_id
        LEFT JOIN booking_drivers d ON d.revision_id=r.id AND r.is_profile=0
        WHERE ' . $where . " ORDER BY (r.status='Pending') DESC,r.submitted_at DESC,r.id DESC", $revision === null ? [] : [$revision])->fetchAll();
}

function licenceActions(PDO $pdo, array $user, string $action, array $data, bool $staff, bool $owner, array $policy): void
{
    $userId = (int) $user['id'];
    if ($action === 'verify-details') {
        if (array_key_exists('revision', $data)) {
            $revision = licenceRevisionId($data['revision']);
            $row = licenceQuery($pdo, 'SELECT r.*,' . licenceEvidenceExistsSql() . ' AS has_evidence
                FROM licence_revisions r WHERE r.id=? AND r.user_id=?', [$revision, $userId])->fetch();
            if (!$row) {
                respond(['error' => 'Licence submission unavailable.'], 404);
            }
        } else {
            $row = currentLicence($pdo, $userId);
        }
        respond(['verification' => licenceSummary($row, true)]);
    }

    if ($action === 'verify-submit') {
        $submission = licenceSubmission($data, $user['name']);
        $pdo->beginTransaction();
        licenceQuery($pdo, 'SELECT id FROM accounts WHERE id=? FOR UPDATE', [$userId]);
        $current = currentLicence($pdo, $userId, true);
        if (isset($data['revision']) && licenceRevisionId($data['revision']) !== (int) ($current['id'] ?? 0)) {
            respond(['error' => 'Your licence submission changed. Refresh and try again.', 'code' => 'licence.revision_changed'], 409);
        }
        $current = saveCurrentLicence($pdo, $userId, $current, $submission, true);
        $pdo->commit();
        respond(['ok' => true, 'verification' => licenceSummary($current)]);
    }

    if ($action === 'payment-options') {
        if (isset($data['id'])) {
            $booking = licenceQuery($pdo, 'SELECT * FROM bookings WHERE id=? AND user_id=?', [requiredString($data, 'id'), $userId])->fetch();
            if (!$booking) {
                respond(['error' => 'Booking unavailable.'], 404);
            }
            $assessment = licenceBookingState($pdo, $booking, $policy);
            $quote = bookingPaymentQuote($pdo, $booking);
            $canPay = $assessment['canPay'] && $quote['pendingCents'] === 0 && $quote['balanceCents'] > 0;
            respond(licencePaymentOptions($pdo, $canPay, $assessment['reason']) + ['quote' => $quote]);
        }
        $end = $data['end'] ?? '';
        if (!licenceDate($end)) {
            respond(['error' => 'Select a rental return date.'], 422);
        }
        $car = licenceQuery($pdo, "SELECT transmission FROM vehicles WHERE id=? AND status='Available' AND archived=0",
            [requiredString($data, 'carId')])->fetch();
        if (!$car) {
            respond(['error' => 'Vehicle unavailable.'], 404);
        }
        $revision = licenceRevisionId($data['revision'] ?? null);
        $current = currentLicence($pdo, $userId);
        if (!$current || (int) $current['id'] !== $revision) {
            respond(['error' => 'Your licence submission changed. Refresh and try again.', 'code' => 'licence.revision_changed'], 409);
        }
        $assessment = licenceDriverAssessment($current, $end, $car['transmission'], $policy);
        respond(licencePaymentOptions($pdo, $assessment['status'] === 'Approved', $assessment['reason']));
    }

    if ($action === 'booking-licence-update') {
        $bookingId = requiredString($data, 'id');
        $revision = licenceRevisionId($data['revision'] ?? null);
        $driverChange = $data['driverChange'] ?? null;
        if ($driverChange !== null && (!is_array($driverChange) || array_key_exists('additionalDrivers', $data))) {
            respond(['error' => 'Select one additional driver to update.'], 422);
        }
        $pdo->beginTransaction();
        $booking = licenceQuery($pdo, 'SELECT * FROM bookings WHERE id=? AND user_id=? FOR UPDATE', [$bookingId, $userId])->fetch();
        if (!$booking) {
            respond(['error' => 'Booking unavailable.'], 404);
        }
        licenceQuery($pdo, 'SELECT id FROM accounts WHERE id=? FOR UPDATE', [$userId]);
        $assessment = licenceBookingState($pdo, $booking, $policy, true);
        if (!$assessment['canReplace']) {
            respond(['error' => $assessment['reason'] ?: 'Driver details can no longer be changed on this booking.'], 409);
        }
        $attached = [];
        foreach (licenceQuery($pdo, 'SELECT d.slot,r.* FROM booking_drivers d JOIN licence_revisions r ON r.id=d.revision_id
            WHERE d.booking_id=? AND d.removed_at IS NULL ORDER BY d.slot', [$bookingId]) as $row) {
            $attached[(int) $row['slot']] = $row;
        }
        if ($driverChange !== null) {
            $slot = $driverChange['slot'] ?? null;
            $details = $driverChange['details'] ?? null;
            if (!in_array($slot, [1, 2], true) || !is_array($details) || !isset($attached[0])) {
                respond(['error' => 'Check the additional driver details.'], 422);
            }
            $previous = $attached[$slot] ?? null;
            if ((int) ($previous['id'] ?? 0) !== $revision) {
                respond(['error' => 'The booked driver changed. Reload the booking and try again.', 'code' => 'licence.revision_changed'], 409);
            }
            $submission = licenceSubmission($details);
            foreach (array_diff_key($attached, [$slot => true]) as $existing) {
                if (strcasecmp($existing['licence'], $submission['licence']) === 0) {
                    respond(['error' => 'Use a separate licence submission for each driver.'], 422);
                }
            }
            $transmission = licenceQuery($pdo, 'SELECT transmission FROM vehicles WHERE id=?', [$booking['car_id']])->fetchColumn();
            $blocked = licenceQualification($submission, $booking['end_date'], $transmission ?: null, $policy);
            if ($blocked) {
                respond(['error' => $blocked['reason'], 'code' => $blocked['reasonCode']], 422);
            }
            $changed = !licenceMatches($previous, $submission) || in_array($previous['status'], ['Changes required', 'Rejected'], true);
            if ($changed) {
                setBookingDriver($pdo, $bookingId, $slot, $previous, writeLicenceRevision($pdo, $userId, false, $submission));
            }
        } else {
            $current = currentLicence($pdo, $userId, true);
            if (!$current || (int) $current['id'] !== $revision) {
                respond(['error' => 'Select your current licence submission.', 'code' => 'licence.revision_changed'], 409);
            }
            $changed = (int) ($attached[0]['id'] ?? 0) !== $revision;
            if ($changed) {
                setBookingDriver($pdo, $bookingId, 0, $attached[0] ?? null, $current);
            }
        }
        if ($driverChange === null && array_key_exists('additionalDrivers', $data)) {
            $submissions = licenceAdditionalSubmissions($data, $current);
            foreach ([1, 2] as $slot) {
                $previous = $attached[$slot] ?? null;
                $submission = $submissions[$slot] ?? null;
                if (($previous === null && $submission === null)
                    || ($previous && $submission && licenceMatches($previous, $submission)
                        && !in_array($previous['status'], ['Changes required', 'Rejected'], true))) {
                    continue;
                }
                $next = $submission ? writeLicenceRevision($pdo, $userId, false, $submission) : null;
                setBookingDriver($pdo, $bookingId, $slot, $previous, $next);
                $changed = true;
            }
        } elseif ($driverChange === null && $changed) {
            foreach (array_diff_key($attached, [0 => true]) as $existing) {
                if (strcasecmp($existing['licence'], $current['licence']) === 0) {
                    respond(['error' => 'Update the additional driver details when the same licence is chosen for the primary driver.'], 422);
                }
            }
        }
        if ($changed) {
            $pickupTime = licenceQuery($pdo, 'SELECT pickup_time FROM rental_journey WHERE booking_id=?', [$bookingId])->fetchColumn();
            $reviewDeadline = $pickupTime ? $booking['start_date'] . ' ' . $pickupTime : null;
            licenceQuery($pdo, 'INSERT INTO booking_licence_checks(booking_id,release_pending_hold_after) VALUES(?,?)
                ON DUPLICATE KEY UPDATE allow_pending_payment=0,
                    release_pending_hold_after=COALESCE(release_pending_hold_after, VALUES(release_pending_hold_after))',
                [$bookingId, $reviewDeadline]);
            licenceQuery($pdo, "UPDATE bookings SET status='Menunggu pengesahan' WHERE id=?", [$bookingId]);
            licenceQuery($pdo, 'INSERT INTO rental_events(booking_id,stage,staff_name,note) VALUES(?,?,?,?)',
                [$bookingId, 'Driver verification updated', $user['name'], '']);
            $booking['status'] = 'Menunggu pengesahan';
            $assessment = licenceBookingState($pdo, $booking, $policy, true);
        }
        $pdo->commit();
        respond(['ok' => true, 'licence' => $assessment]);
    }

    if ($action === 'staff-verify-details') {
        if (!$staff) {
            respond(['error' => 'Staff access required.'], 403);
        }
        $records = licenceStaffRecords($pdo, licenceRevisionId($data['revision'] ?? null));
        if (!$records) {
            respond(['error' => 'Licence submission unavailable.'], 404);
        }
        $record = $records[0];
        $reviewable = $record['status'] === 'Pending' && !$record['superseded_at'];
        respond(['verification' => licenceSummary($record, true) + licenceStaffExtra($record) + [
            'reviewable' => $reviewable,
            'profilePhoto' => licenceProfileAvatar($pdo, $record),
            'approvalBlock' => $reviewable ? licenceQualification($record, date('Y-m-d'), null, licencePolicy($pdo)) : null,
        ]]);
    }

    if ($action === 'staff-verify') {
        if (!$staff) {
            respond(['error' => 'Staff access required.'], 403);
        }
        $revision = licenceRevisionId($data['revision'] ?? null);
        $status = $data['status'] ?? '';
        $method = $data['method'] ?? 'Manual review';
        if (!in_array($status, ['Approved', 'Changes required', 'Rejected'], true)
            || !in_array($method, LICENCE_REVIEW_METHODS, true) || ($status === 'Approved' && $method === 'Manual review')) {
            respond(['error' => 'Select a valid review decision and check method.'], 422);
        }
        $reason = licenceText($data['reason'] ?? '', 500, 'reason for the decision', $status !== 'Approved');
        $pdo->beginTransaction();
        // Take the reviewer's foreign-key lock before the revision, as profile writes do.
        licenceQuery($pdo, 'SELECT id FROM accounts WHERE id=? LOCK IN SHARE MODE', [$userId])->fetchColumn();
        $record = licenceQuery($pdo, 'SELECT r.*,' . licenceEvidenceExistsSql() . ' AS has_evidence
            FROM licence_revisions r WHERE r.id=? FOR UPDATE', [$revision])->fetch();
        if (!$record) {
            respond(['error' => 'Licence submission unavailable.'], 404);
        }
        if ($record['status'] !== 'Pending' || $record['superseded_at']) {
            respond(['error' => 'The licence submission changed or was already reviewed.', 'code' => 'licence.review_changed'], 409);
        }
        if ($status === 'Approved') {
            $blocked = licenceQualification($record, date('Y-m-d'), null, $policy);
            if ($blocked) {
                respond(['error' => $blocked['reason'], 'code' => $blocked['reasonCode']], 409);
            }
            if ($method === 'MyJPJ' && $record['country'] !== 'MY') {
                respond(['error' => 'Select a check method for the foreign licence.'], 422);
            }
            if ($method === 'Remote evidence' && ($policy['remoteEvidence'] !== 'on-request' || !$record['has_evidence'])) {
                respond(['error' => 'Current requested licence evidence is required.'], 409);
            }
            if ($reason === '' && (($record['country'] !== 'MY' && $policy['foreign'] === 'review')
                || ($record['licence_type'] === 'Probationary' && $policy['probationary'] === 'review'))) {
                respond(['error' => 'Record why this licence qualifies under Roda policy.'], 422);
            }
        }
        licenceQuery($pdo, 'UPDATE licence_revisions SET status=?,review_reason=?,review_method=?,reviewed_at=UTC_TIMESTAMP(),
            reviewed_by=?,reviewer_name=?,evidence_requested_at=NULL,evidence_reason=NULL WHERE id=?',
            [$status, $reason, $method, $userId, $user['name'], $revision]);
        licenceQuery($pdo, 'DELETE FROM licence_evidence WHERE revision_id=?', [$revision]);
        $record = licenceQuery($pdo, 'SELECT * FROM licence_revisions WHERE id=?', [$revision])->fetch();
        $pdo->commit();
        respond(['ok' => true, 'verification' => licenceSummary($record)]);
    }

    if ($action === 'staff-licence-policy') {
        if (!$owner) {
            respond(['error' => 'Owner access required.'], 403);
        }
        $values = [];
        foreach (LICENCE_POLICY_DEFAULTS as $key => $default) {
            $value = $data[$key] ?? $policy[$key];
            $allowed = $key === 'remoteEvidence' ? ['off', 'on-request'] : ['review', 'allow', 'deny'];
            if (!in_array($value, $allowed, true)) {
                respond(['error' => 'Choose a valid licence policy.'], 422);
            }
            $values[$key] = $value;
        }
        licenceQuery($pdo, "INSERT INTO rental_settings(setting_key,setting_value) VALUES
            ('licence_probationary',?),('licence_foreign',?),('licence_remoteEvidence',?)
            ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)", array_values($values));
        respond(['ok' => true, 'licencePolicy' => $values]);
    }
}
