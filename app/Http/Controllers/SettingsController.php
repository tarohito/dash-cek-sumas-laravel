<?php

namespace App\Http\Controllers;

use App\Http\Requests\RestoreBackupRequest;
use App\Http\Requests\TestAlertRequest;
use App\Services\DatabaseBackupService;
use App\Services\NotificationService;
use App\Services\RbacService;
use App\Services\SecurityHardeningService;
use App\Services\SecurityPolicyService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class SettingsController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        if (!$this->canAny($request, 'settings.view', 'settings.manage')) {
            return $this->deny($request);
        }

        $row = DB::table('system_settings')->where('key', 'app_settings')->first(['value', 'updatedAt']);
        $decoded = ($row && !empty($row->value)) ? json_decode((string) $row->value, true) : [];
        $merged = SecurityPolicyService::mergeSystemSettings(is_array($decoded) ? $decoded : []);
        $support = SecurityPolicyService::loadProviderSupportSettings($merged['providerSupport']);
        $merged['providerSupport'] = [
            'whatsappEnabled' => $support['whatsappEnabled'],
            'whatsappNumber' => $support['whatsappNumber'],
            'label' => $support['label'],
            'defaultMessage' => $support['defaultMessage'],
        ];

        $updatedAt = ($row && !empty($row->updatedAt))
            ? (string) $row->updatedAt
            : ($support['updatedAt'] !== '' ? $support['updatedAt'] : 'Belum pernah diubah');

        return response()->json([...$merged, 'updatedAt' => $updatedAt]);
    }

    public function supportContact(Request $request): JsonResponse
    {
        $support = SecurityPolicyService::loadProviderSupportSettings();
        $enabled = (bool) ($support['whatsappEnabled'] ?? false);
        $rawNumber = (string) ($support['whatsappNumber'] ?? '');
        $normalized = (string) ($support['normalizedWhatsappNumber'] ?? '');
        $label = (string) ($support['label'] ?? 'Hubungi Bantuan');
        $defaultMessage = (string) ($support['defaultMessage'] ?? 'Halo Tim Layanan, saya membutuhkan bantuan terkait dashboard.');

        return response()->json([
            'enabled' => $enabled && $normalized !== '',
            'whatsappNumber' => $normalized,
            'displayNumber' => $rawNumber,
            'label' => $label,
            'defaultMessage' => $defaultMessage !== '' ? $defaultMessage : 'Halo Tim Layanan, saya membutuhkan bantuan terkait dashboard.',
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        if (!$this->can($request, 'settings.manage')) {
            return $this->deny($request);
        }

        // Load existing settings first so partial payloads never wipe other sections
        $existingRow = DB::table('system_settings')->where('key', 'app_settings')->first(['value']);
        $existingDecoded = ($existingRow && !empty($existingRow->value))
            ? json_decode((string) $existingRow->value, true)
            : [];
        $previous = SecurityPolicyService::mergeSystemSettings(is_array($existingDecoded) ? $existingDecoded : []);
        $prevSupport = SecurityPolicyService::loadProviderSupportSettings($previous['providerSupport']);
        $previous['providerSupport'] = [
            'whatsappEnabled' => $prevSupport['whatsappEnabled'],
            'whatsappNumber' => $prevSupport['whatsappNumber'],
            'label' => $prevSupport['label'],
            'defaultMessage' => $prevSupport['defaultMessage'],
        ];

        $incoming = $request->all();
        $combined = [];
        foreach (['anomalyThreshold', 'locationPolicy', 'notifications', 'backupInfo', 'providerSupport'] as $section) {
            $combined[$section] = array_merge(
                $previous[$section],
                is_array($incoming[$section] ?? null) ? $incoming[$section] : []
            );
        }

        $merged = SecurityPolicyService::mergeSystemSettings($combined);

        if (!empty($merged['notifications']['whatsappEnabled'])) {
            $gwUrl = trim((string) ($merged['notifications']['whatsappGatewayUrl'] ?? ''));
            if ($gwUrl !== '') {
                $urlCheck = SecurityHardeningService::validatePublicWebhookUrl($gwUrl);
                if (!$urlCheck['valid']) {
                    return response()->json([
                        'success' => false,
                        'error' => 'URL WhatsApp Gateway tidak valid atau mengarah ke jaringan lokal.',
                    ], 400);
                }
            }
        }

        $supportEnabled = filter_var($merged['providerSupport']['whatsappEnabled'] ?? false, FILTER_VALIDATE_BOOLEAN);
        $supportRawNumber = SecurityHardeningService::sanitizeStringInput((string) ($merged['providerSupport']['whatsappNumber'] ?? ''), 40);
        $waCheck = SecurityPolicyService::validateIndonesianWhatsappNumber($supportRawNumber);

        if ($supportEnabled && !$waCheck['valid']) {
            return response()->json([
                'success' => false,
                'field' => 'providerSupport.whatsappNumber',
                'error' => $supportRawNumber === ''
                    ? 'Nomor WhatsApp penyedia layanan wajib diisi saat fitur Bantuan WhatsApp diaktifkan (contoh: +628952175677 atau 08952175677).'
                    : ($waCheck['error'] ?? 'Format nomor WhatsApp Indonesia tidak valid.'),
            ], 422);
        }

        if (!$supportEnabled && $supportRawNumber !== '' && !$waCheck['valid']) {
            return response()->json([
                'success' => false,
                'field' => 'providerSupport.whatsappNumber',
                'error' => $waCheck['error'] ?? 'Format nomor WhatsApp Indonesia tidak valid.',
            ], 422);
        }

        $supportNormalized = $waCheck['valid'] ? $waCheck['normalized'] : '';
        $supportFormatted = $waCheck['valid'] ? $waCheck['formatted'] : '';

        $merged['providerSupport'] = [
            'whatsappEnabled' => $supportEnabled,
            'whatsappNumber' => $supportFormatted,
            'label' => SecurityHardeningService::sanitizeStringInput((string) ($merged['providerSupport']['label'] ?? ''), 40),
            'defaultMessage' => SecurityHardeningService::sanitizeStringInput((string) ($merged['providerSupport']['defaultMessage'] ?? ''), 300) ?: 'Halo Tim Layanan, saya membutuhkan bantuan terkait dashboard.',
        ];

        $updatedAt = RbacService::formatIndonesianTimestamp();
        $authUser = $this->authUser($request);

        try {
            DB::transaction(function () use ($merged, $updatedAt, $authUser): void {
                DB::table('system_settings')->updateOrInsert(
                    ['key' => 'app_settings'],
                    ['value' => json_encode($merged, JSON_UNESCAPED_UNICODE), 'updatedAt' => $updatedAt]
                );
                SecurityPolicyService::saveProviderSupportSettings(
                    $merged['providerSupport'],
                    (string) ($authUser['name'] ?? 'Super Admin'),
                    $updatedAt
                );
            });
            Cache::forget(SecurityPolicyService::SETTINGS_CACHE_KEY);
        } catch (\Throwable $e) {
            report($e);
            return response()->json([
                'success' => false,
                'error' => 'Gagal menyimpan pengaturan ke database. Silakan coba lagi atau periksa koneksi database.',
            ], 500);
        }

        $auditChanges = [];
        $oldAnom = "{$previous['anomalyThreshold']['warningMaxScans']}x Waspada, >={$previous['anomalyThreshold']['suspiciousMinScans']}x Palsu";
        $newAnom = "{$merged['anomalyThreshold']['warningMaxScans']}x Waspada, >={$merged['anomalyThreshold']['suspiciousMinScans']}x Palsu";
        if ($oldAnom !== $newAnom) {
            $auditChanges[] = ['field' => 'Ambang Batas Anomali', 'old' => $oldAnom, 'new' => $newAnom];
        }
        if ($previous['locationPolicy']['mode'] !== $merged['locationPolicy']['mode']) {
            $auditChanges[] = [
                'field' => 'Mode Telemetri GPS',
                'old' => (string) $previous['locationPolicy']['mode'],
                'new' => (string) $merged['locationPolicy']['mode'],
            ];
        }
        $oldSupportLabel = !empty($previous['providerSupport']['whatsappEnabled'])
            ? ('Aktif (' . ($previous['providerSupport']['whatsappNumber'] ?: '-') . ')')
            : 'Nonaktif';
        $newSupportLabel = $supportEnabled ? "Aktif (+{$supportNormalized})" : 'Nonaktif';
        if (
            $oldSupportLabel !== $newSupportLabel ||
            $previous['providerSupport']['whatsappNumber'] !== $merged['providerSupport']['whatsappNumber'] ||
            $previous['providerSupport']['label'] !== $merged['providerSupport']['label']
        ) {
            $auditChanges[] = [
                'field' => 'Bantuan WhatsApp Klien',
                'old' => $oldSupportLabel,
                'new' => $newSupportLabel,
            ];
        }
        if (empty($auditChanges)) {
            $auditChanges[] = [
                'field' => 'Pengaturan Sistem',
                'old' => 'Konfigurasi Sebelumnya',
                'new' => 'Diperbarui',
            ];
        }

        try {
            DB::table('audit_logs')->insert([
                'id' => RbacService::nextAuditLogId(),
                'batchId' => 'SYSTEM-CONFIG',
                'timestamp' => $updatedAt,
                'user' => $authUser['name'],
                'reason' => 'Pembaruan Kebijakan Keamanan & Pengaturan Sistem',
                'changes' => json_encode($auditChanges, JSON_UNESCAPED_UNICODE),
            ]);
        } catch (\Throwable) {
        }

        return response()->json(['success' => true, 'settings' => [...$merged, 'updatedAt' => $updatedAt]]);
    }

    public function testAlert(TestAlertRequest $request): JsonResponse
    {
        $channel = (string) $request->validated('channel');

        $now = RbacService::formatIndonesianTimestamp();
        if ($channel === 'telegram' || $channel === 'whatsapp') {
            $label = $channel === 'telegram' ? 'Telegram Bot' : 'WhatsApp Gateway';
            return response()->json([
                'success' => true,
                'skipped' => true,
                'message' => "Integrasi API {$label} dilewati sementara sehingga tidak mengirim permintaan ke server eksternal.",
                'timestamp' => $now,
            ]);
        }

        $active = SecurityPolicyService::loadActiveSettings();
        $configOverride = is_array($request->input('config')) ? $request->input('config') : [];
        $effectiveNotif = array_merge($active['notifications'], $configOverride);
        if ($request->filled('target')) {
            $effectiveNotif['emailRecipients'] = (string) $request->input('target');
        }

        $safeNow = SecurityHardeningService::escapeHtml($now);
        $result = NotificationService::sendAlertChannel(
            'email',
            $effectiveNotif,
            '[UJI COBA] Peringatan Keamanan Sistem Telemetri',
            "Uji coba pengiriman peringatan keamanan berhasil terhubung.\nChannel: Email Security\nWaktu: {$now}",
            "<b>[UJI COBA] Peringatan Keamanan</b>\nChannel: Email Security\nWaktu: {$safeNow}"
        );

        if (!$result['success']) {
            return response()->json(['success' => false, 'error' => $result['detail'], 'timestamp' => $now], 400);
        }

        return response()->json(['success' => true, 'message' => $result['detail'], 'timestamp' => $now]);
    }

    public function backup(Request $request): Response|JsonResponse
    {
        if (!$this->can($request, 'settings.manage')) {
            return $this->deny($request);
        }

        $format = strtolower((string) $request->query('format', 'json'));
        if ($format === 'sqlite' || $format === 'db') {
            return response()->json([
                'error' => 'Pada server Laravel/MySQL (Niagahoster), gunakan format .sql atau .json untuk mencadangkan database.',
            ], 400);
        }

        $backup = DatabaseBackupService::createBackup($format);

        return response($backup['content'], 200, [
            'Content-Type' => $backup['contentType'],
            'Content-Disposition' => "attachment; filename=\"{$backup['filename']}\"",
            'X-Backup-Date' => rawurlencode($backup['backupDate']),
        ]);
    }

    public function restore(RestoreBackupRequest $request): JsonResponse
    {
        $stats = DatabaseBackupService::restoreBackup((array) $request->validated('data'));

        return response()->json([
            'success' => true,
            'restored' => $stats,
            'message' => "Pemulihan lengkap berhasil! {$stats['batches']} batch, {$stats['tags']} tag, {$stats['brands']} brand, {$stats['products']} SKU, dan {$stats['categories']} kategori telah dipulihkan.",
        ]);
    }
}
