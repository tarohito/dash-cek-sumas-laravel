<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('batches')) {
            Schema::table('batches', function (Blueprint $table) {
                $table->index(['brand', 'date', 'id'], 'idx_batches_brand_date_id');
                $table->index('status', 'idx_batches_status');
            });
        }

        if (Schema::hasTable('tags')) {
            Schema::table('tags', function (Blueprint $table) {
                $table->index(['batchId', 'prodCode', 'id'], 'idx_tags_batch_prod_id');
            });
        }

        if (Schema::hasTable('scan_points')) {
            Schema::table('scan_points', function (Blueprint $table) {
                $table->index(['brand', 'status'], 'idx_scan_points_brand_status');
                $table->index('batchId', 'idx_scan_points_batchId');
            });
        }

        if (Schema::hasTable('brands')) {
            Schema::table('brands', function (Blueprint $table) {
                $table->index('name', 'idx_brands_name');
                $table->index('status', 'idx_brands_status');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('brands')) {
            Schema::table('brands', function (Blueprint $table) {
                $table->dropIndex('idx_brands_name');
                $table->dropIndex('idx_brands_status');
            });
        }

        if (Schema::hasTable('scan_points')) {
            Schema::table('scan_points', function (Blueprint $table) {
                $table->dropIndex('idx_scan_points_brand_status');
                $table->dropIndex('idx_scan_points_batchId');
            });
        }

        if (Schema::hasTable('tags')) {
            Schema::table('tags', function (Blueprint $table) {
                $table->dropIndex('idx_tags_batch_prod_id');
            });
        }

        if (Schema::hasTable('batches')) {
            Schema::table('batches', function (Blueprint $table) {
                $table->dropIndex('idx_batches_brand_date_id');
                $table->dropIndex('idx_batches_status');
            });
        }
    }
};
