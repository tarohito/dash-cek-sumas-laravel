<?php

namespace App\Console\Commands;

use App\Services\MediaStorageService;
use App\Services\StatsCacheService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class MigrateBase64MediaCommand extends Command
{
    protected $signature = 'sumas:migrate-media';

    protected $description = 'Convert legacy base64 data URI images in users, brands, and products into static files under public/uploads/media';

    public function handle(): int
    {
        $targets = [
            ['table' => 'users', 'column' => 'avatar', 'folder' => 'avatars'],
            ['table' => 'brands', 'column' => 'logo', 'folder' => 'brands'],
            ['table' => 'products', 'column' => 'image', 'folder' => 'products'],
        ];

        $totalConverted = 0;

        foreach ($targets as $target) {
            $table = $target['table'];
            $column = $target['column'];
            $folder = $target['folder'];
            $converted = 0;

            $rows = DB::table($table)
                ->select(['id', $column])
                ->whereNotNull($column)
                ->where($column, 'like', 'data:image/%')
                ->get();

            foreach ($rows as $row) {
                $original = (string) ($row->{$column} ?? '');
                $storedUrl = MediaStorageService::storeIfDataUri($original, $folder);
                if ($storedUrl && $storedUrl !== $original) {
                    DB::table($table)->where('id', $row->id)->update([$column => $storedUrl]);
                    $converted++;
                    $totalConverted++;
                }
            }

            $this->info("{$table}.{$column}: {$converted} gambar dikonversi ke file statis.");
        }

        if ($totalConverted > 0) {
            StatsCacheService::bump();
        }

        $this->info("Selesai. Total gambar dipindahkan dari database: {$totalConverted}");

        return self::SUCCESS;
    }
}
