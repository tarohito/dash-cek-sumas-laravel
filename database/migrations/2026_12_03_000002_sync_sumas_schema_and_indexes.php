<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('batches') && Schema::hasColumn('batches', 'project')) {
            Schema::table('batches', function (Blueprint $table) {
                $table->text('project')->nullable()->change();
            });
        }

        if (Schema::hasTable('tags')) {
            try {
                Schema::table('tags', function (Blueprint $table) {
                    $table->index(['batchId', 'status', 'project'], 'idx_tags_batch_status_project');
                });
            } catch (\Throwable) {
                // Index already exists on this database
            }
        }

        if (Schema::hasTable('audit_logs')) {
            $logs = DB::table('audit_logs')->select(['id', 'changes'])->get();
            foreach ($logs as $log) {
                $decoded = json_decode((string) ($log->changes ?? '[]'), true);
                if (!is_array($decoded)) {
                    continue;
                }
                $dirty = false;
                $normalized = [];
                foreach ($decoded as $item) {
                    if (!is_array($item)) {
                        $normalized[] = $item;
                        continue;
                    }
                    if (array_key_exists('oldValue', $item) && !array_key_exists('old', $item)) {
                        $item['old'] = $item['oldValue'];
                        unset($item['oldValue']);
                        $dirty = true;
                    }
                    if (array_key_exists('newValue', $item) && !array_key_exists('new', $item)) {
                        $item['new'] = $item['newValue'];
                        unset($item['newValue']);
                        $dirty = true;
                    }
                    $normalized[] = $item;
                }
                if ($dirty) {
                    DB::table('audit_logs')
                        ->where('id', $log->id)
                        ->update(['changes' => json_encode($normalized, JSON_UNESCAPED_UNICODE)]);
                }
            }
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('tags')) {
            try {
                Schema::table('tags', function (Blueprint $table) {
                    $table->dropIndex('idx_tags_batch_status_project');
                });
            } catch (\Throwable) {
            }
        }

        if (Schema::hasTable('batches') && Schema::hasColumn('batches', 'project')) {
            Schema::table('batches', function (Blueprint $table) {
                $table->string('project', 255)->nullable()->change();
            });
        }
    }
};
