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
        // 1. Remove hardcoded redirectUrl domain default on batches (managed dynamically via QR_DEFAULT_REDIRECT_URL)
        if (Schema::hasTable('batches') && Schema::hasColumn('batches', 'redirectUrl')) {
            Schema::table('batches', function (Blueprint $table) {
                $table->string('redirectUrl', 500)->nullable()->default(null)->change();
            });
        }

        // 2. Allow empty label default on provider_support_settings (supports icon-only floating WhatsApp button)
        if (Schema::hasTable('provider_support_settings') && Schema::hasColumn('provider_support_settings', 'label')) {
            Schema::table('provider_support_settings', function (Blueprint $table) {
                $table->string('label', 60)->default('')->change();
            });
        }

        // 3. Add composite indexes for latest allocation sorting, batch audit history, and brand-scoped notifications
        if (Schema::hasTable('tags')) {
            try {
                Schema::table('tags', function (Blueprint $table) {
                    $table->index(['batchId', 'status', 'allocatedAt'], 'idx_tags_batch_status_alloc');
                });
            } catch (\Throwable) {
                // Index already exists
            }
        }

        if (Schema::hasTable('audit_logs')) {
            try {
                Schema::table('audit_logs', function (Blueprint $table) {
                    $table->index(['batchId', 'id'], 'idx_audit_logs_batch_id');
                });
            } catch (\Throwable) {
                // Index already exists
            }
        }

        if (Schema::hasTable('notifications')) {
            try {
                Schema::table('notifications', function (Blueprint $table) {
                    $table->index(['brandName', 'createdAtTs'], 'idx_notifications_brand_created');
                });
            } catch (\Throwable) {
                // Index already exists
            }
        }

        // 4. Dynamically sync brand businessType from actual B2B products/batches (no hardcoded brand names)
        if (Schema::hasTable('brands')) {
            $b2bBrandIds = Schema::hasTable('products')
                ? DB::table('products')->where('isB2B', 1)->whereNotNull('brandId')->distinct()->pluck('brandId')->all()
                : [];
            $b2bBrandNames = [];
            if (Schema::hasTable('products')) {
                foreach (DB::table('products')->where('isB2B', 1)->whereNotNull('brandName')->distinct()->pluck('brandName')->all() as $name) {
                    $lower = strtolower(trim((string) $name));
                    if ($lower !== '') {
                        $b2bBrandNames[$lower] = true;
                    }
                }
            }
            if (Schema::hasTable('batches')) {
                foreach (DB::table('batches')->where('isB2B', 1)->whereNotNull('brand')->distinct()->pluck('brand')->all() as $name) {
                    $lower = strtolower(trim((string) $name));
                    if ($lower !== '') {
                        $b2bBrandNames[$lower] = true;
                    }
                }
            }

            foreach (DB::table('brands')->select(['id', 'name', 'businessType'])->get() as $brand) {
                $isB2B = in_array($brand->id, $b2bBrandIds, true)
                    || isset($b2bBrandNames[strtolower(trim((string) $brand->name))]);
                if ($isB2B && ($brand->businessType ?? '') !== 'B2B') {
                    DB::table('brands')->where('id', $brand->id)->update(['businessType' => 'B2B']);
                }
            }
        }

        // 5. Sync batches.project and batches.qty from actual tags rows
        if (Schema::hasTable('batches') && Schema::hasTable('tags')) {
            foreach (DB::table('batches')->select(['id', 'qty', 'project'])->get() as $batch) {
                $actualQty = (int) DB::table('tags')->where('batchId', $batch->id)->count();
                $distinctProjects = DB::table('tags')
                    ->where('batchId', $batch->id)
                    ->where('status', 'Telah Digunakan')
                    ->whereNotNull('project')
                    ->where('project', '!=', '')
                    ->distinct()
                    ->orderBy('project')
                    ->pluck('project')
                    ->all();

                $syncedProject = count($distinctProjects) > 0 ? implode(', ', $distinctProjects) : null;
                $updates = [];
                if ($actualQty > 0 && (int) $batch->qty !== $actualQty) {
                    $updates['qty'] = $actualQty;
                }
                if (($batch->project ?? null) !== $syncedProject) {
                    $updates['project'] = $syncedProject;
                }
                if (count($updates) > 0) {
                    DB::table('batches')->where('id', $batch->id)->update($updates);
                }
            }
        }

        // 6. Ensure system_settings(app_settings) matches latest merged structure
        if (Schema::hasTable('system_settings')) {
            $existingApp = DB::table('system_settings')->where('key', 'app_settings')->first(['value', 'updatedAt']);
            if ($existingApp && !empty($existingApp->value)) {
                $decoded = json_decode((string) $existingApp->value, true);
                if (is_array($decoded)) {
                    $merged = SecurityPolicyService::mergeSystemSettings($decoded);
                    DB::table('system_settings')
                        ->where('key', 'app_settings')
                        ->update(['value' => json_encode($merged, JSON_UNESCAPED_UNICODE)]);
                }
            }
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('notifications')) {
            try {
                Schema::table('notifications', function (Blueprint $table) {
                    $table->dropIndex('idx_notifications_brand_created');
                });
            } catch (\Throwable) {
            }
        }

        if (Schema::hasTable('audit_logs')) {
            try {
                Schema::table('audit_logs', function (Blueprint $table) {
                    $table->dropIndex('idx_audit_logs_batch_id');
                });
            } catch (\Throwable) {
            }
        }

        if (Schema::hasTable('tags')) {
            try {
                Schema::table('tags', function (Blueprint $table) {
                    $table->dropIndex('idx_tags_batch_status_alloc');
                });
            } catch (\Throwable) {
            }
        }
    }
};
