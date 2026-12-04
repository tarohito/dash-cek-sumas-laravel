<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('tags')) {
            return;
        }

        Schema::table('tags', function (Blueprint $table) {
            if (!Schema::hasColumn('tags', 'warrantyStartDate')) {
                $table->string('warrantyStartDate', 10)->nullable()->after('warranty');
            }
            if (!Schema::hasColumn('tags', 'warrantyEndDate')) {
                $table->string('warrantyEndDate', 10)->nullable()->after('warrantyStartDate');
            }
            if (!Schema::hasColumn('tags', 'warrantyDurationValue')) {
                $table->integer('warrantyDurationValue')->nullable()->after('warrantyEndDate');
            }
            if (!Schema::hasColumn('tags', 'warrantyDurationUnit')) {
                $table->string('warrantyDurationUnit', 16)->nullable()->after('warrantyDurationValue');
            }
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('tags')) {
            return;
        }

        Schema::table('tags', function (Blueprint $table) {
            $dropCols = array_values(array_filter([
                Schema::hasColumn('tags', 'warrantyStartDate') ? 'warrantyStartDate' : null,
                Schema::hasColumn('tags', 'warrantyEndDate') ? 'warrantyEndDate' : null,
                Schema::hasColumn('tags', 'warrantyDurationValue') ? 'warrantyDurationValue' : null,
                Schema::hasColumn('tags', 'warrantyDurationUnit') ? 'warrantyDurationUnit' : null,
            ]));
            if (count($dropCols) > 0) {
                $table->dropColumn($dropCols);
            }
        });
    }
};
