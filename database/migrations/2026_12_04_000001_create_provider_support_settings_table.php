<?php

use App\Services\SecurityPolicyService;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('provider_support_settings')) {
            Schema::create('provider_support_settings', function (Blueprint $table) {
                $table->unsignedTinyInteger('id')->primary();
                $table->boolean('whatsappEnabled')->default(false);
                $table->string('whatsappNumber', 32)->default('');
                $table->string('normalizedWhatsappNumber', 20)->default('');
                $table->string('label', 60)->default('Hubungi Bantuan');
                $table->string('defaultMessage', 320)->default('Halo Tim Layanan, saya membutuhkan bantuan terkait dashboard.');
                $table->string('updatedBy', 120)->nullable();
                $table->string('updatedAt', 80)->default('');
            });
        }

        // Backfill row 1 from existing app_settings and scrub any null strings left by ConvertEmptyStringsToNull
        $existingApp = Schema::hasTable('system_settings')
            ? DB::table('system_settings')->where('key', 'app_settings')->first(['value', 'updatedAt'])
            : null;

        $decoded = ($existingApp && !empty($existingApp->value))
            ? json_decode((string) $existingApp->value, true)
            : [];
        $merged = SecurityPolicyService::mergeSystemSettings(is_array($decoded) ? $decoded : []);
        $support = $merged['providerSupport'];
        $rawNum = trim((string) ($support['whatsappNumber'] ?? ''));
        $normNum = SecurityPolicyService::normalizeWhatsappNumber($rawNum);
        $updatedAt = $existingApp && !empty($existingApp->updatedAt)
            ? (string) $existingApp->updatedAt
            : 'Belum pernah diubah';

        if (!DB::table('provider_support_settings')->where('id', 1)->exists()) {
            DB::table('provider_support_settings')->insert([
                'id' => 1,
                'whatsappEnabled' => !empty($support['whatsappEnabled']) && $normNum !== '',
                'whatsappNumber' => $rawNum,
                'normalizedWhatsappNumber' => $normNum,
                'label' => trim((string) ($support['label'] ?? '')) ?: 'Hubungi Bantuan',
                'defaultMessage' => trim((string) ($support['defaultMessage'] ?? '')) ?: 'Halo Tim Layanan, saya membutuhkan bantuan terkait dashboard.',
                'updatedBy' => null,
                'updatedAt' => $updatedAt,
            ]);
        }

        if ($existingApp) {
            DB::table('system_settings')
                ->where('key', 'app_settings')
                ->update(['value' => json_encode($merged)]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('provider_support_settings');
    }
};
