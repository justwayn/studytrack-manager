<?php
declare(strict_types=1);

$input = json_decode(stream_get_contents(STDIN), true, 512, JSON_THROW_ON_ERROR);

if ($input['operation'] === 'verify') {
    exit(password_verify($input['password'], $input['hash']) ? 0 : 1);
}

require $input['source'] . '/public/db.php';
$stmt = $pdo->prepare(
    "INSERT INTO users (first_name, last_name, age, email, education_level, password_hash,
                        verified, workspace, created_at, plan, stripe_customer_id)
     VALUES (?, ?, 20, ?, 'Other', ?, ?, ?, UTC_TIMESTAMP(), ?, ?)"
);
foreach ($input['accounts'] as $account) {
    $stmt->execute([
        $account['name'],
        $account['family'] ?? 'Fixture',
        $account['email'],
        isset($account['password']) ? password_hash($account['password'], PASSWORD_DEFAULT) : null,
        $account['verified'] ? 1 : 0,
        $account['workspace'] ?? null,
        $account['plan'] ?? 'free',
        $account['customer'] ?? null,
    ]);
}
