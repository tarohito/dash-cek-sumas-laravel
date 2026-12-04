<?php

namespace App\Services;

class MediaStorageService
{
    private const ALLOWED_MIME_MAP = [
        'image/webp' => 'webp',
        'image/png' => 'png',
        'image/jpeg' => 'jpg',
        'image/jpg' => 'jpg',
        'image/gif' => 'gif',
    ];

    /**
     * Converts a validated base64 data:image/... URI into a content-addressed static file under
     * public/uploads/media/{folder}/{sha1}.{ext} and returns its browser-cacheable relative URL.
     * Existing URLs (/uploads/media/..., /assets/..., https://...) or null values are returned as-is.
     */
    public static function storeIfDataUri(?string $value, string $folder): ?string
    {
        if ($value === null) {
            return null;
        }

        $trimmed = trim($value);
        if ($trimmed === '') {
            return null;
        }

        if (!preg_match('/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,(.+)$/is', $trimmed, $matches)) {
            return $trimmed;
        }

        $mime = strtolower($matches[1]);
        $ext = self::ALLOWED_MIME_MAP[$mime] ?? null;
        if ($ext === null) {
            return $trimmed;
        }

        $rawBase64 = preg_replace('/\s+/', '', $matches[2]);
        if (!is_string($rawBase64) || $rawBase64 === '') {
            return $trimmed;
        }

        $binary = base64_decode($rawBase64, true);
        if ($binary === false || strlen($binary) === 0 || strlen($binary) > 2 * 1024 * 1024) {
            return $trimmed;
        }

        $safeFolder = preg_replace('/[^a-z0-9_-]/i', '', $folder) ?: 'general';
        $hash = sha1($binary);
        $relativeDir = "uploads/media/{$safeFolder}";
        $absoluteDir = public_path($relativeDir);
        $fileName = "{$hash}.{$ext}";
        $absolutePath = $absoluteDir . DIRECTORY_SEPARATOR . $fileName;

        try {
            if (!is_dir($absoluteDir) && !@mkdir($absoluteDir, 0755, true) && !is_dir($absoluteDir)) {
                return $trimmed;
            }

            if (!is_file($absolutePath)) {
                $tmpPath = $absolutePath . '.tmp.' . bin2hex(random_bytes(4));
                if (@file_put_contents($tmpPath, $binary, LOCK_EX) === false) {
                    @unlink($tmpPath);

                    return $trimmed;
                }
                if (!@rename($tmpPath, $absolutePath)) {
                    @unlink($tmpPath);
                    if (!is_file($absolutePath)) {
                        return $trimmed;
                    }
                }
            }

            return "/{$relativeDir}/{$fileName}";
        } catch (\Throwable) {
            return $trimmed;
        }
    }
}
