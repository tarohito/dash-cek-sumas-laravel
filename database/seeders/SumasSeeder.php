<?php

namespace Database\Seeders;

use App\Services\RbacService;
use App\Services\SecurityHardeningService;
use App\Services\SecurityPolicyService;
use App\Services\StatsCacheService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class SumasSeeder extends Seeder
{
    public function run(): void
    {
        $jsonPath = database_path('seeders/data/sumas_seed.json');
        $raw = file_get_contents($jsonPath);
        $data = json_decode($raw ?: '{}', true);

        if (!is_array($data)) {
            return;
        }

        $configuredSeedPassword = trim((string) config('app.seed_default_password', ''));
        $plainSeedPassword = $configuredSeedPassword !== '' ? $configuredSeedPassword : Str::random(20);
        $defaultBcrypt = Hash::make($plainSeedPassword);
        $defaultRedirectUrl = SecurityHardeningService::defaultQrRedirectUrl();

        DB::transaction(function () use ($data, $defaultBcrypt, $defaultRedirectUrl) {
            if (!empty($data['users']) && is_array($data['users'])) {
                foreach ($data['users'] as $user) {
                    if (!is_array($user) || empty($user['id'])) {
                        continue;
                    }
                    $existingPwd = DB::table('users')->where('id', $user['id'])->value('password');
                    $passwordHash = is_string($existingPwd) && $existingPwd !== ''
                        ? $existingPwd
                        : $defaultBcrypt;

                    DB::table('users')->updateOrInsert(
                        ['id' => $user['id']],
                        [...$user, 'password' => $passwordHash]
                    );
                }
            }

            if (!empty($data['batches']) && is_array($data['batches'])) {
                foreach ($data['batches'] as $batch) {
                    if (!is_array($batch) || empty($batch['id'])) {
                        continue;
                    }
                    $redirectUrl = trim((string) ($batch['redirectUrl'] ?? ''));
                    $batch['redirectUrl'] = $redirectUrl !== '' ? $redirectUrl : $defaultRedirectUrl;

                    DB::table('batches')->updateOrInsert(
                        ['id' => $batch['id']],
                        $batch
                    );
                }
            }

            $simpleTables = [
                'scan_points' => 'id',
                'audit_logs' => 'id',
                'brands' => 'id',
                'products' => 'id',
                'categories' => 'id',
                'system_settings' => 'key',
            ];

            foreach ($simpleTables as $table => $pk) {
                $rows = $data[$table] ?? [];
                if (!is_array($rows)) {
                    continue;
                }
                foreach ($rows as $row) {
                    if (!is_array($row) || !isset($row[$pk])) {
                        continue;
                    }
                    DB::table($table)->updateOrInsert(
                        [$pk => $row[$pk]],
                        $row
                    );
                }
            }

            if (!empty($data['tags']) && is_array($data['tags'])) {
                $hasWarrantyCols = Schema::hasColumn('tags', 'warrantyStartDate');
                $updateCols = [
                    'batchId',
                    'tagNumber',
                    'pin',
                    'status',
                    'project',
                    'specs',
                    'codeType',
                    'warranty',
                    'prodCode',
                    'note',
                    'allocatedAt',
                ];
                if ($hasWarrantyCols) {
                    array_push(
                        $updateCols,
                        'warrantyStartDate',
                        'warrantyEndDate',
                        'warrantyDurationValue',
                        'warrantyDurationUnit'
                    );
                }

                $normalizedTags = array_map(static function (array $tag) use ($hasWarrantyCols): array {
                    if ($hasWarrantyCols) {
                        $tag['warrantyStartDate'] = $tag['warrantyStartDate'] ?? null;
                        $tag['warrantyEndDate'] = $tag['warrantyEndDate'] ?? null;
                        $tag['warrantyDurationValue'] = $tag['warrantyDurationValue'] ?? null;
                        $tag['warrantyDurationUnit'] = $tag['warrantyDurationUnit'] ?? null;
                    } else {
                        unset(
                            $tag['warrantyStartDate'],
                            $tag['warrantyEndDate'],
                            $tag['warrantyDurationValue'],
                            $tag['warrantyDurationUnit']
                        );
                    }

                    return $tag;
                }, $data['tags']);

                foreach (array_chunk($normalizedTags, 300) as $chunk) {
                    DB::table('tags')->upsert($chunk, ['id'], $updateCols);
                }
            }

            // Ensure provider_support_settings row 1 is synced dynamically with merged app_settings
            if (Schema::hasTable('provider_support_settings')) {
                $appSettingsRow = DB::table('system_settings')->where('key', 'app_settings')->first(['value', 'updatedAt']);
                $decoded = ($appSettingsRow && !empty($appSettingsRow->value))
                    ? json_decode((string) $appSettingsRow->value, true)
                    : [];
                $merged = SecurityPolicyService::mergeSystemSettings(is_array($decoded) ? $decoded : []);
                $support = $merged['providerSupport'];
                $now = $appSettingsRow && !empty($appSettingsRow->updatedAt)
                    ? (string) $appSettingsRow->updatedAt
                    : RbacService::formatIndonesianTimestamp();

                DB::table('system_settings')->updateOrInsert(
                    ['key' => 'app_settings'],
                    ['value' => json_encode($merged, JSON_UNESCAPED_UNICODE), 'updatedAt' => $now]
                );

                SecurityPolicyService::saveProviderSupportSettings($support, 'Seeder', $now);
            }
        });

        SecurityPolicyService::syncScanActivitiesTable();
        StatsCacheService::bump();
    }
}
