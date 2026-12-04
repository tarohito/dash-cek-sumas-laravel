<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class DatabaseBackupService
{
    private const ALLOWED_SYSTEM_SETTING_KEYS = [
        'app_settings',
        'tag_layout_templates',
        'tag_layout_active_id',
        'project_attribute_options',
        'rbac_permissions',
    ];

    /**
     * Builds a complete SQL (MySQL/MariaDB) or JSON backup payload and updates `lastBackupDate`.
     *
     * @return array{content: string, contentType: string, filename: string, backupDate: string}
     */
    public static function createBackup(string $format): array
    {
        $backupDate = RbacService::formatIndonesianTimestamp();
        $timestampIso = str_replace(':', '-', substr(gmdate('Y-m-d\TH:i:s'), 0, 19));

        $batches = DB::table('batches')->get()->map(fn ($r) => (array) $r)->all();
        $tags = DB::table('tags')->get()->map(fn ($r) => (array) $r)->all();
        $scanPoints = DB::table('scan_points')->get()->map(fn ($r) => (array) $r)->all();
        SecurityPolicyService::syncScanActivitiesTable();
        $scanActivities = DB::table('scan_activities')->get()->map(fn ($r) => (array) $r)->all();
        $categories = DB::table('categories')->get()->map(fn ($r) => (array) $r)->all();
        $brands = DB::table('brands')->get()->map(fn ($r) => (array) $r)->all();
        $products = DB::table('products')->get()->map(fn ($r) => (array) $r)->all();
        $auditLogs = DB::table('audit_logs')->orderByDesc('id')->get()->map(fn ($r) => (array) $r)->all();
        $passwordResetRequests = DB::table('password_reset_requests')->get()->map(fn ($r) => (array) $r)->all();
        $notifications = Schema::hasTable('notifications')
            ? DB::table('notifications')->orderByDesc('createdAtTs')->get()->map(fn ($r) => (array) $r)->all()
            : [];
        $readNotifications = DB::table('read_notifications')->get()->map(fn ($r) => (array) $r)->all();
        $systemSettings = DB::table('system_settings')->get()->map(fn ($r) => (array) $r)->all();
        $providerSupportSettings = Schema::hasTable('provider_support_settings')
            ? DB::table('provider_support_settings')->get()->map(fn ($r) => (array) $r)->all()
            : [];
        $trashItems = Schema::hasTable('trash_items')
            ? DB::table('trash_items')->get()->map(fn ($r) => (array) $r)->all()
            : [];
        $settingsRow = DB::table('system_settings')->where('key', 'app_settings')->first(['value']);

        try {
            $current = ($settingsRow && !empty($settingsRow->value))
                ? (json_decode((string) $settingsRow->value, true) ?: SecurityPolicyService::defaultSystemSettings())
                : SecurityPolicyService::mergeSystemSettings(SecurityPolicyService::defaultSystemSettings());
            $current['backupInfo'] = array_merge(
                SecurityPolicyService::defaultSystemSettings()['backupInfo'],
                is_array($current['backupInfo'] ?? null) ? $current['backupInfo'] : [],
                ['lastBackupDate' => $backupDate]
            );
            DB::table('system_settings')->updateOrInsert(
                ['key' => 'app_settings'],
                ['value' => json_encode($current), 'updatedAt' => $backupDate]
            );
            Cache::forget(SecurityPolicyService::SETTINGS_CACHE_KEY);
        } catch (\Throwable) {
        }

        if ($format === 'mysql' || $format === 'sql') {
            $usersFull = DB::table('users')->get()->map(fn ($r) => (array) $r)->all();
            $sqlDump = self::buildMysqlDump(
                $backupDate,
                $batches,
                $tags,
                $scanPoints,
                $scanActivities,
                $auditLogs,
                $usersFull,
                $brands,
                $products,
                $passwordResetRequests,
                $notifications,
                $readNotifications,
                $categories,
                $systemSettings,
                $providerSupportSettings,
                $trashItems
            );

            return [
                'content' => $sqlDump,
                'contentType' => 'application/sql; charset=utf-8',
                'filename' => "sumas-backup-mysql-{$timestampIso}.sql",
                'backupDate' => $backupDate,
            ];
        }

        $users = DB::table('users')
            ->select(['id', 'name', 'username', 'email', 'phone', 'role', 'avatar', 'status', 'createdAt'])
            ->get()
            ->map(fn ($r) => (array) $r)
            ->all();

        $payload = [
            'system' => 'Sumas Anti-Counterfeiting Platform (Laravel + MySQL)',
            'version' => '2.6.0-Enterprise',
            'backupGeneratedAt' => $backupDate,
            'summary' => [
                'totalBatches' => count($batches),
                'totalTags' => count($tags),
                'totalScanPoints' => count($scanPoints),
                'totalScanActivities' => count($scanActivities),
                'totalCategories' => count($categories),
                'totalBrands' => count($brands),
                'totalProducts' => count($products),
                'totalUsers' => count($users),
                'totalAuditLogs' => count($auditLogs),
                'totalNotifications' => count($notifications),
                'totalTrashItems' => count($trashItems),
            ],
            'data' => [
                'batches' => $batches,
                'tags' => $tags,
                'scanPoints' => $scanPoints,
                'scanActivities' => $scanActivities,
                'categories' => $categories,
                'brands' => $brands,
                'products' => $products,
                'users' => $users,
                'auditLogs' => $auditLogs,
                'passwordResetRequests' => $passwordResetRequests,
                'notifications' => $notifications,
                'readNotifications' => $readNotifications,
                'trashItems' => $trashItems,
                'providerSupportSettings' => $providerSupportSettings,
                'systemSettings' => array_values(array_filter(
                    $systemSettings,
                    static fn ($s) => in_array((string) ($s['key'] ?? ''), self::ALLOWED_SYSTEM_SETTING_KEYS, true)
                )),
                'settings' => ($settingsRow && !empty($settingsRow->value))
                    ? (json_decode((string) $settingsRow->value, true) ?: SecurityPolicyService::defaultSystemSettings())
                    : SecurityPolicyService::defaultSystemSettings(),
            ],
        ];

        return [
            'content' => (string) json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE),
            'contentType' => 'application/json; charset=utf-8',
            'filename' => "sumas-backup-{$timestampIso}.json",
            'backupDate' => $backupDate,
        ];
    }

    /**
     * Transactionally restores a validated JSON backup data section into the database.
     *
     * @return array{batches: int, tags: int, brands: int, products: int, categories: int}
     */
    public static function restoreBackup(array $data): array
    {
        $stats = ['batches' => 0, 'tags' => 0, 'brands' => 0, 'products' => 0, 'categories' => 0];

        DB::transaction(function () use ($data, &$stats) {
            if (is_array($data['batches'] ?? null)) {
                DB::table('batches')->delete();
                $rows = [];
                foreach ($data['batches'] as $b) {
                    $rows[] = [
                        'id' => $b['id'],
                        'batchId' => $b['batchId'],
                        'date' => $b['date'] ?? '',
                        'project' => $b['project'] ?? null,
                        'sku' => $b['sku'] ?? '',
                        'brand' => $b['brand'] ?? '',
                        'qty' => (int) ($b['qty'] ?? 0),
                        'specs' => $b['specs'] ?? null,
                        'pinLength' => (int) ($b['pinLength'] ?? 8),
                        'status' => $b['status'] ?? 'Aktif',
                        'isB2B' => !empty($b['isB2B']) ? 1 : 0,
                        'redirectUrl' => $b['redirectUrl'] ?? SecurityHardeningService::defaultQrRedirectUrl(),
                        'qrType' => $b['qrType'] ?? 'dynamic',
                        'requirePin' => (isset($b['requirePin']) && ($b['requirePin'] === 0 || $b['requirePin'] === false)) ? 0 : 1,
                        'enableGps' => (isset($b['enableGps']) && ($b['enableGps'] === 0 || $b['enableGps'] === false)) ? 0 : 1,
                    ];
                    $stats['batches']++;
                }
                foreach (array_chunk($rows, 200) as $chunk) {
                    DB::table('batches')->insert($chunk);
                }
            }

            if (is_array($data['tags'] ?? null)) {
                DB::table('tags')->delete();
                $rows = [];
                foreach ($data['tags'] as $t) {
                    $rows[] = [
                        'id' => $t['id'],
                        'batchId' => $t['batchId'],
                        'tagNumber' => $t['tagNumber'],
                        'pin' => $t['pin'],
                        'status' => $t['status'] ?? 'Tersedia',
                        'project' => $t['project'] ?? null,
                        'specs' => $t['specs'] ?? null,
                        'codeType' => $t['codeType'] ?? null,
                        'warranty' => $t['warranty'] ?? null,
                        'warrantyStartDate' => $t['warrantyStartDate'] ?? null,
                        'warrantyEndDate' => $t['warrantyEndDate'] ?? null,
                        'warrantyDurationValue' => isset($t['warrantyDurationValue']) ? (int) $t['warrantyDurationValue'] : null,
                        'warrantyDurationUnit' => $t['warrantyDurationUnit'] ?? null,
                        'prodCode' => $t['prodCode'] ?? null,
                        'note' => $t['note'] ?? null,
                        'allocatedAt' => $t['allocatedAt'] ?? null,
                    ];
                    $stats['tags']++;
                }
                foreach (array_chunk($rows, 400) as $chunk) {
                    DB::table('tags')->insert($chunk);
                }
            }

            if (is_array($data['scanPoints'] ?? null)) {
                DB::table('scan_points')->delete();
                $rows = [];
                foreach ($data['scanPoints'] as $s) {
                    $hist = isset($s['scanHistory'])
                        ? (is_string($s['scanHistory']) ? $s['scanHistory'] : json_encode($s['scanHistory']))
                        : null;
                    $rows[] = [
                        'id' => $s['id'],
                        'city' => $s['city'] ?? '',
                        'province' => $s['province'] ?? '',
                        'venue' => $s['venue'] ?? null,
                        'lat' => (float) ($s['lat'] ?? 0),
                        'lng' => (float) ($s['lng'] ?? 0),
                        'totalScans' => (int) ($s['totalScans'] ?? 0),
                        'todayScans' => (int) ($s['todayScans'] ?? 0),
                        'brand' => $s['brand'] ?? '',
                        'productType' => $s['productType'] ?? null,
                        'batchId' => $s['batchId'] ?? null,
                        'latestTagId' => $s['latestTagId'] ?? null,
                        'pin' => $s['pin'] ?? null,
                        'latestTime' => $s['latestTime'] ?? null,
                        'isB2B' => !empty($s['isB2B']) ? 1 : 0,
                        'status' => $s['status'] ?? 'valid',
                        'anomalyReason' => $s['anomalyReason'] ?? null,
                        'deviceInfo' => $s['deviceInfo'] ?? null,
                        'scanHistory' => $hist,
                        'createdAt' => $s['createdAt'] ?? null,
                    ];
                }
                foreach (array_chunk($rows, 200) as $chunk) {
                    DB::table('scan_points')->insert($chunk);
                }
            }

            if (is_array($data['scanActivities'] ?? null)) {
                DB::table('scan_activities')->delete();
                $rows = [];
                foreach ($data['scanActivities'] as $a) {
                    $rows[] = [
                        'rangeType' => $a['rangeType'] ?? '7d',
                        'label' => $a['label'] ?? '',
                        'fullDate' => $a['fullDate'] ?? '',
                        'scans' => (int) ($a['scans'] ?? 0),
                        'valid' => (int) ($a['valid'] ?? 0),
                        'topBrand' => $a['topBrand'] ?? '',
                        'sortOrder' => (int) ($a['sortOrder'] ?? 0),
                    ];
                }
                foreach (array_chunk($rows, 200) as $chunk) {
                    DB::table('scan_activities')->insert($chunk);
                }
            }

            if (is_array($data['categories'] ?? null)) {
                DB::table('categories')->delete();
                $rows = [];
                foreach ($data['categories'] as $c) {
                    $rows[] = [
                        'id' => $c['id'],
                        'name' => $c['name'],
                        'parentId' => $c['parentId'] ?? null,
                        'level' => (int) ($c['level'] ?? 1),
                        'createdAt' => $c['createdAt'] ?? gmdate('Y-m-d'),
                        'specSchema' => $c['specSchema'] ?? null,
                    ];
                    $stats['categories']++;
                }
                foreach (array_chunk($rows, 200) as $chunk) {
                    DB::table('categories')->insert($chunk);
                }
            }

            if (is_array($data['brands'] ?? null)) {
                DB::table('brands')->delete();
                $rows = [];
                foreach ($data['brands'] as $br) {
                    $rows[] = [
                        'id' => $br['id'],
                        'name' => $br['name'],
                        'logo' => $br['logo'] ?? null,
                        'ownerId' => $br['ownerId'] ?? '',
                        'description' => $br['description'] ?? null,
                        'businessType' => $br['businessType'] ?? 'Retail',
                        'status' => $br['status'] ?? 'Aktif',
                        'createdAt' => $br['createdAt'] ?? gmdate('Y-m-d'),
                    ];
                    $stats['brands']++;
                }
                foreach (array_chunk($rows, 200) as $chunk) {
                    DB::table('brands')->insert($chunk);
                }
            }

            if (is_array($data['products'] ?? null)) {
                DB::table('products')->delete();
                $rows = [];
                foreach ($data['products'] as $p) {
                    $rows[] = [
                        'id' => $p['id'],
                        'brandId' => $p['brandId'] ?? null,
                        'brandName' => $p['brandName'] ?? '',
                        'sku' => $p['sku'] ?? '',
                        'category' => $p['category'] ?? null,
                        'isB2B' => !empty($p['isB2B']) ? 1 : 0,
                        'description' => $p['description'] ?? null,
                        'createdAt' => $p['createdAt'] ?? null,
                        'skuCode' => $p['skuCode'] ?? null,
                        'image' => $p['image'] ?? null,
                    ];
                    $stats['products']++;
                }
                foreach (array_chunk($rows, 200) as $chunk) {
                    DB::table('products')->insert($chunk);
                }
            }

            if (is_array($data['auditLogs'] ?? null)) {
                DB::table('audit_logs')->delete();
                $rows = [];
                foreach ($data['auditLogs'] as $l) {
                    $chg = is_string($l['changes'] ?? null) ? $l['changes'] : json_encode($l['changes'] ?? []);
                    $rows[] = [
                        'id' => $l['id'],
                        'batchId' => $l['batchId'] ?? '',
                        'timestamp' => $l['timestamp'] ?? '',
                        'user' => $l['user'] ?? 'System',
                        'reason' => $l['reason'] ?? '',
                        'changes' => $chg,
                    ];
                }
                foreach (array_chunk($rows, 200) as $chunk) {
                    DB::table('audit_logs')->insert($chunk);
                }
            }

            if (is_array($data['notifications'] ?? null) && Schema::hasTable('notifications')) {
                DB::table('notifications')->delete();
                $rows = [];
                foreach ($data['notifications'] as $n) {
                    if (!is_array($n) || empty($n['id'])) {
                        continue;
                    }
                    $metaRaw = isset($n['metadata'])
                        ? (is_string($n['metadata']) ? $n['metadata'] : json_encode($n['metadata'], JSON_UNESCAPED_UNICODE))
                        : null;
                    $rows[] = [
                        'id' => $n['id'],
                        'type' => $n['type'] ?? 'info',
                        'severity' => $n['severity'] ?? 'info',
                        'audience' => $n['audience'] ?? 'brand_scope',
                        'targetUserId' => $n['targetUserId'] ?? null,
                        'brandName' => $n['brandName'] ?? null,
                        'brandId' => $n['brandId'] ?? null,
                        'title' => $n['title'] ?? '',
                        'subtitle' => $n['subtitle'] ?? null,
                        'description' => $n['description'] ?? null,
                        'entityType' => $n['entityType'] ?? null,
                        'entityId' => $n['entityId'] ?? null,
                        'status' => $n['status'] ?? 'info',
                        'metadata' => $metaRaw,
                        'dedupeKey' => $n['dedupeKey'] ?? null,
                        'createdAtTs' => (int) ($n['createdAtTs'] ?? round(microtime(true) * 1000)),
                    ];
                }
                foreach (array_chunk($rows, 200) as $chunk) {
                    DB::table('notifications')->insert($chunk);
                }
            }

            if (is_array($data['readNotifications'] ?? null) && Schema::hasTable('read_notifications')) {
                DB::table('read_notifications')->delete();
                $rows = [];
                foreach ($data['readNotifications'] as $rn) {
                    if (!is_array($rn) || empty($rn['userId']) || empty($rn['notificationId'])) {
                        continue;
                    }
                    $rows[] = [
                        'userId' => $rn['userId'],
                        'notificationId' => $rn['notificationId'],
                        'readAt' => $rn['readAt'] ?? RbacService::formatIndonesianTimestamp(),
                    ];
                }
                foreach (array_chunk($rows, 200) as $chunk) {
                    DB::table('read_notifications')->insert($chunk);
                }
            }

            if (is_array($data['trashItems'] ?? null) && Schema::hasTable('trash_items')) {
                DB::table('trash_items')->delete();
                $rows = [];
                foreach ($data['trashItems'] as $t) {
                    if (empty($t['id']) || empty($t['entityType']) || empty($t['entityId'])) {
                        continue;
                    }
                    $payloadRaw = is_string($t['payload'] ?? null) ? $t['payload'] : json_encode($t['payload'] ?? []);
                    $rows[] = [
                        'id' => $t['id'],
                        'entityType' => $t['entityType'],
                        'entityId' => $t['entityId'],
                        'title' => $t['title'] ?? $t['entityId'],
                        'subtitle' => $t['subtitle'] ?? null,
                        'brandName' => $t['brandName'] ?? null,
                        'brandId' => $t['brandId'] ?? null,
                        'deletedById' => $t['deletedById'] ?? null,
                        'deletedByName' => $t['deletedByName'] ?? 'Sistem',
                        'deletedAt' => $t['deletedAt'] ?? gmdate('Y-m-d\TH:i:s\Z'),
                        'deletedAtTs' => (int) ($t['deletedAtTs'] ?? round(microtime(true) * 1000)),
                        'expiresAtTs' => (int) ($t['expiresAtTs'] ?? (round(microtime(true) * 1000) + TrashService::RETENTION_MS)),
                        'itemCount' => max(1, (int) ($t['itemCount'] ?? 1)),
                        'payload' => $payloadRaw,
                    ];
                }
                foreach (array_chunk($rows, 100) as $chunk) {
                    DB::table('trash_items')->insert($chunk);
                }
            }

            $now = RbacService::formatIndonesianTimestamp();
            if (is_array($data['systemSettings'] ?? null)) {
                foreach ($data['systemSettings'] as $entry) {
                    if (!is_array($entry)) {
                        continue;
                    }
                    $k = (string) ($entry['key'] ?? '');
                    if (!in_array($k, self::ALLOWED_SYSTEM_SETTING_KEYS, true)) {
                        continue;
                    }
                    $rawVal = $entry['value'] ?? null;
                    if ($rawVal === null) {
                        continue;
                    }
                    $valStr = is_string($rawVal) ? $rawVal : json_encode($rawVal, JSON_UNESCAPED_UNICODE);
                    if ($k === 'app_settings') {
                        $decoded = json_decode($valStr, true);
                        $valStr = json_encode(SecurityPolicyService::mergeSystemSettings(is_array($decoded) ? $decoded : []));
                    } elseif ($k === 'rbac_permissions') {
                        $decoded = json_decode($valStr, true);
                        $valStr = json_encode(RbacService::mergeRbacMatrix(is_array($decoded) ? $decoded : []));
                    }
                    DB::table('system_settings')->updateOrInsert(
                        ['key' => $k],
                        ['value' => $valStr, 'updatedAt' => (string) ($entry['updatedAt'] ?? $now)]
                    );
                }
            }

            if (is_array($data['settings'] ?? null)) {
                $safeSettings = SecurityPolicyService::mergeSystemSettings($data['settings']);
                DB::table('system_settings')->updateOrInsert(
                    ['key' => 'app_settings'],
                    ['value' => json_encode($safeSettings), 'updatedAt' => $now]
                );
                SecurityPolicyService::saveProviderSupportSettings($safeSettings['providerSupport'], 'Restore', $now);
            }

            if (is_array($data['providerSupportSettings'] ?? null) && Schema::hasTable('provider_support_settings')) {
                $firstRow = $data['providerSupportSettings'][0] ?? null;
                if (is_array($firstRow)) {
                    $restoredSupport = SecurityPolicyService::mergeSystemSettings([
                        'providerSupport' => [
                            'whatsappEnabled' => !empty($firstRow['whatsappEnabled']),
                            'whatsappNumber' => (string) ($firstRow['whatsappNumber'] ?? ''),
                            'label' => (string) ($firstRow['label'] ?? ''),
                            'defaultMessage' => (string) ($firstRow['defaultMessage'] ?? ''),
                        ],
                    ])['providerSupport'];
                    SecurityPolicyService::saveProviderSupportSettings(
                        $restoredSupport,
                        isset($firstRow['updatedBy']) ? (string) $firstRow['updatedBy'] : null,
                        (string) ($firstRow['updatedAt'] ?? $now)
                    );
                }
            }
        });

        Cache::forget(SecurityPolicyService::SETTINGS_CACHE_KEY);
        Cache::forget(RbacService::RBAC_CACHE_KEY);
        StatsCacheService::bump();

        return $stats;
    }

    private static function buildMysqlDump(
        string $backupDate,
        array $batches,
        array $tags,
        array $scanPoints,
        array $scanActivities,
        array $auditLogs,
        array $usersFull,
        array $brands,
        array $products,
        array $passwordResetRequests,
        array $notifications,
        array $readNotifications,
        array $categories,
        array $systemSettings,
        array $providerSupportSettings,
        array $trashItems
    ): string {
        $esc = static function (mixed $val): string {
            if ($val === null) {
                return 'NULL';
            }
            if (is_int($val) || is_float($val)) {
                return is_finite((float) $val) ? (string) $val : 'NULL';
            }
            if (is_bool($val)) {
                return $val ? '1' : '0';
            }
            $s = str_replace(
                ['\\', "\0", "\n", "\r", "\x1a", "'"],
                ['\\\\', '\\0', '\\n', '\\r', '\\Z', "\\'"],
                (string) $val
            );

            return "'{$s}'";
        };

        $insertBlocks = static function (string $table, array $cols, array $rows) use ($esc): string {
            if (count($rows) === 0) {
                return '';
            }
            $colList = implode(', ', array_map(fn ($c) => "`{$c}`", $cols));
            $chunks = [];
            foreach (array_chunk($rows, 100) as $slice) {
                $values = [];
                foreach ($slice as $r) {
                    $vals = array_map(fn ($c) => $esc($r[$c] ?? null), $cols);
                    $values[] = '(' . implode(', ', $vals) . ')';
                }
                $chunks[] = "INSERT INTO `{$table}` ({$colList}) VALUES\n" . implode(",\n", $values) . ';';
            }

            return implode("\n\n", $chunks) . "\n";
        };

        $schemaDdl = <<<'SQL'
CREATE TABLE IF NOT EXISTS `batches` (
  `id` VARCHAR(128) NOT NULL,
  `batchId` VARCHAR(128) NOT NULL,
  `date` VARCHAR(80) NOT NULL,
  `project` TEXT NULL,
  `sku` VARCHAR(200) NOT NULL,
  `brand` VARCHAR(120) NOT NULL,
  `qty` INT NOT NULL,
  `specs` TEXT NULL,
  `pinLength` INT NOT NULL,
  `status` VARCHAR(40) NOT NULL,
  `isB2B` TINYINT NOT NULL DEFAULT 0,
  `redirectUrl` VARCHAR(500) NULL DEFAULT NULL,
  `qrType` VARCHAR(20) NOT NULL DEFAULT 'dynamic',
  `requirePin` TINYINT NOT NULL DEFAULT 1,
  `enableGps` TINYINT NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  KEY `idx_batches_batchId` (`batchId`),
  KEY `idx_batches_date` (`date`),
  KEY `idx_batches_brand` (`brand`),
  KEY `idx_batches_status` (`status`),
  KEY `idx_batches_brand_date_id` (`brand`, `date`, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `tags` (
  `id` VARCHAR(128) NOT NULL,
  `batchId` VARCHAR(128) NOT NULL,
  `tagNumber` VARCHAR(128) NOT NULL,
  `pin` VARCHAR(32) NOT NULL,
  `status` VARCHAR(40) NOT NULL,
  `project` VARCHAR(255) NULL,
  `specs` TEXT NULL,
  `codeType` VARCHAR(120) NULL,
  `warranty` VARCHAR(120) NULL,
  `warrantyStartDate` VARCHAR(16) NULL,
  `warrantyEndDate` VARCHAR(16) NULL,
  `warrantyDurationValue` INT NULL,
  `warrantyDurationUnit` VARCHAR(16) NULL,
  `prodCode` VARCHAR(120) NULL,
  `note` TEXT NULL,
  `allocatedAt` VARCHAR(80) NULL,
  PRIMARY KEY (`id`),
  KEY `idx_tags_batchId` (`batchId`),
  KEY `idx_tags_tagNumber` (`tagNumber`),
  KEY `idx_tags_pin` (`pin`),
  KEY `idx_tags_status` (`status`),
  KEY `idx_tags_search` (`batchId`, `status`, `tagNumber`),
  KEY `idx_tags_batch_status_project` (`batchId`, `status`, `project`),
  KEY `idx_tags_batch_status_alloc` (`batchId`, `status`, `allocatedAt`),
  KEY `idx_tags_batch_prod_id` (`batchId`, `prodCode`, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `scan_points` (
  `id` VARCHAR(128) NOT NULL,
  `city` VARCHAR(120) NOT NULL,
  `province` VARCHAR(120) NOT NULL,
  `venue` VARCHAR(255) NULL,
  `lat` DOUBLE NOT NULL,
  `lng` DOUBLE NOT NULL,
  `totalScans` INT NOT NULL,
  `todayScans` INT NOT NULL,
  `brand` VARCHAR(120) NOT NULL,
  `productType` VARCHAR(200) NULL,
  `batchId` VARCHAR(128) NULL,
  `latestTagId` VARCHAR(128) NULL,
  `pin` VARCHAR(32) NULL,
  `latestTime` VARCHAR(80) NULL,
  `isB2B` TINYINT NOT NULL DEFAULT 0,
  `status` VARCHAR(40) NOT NULL DEFAULT 'valid',
  `anomalyReason` TEXT NULL,
  `deviceInfo` VARCHAR(255) NULL,
  `scanHistory` LONGTEXT NULL,
  `createdAt` VARCHAR(80) NULL,
  PRIMARY KEY (`id`),
  KEY `idx_scan_points_brand` (`brand`),
  KEY `idx_scan_points_tagId` (`latestTagId`),
  KEY `idx_scan_points_pin` (`pin`),
  KEY `idx_scan_points_status` (`status`),
  KEY `idx_scan_points_batchId` (`batchId`),
  KEY `idx_scan_points_brand_status` (`brand`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `scan_activities` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `rangeType` VARCHAR(16) NOT NULL,
  `label` VARCHAR(64) NOT NULL,
  `fullDate` VARCHAR(120) NOT NULL,
  `scans` INT NOT NULL,
  `valid` INT NOT NULL,
  `topBrand` VARCHAR(120) NOT NULL,
  `sortOrder` INT NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_scan_activities_range` (`rangeType`, `sortOrder`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` BIGINT NOT NULL,
  `batchId` VARCHAR(128) NOT NULL,
  `timestamp` VARCHAR(80) NOT NULL,
  `user` VARCHAR(120) NOT NULL,
  `reason` TEXT NOT NULL,
  `changes` LONGTEXT NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_audit_logs_batchId` (`batchId`),
  KEY `idx_audit_logs_batch_id` (`batchId`, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `users` (
  `id` VARCHAR(128) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `username` VARCHAR(80) NULL,
  `email` VARCHAR(160) NOT NULL,
  `phone` VARCHAR(40) NULL,
  `role` VARCHAR(64) NOT NULL,
  `avatar` LONGTEXT NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'Aktif',
  `createdAt` VARCHAR(80) NULL,
  `password` VARCHAR(255) NULL,
  PRIMARY KEY (`id`),
  KEY `idx_users_username` (`username`),
  KEY `idx_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `brands` (
  `id` VARCHAR(128) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `logo` LONGTEXT NULL,
  `ownerId` VARCHAR(128) NOT NULL,
  `description` TEXT NULL,
  `businessType` VARCHAR(32) NOT NULL DEFAULT 'Retail',
  `status` VARCHAR(32) NOT NULL,
  `createdAt` VARCHAR(80) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_brands_ownerId` (`ownerId`),
  KEY `idx_brands_name` (`name`),
  KEY `idx_brands_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `products` (
  `id` VARCHAR(128) NOT NULL,
  `brandId` VARCHAR(128) NULL,
  `brandName` VARCHAR(120) NOT NULL,
  `sku` VARCHAR(200) NOT NULL,
  `category` VARCHAR(360) NULL,
  `isB2B` TINYINT NOT NULL DEFAULT 0,
  `description` TEXT NULL,
  `createdAt` VARCHAR(80) NULL,
  `skuCode` VARCHAR(80) NULL,
  `image` LONGTEXT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_products_brandId` (`brandId`),
  KEY `idx_products_brandName` (`brandName`),
  KEY `idx_products_sku` (`sku`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `password_reset_requests` (
  `id` VARCHAR(128) NOT NULL,
  `userId` VARCHAR(128) NULL,
  `requestedAt` VARCHAR(80) NOT NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'Menunggu',
  `actionNote` TEXT NULL,
  `createdAtTs` BIGINT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_pr_userId` (`userId`),
  KEY `idx_pr_created` (`createdAtTs`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `notifications` (
  `id` VARCHAR(128) NOT NULL,
  `type` VARCHAR(40) NOT NULL,
  `severity` VARCHAR(20) NOT NULL DEFAULT 'info',
  `audience` VARCHAR(32) NOT NULL DEFAULT 'brand_scope',
  `targetUserId` VARCHAR(128) NULL,
  `brandName` VARCHAR(120) NULL,
  `brandId` VARCHAR(128) NULL,
  `title` VARCHAR(255) NOT NULL,
  `subtitle` VARCHAR(255) NULL,
  `description` TEXT NULL,
  `entityType` VARCHAR(64) NULL,
  `entityId` VARCHAR(128) NULL,
  `status` VARCHAR(40) NOT NULL DEFAULT 'info',
  `metadata` LONGTEXT NULL,
  `dedupeKey` VARCHAR(191) NULL,
  `createdAtTs` BIGINT NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_notifications_created` (`createdAtTs`),
  KEY `idx_notifications_audience` (`audience`, `createdAtTs`),
  KEY `idx_notifications_entity` (`entityType`, `entityId`),
  KEY `idx_notifications_dedupe` (`dedupeKey`, `createdAtTs`),
  KEY `idx_notifications_brand_created` (`brandName`, `createdAtTs`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `read_notifications` (
  `userId` VARCHAR(128) NOT NULL,
  `notificationId` VARCHAR(128) NOT NULL,
  `readAt` VARCHAR(80) NOT NULL,
  PRIMARY KEY (`userId`, `notificationId`),
  KEY `idx_read_notifications_user` (`userId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `categories` (
  `id` VARCHAR(128) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `parentId` VARCHAR(128) NULL,
  `level` INT NOT NULL,
  `createdAt` VARCHAR(80) NOT NULL,
  `specSchema` LONGTEXT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_categories_parent` (`parentId`),
  KEY `idx_categories_level` (`level`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `system_settings` (
  `key` VARCHAR(128) NOT NULL,
  `value` LONGTEXT NOT NULL,
  `updatedAt` VARCHAR(80) NOT NULL,
  PRIMARY KEY (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `provider_support_settings` (
  `id` TINYINT UNSIGNED NOT NULL,
  `whatsappEnabled` TINYINT(1) NOT NULL DEFAULT 0,
  `whatsappNumber` VARCHAR(32) NOT NULL DEFAULT '',
  `normalizedWhatsappNumber` VARCHAR(20) NOT NULL DEFAULT '',
  `label` VARCHAR(60) NOT NULL DEFAULT '',
  `defaultMessage` VARCHAR(320) NOT NULL DEFAULT 'Halo Tim Layanan, saya membutuhkan bantuan terkait dashboard.',
  `updatedBy` VARCHAR(120) NULL,
  `updatedAt` VARCHAR(80) NOT NULL DEFAULT '',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `trash_items` (
  `id` VARCHAR(128) NOT NULL,
  `entityType` VARCHAR(40) NOT NULL,
  `entityId` VARCHAR(128) NOT NULL,
  `title` VARCHAR(255) NOT NULL,
  `subtitle` VARCHAR(255) NULL,
  `brandName` VARCHAR(120) NULL,
  `brandId` VARCHAR(128) NULL,
  `deletedById` VARCHAR(128) NULL,
  `deletedByName` VARCHAR(120) NOT NULL,
  `deletedAt` VARCHAR(80) NOT NULL,
  `deletedAtTs` BIGINT NOT NULL,
  `expiresAtTs` BIGINT NOT NULL,
  `itemCount` INT NOT NULL DEFAULT 1,
  `payload` LONGTEXT NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_trash_entity_type` (`entityType`),
  KEY `idx_trash_entity_id` (`entityId`),
  KEY `idx_trash_brand` (`brandName`),
  KEY `idx_trash_deleted_at` (`deletedAtTs`),
  KEY `idx_trash_expires_at` (`expiresAtTs`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
SQL;

        $blocks = array_filter([
            '-- SUMAS DATABASE BACKUP (MySQL / MariaDB - phpMyAdmin Ready)',
            "-- Dibuat pada: {$backupDate}",
            'SET NAMES utf8mb4;',
            'SET FOREIGN_KEY_CHECKS = 0;',
            $schemaDdl,
            $insertBlocks('batches', ['id', 'batchId', 'date', 'project', 'sku', 'brand', 'qty', 'specs', 'pinLength', 'status', 'isB2B', 'redirectUrl', 'qrType', 'requirePin', 'enableGps'], $batches),
            $insertBlocks('tags', ['id', 'batchId', 'tagNumber', 'pin', 'status', 'project', 'specs', 'codeType', 'warranty', 'warrantyStartDate', 'warrantyEndDate', 'warrantyDurationValue', 'warrantyDurationUnit', 'prodCode', 'note', 'allocatedAt'], $tags),
            $insertBlocks('scan_points', ['id', 'city', 'province', 'venue', 'lat', 'lng', 'totalScans', 'todayScans', 'brand', 'productType', 'batchId', 'latestTagId', 'pin', 'latestTime', 'isB2B', 'status', 'anomalyReason', 'deviceInfo', 'scanHistory', 'createdAt'], $scanPoints),
            $insertBlocks('scan_activities', ['id', 'rangeType', 'label', 'fullDate', 'scans', 'valid', 'topBrand', 'sortOrder'], $scanActivities),
            $insertBlocks('audit_logs', ['id', 'batchId', 'timestamp', 'user', 'reason', 'changes'], $auditLogs),
            $insertBlocks('users', ['id', 'name', 'username', 'email', 'phone', 'role', 'avatar', 'status', 'createdAt', 'password'], $usersFull),
            $insertBlocks('brands', ['id', 'name', 'logo', 'ownerId', 'description', 'businessType', 'status', 'createdAt'], $brands),
            $insertBlocks('products', ['id', 'brandId', 'brandName', 'sku', 'category', 'isB2B', 'description', 'createdAt', 'skuCode', 'image'], $products),
            $insertBlocks('password_reset_requests', ['id', 'userId', 'requestedAt', 'status', 'actionNote', 'createdAtTs'], $passwordResetRequests),
            $insertBlocks('notifications', ['id', 'type', 'severity', 'audience', 'targetUserId', 'brandName', 'brandId', 'title', 'subtitle', 'description', 'entityType', 'entityId', 'status', 'metadata', 'dedupeKey', 'createdAtTs'], $notifications),
            $insertBlocks('read_notifications', ['userId', 'notificationId', 'readAt'], $readNotifications),
            $insertBlocks('categories', ['id', 'name', 'parentId', 'level', 'createdAt', 'specSchema'], $categories),
            $insertBlocks('system_settings', ['key', 'value', 'updatedAt'], $systemSettings),
            $insertBlocks('provider_support_settings', ['id', 'whatsappEnabled', 'whatsappNumber', 'normalizedWhatsappNumber', 'label', 'defaultMessage', 'updatedBy', 'updatedAt'], $providerSupportSettings),
            $insertBlocks('trash_items', ['id', 'entityType', 'entityId', 'title', 'subtitle', 'brandName', 'brandId', 'deletedById', 'deletedByName', 'deletedAt', 'deletedAtTs', 'expiresAtTs', 'itemCount', 'payload'], $trashItems),
            'SET FOREIGN_KEY_CHECKS = 1;',
        ]);

        return implode("\n\n", $blocks);
    }
}
