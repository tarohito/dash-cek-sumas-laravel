<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;

class StatsCacheService
{
    private const VERSION_KEY = 'sumas_read_cache_version';

    public static function version(): int
    {
        try {
            return (int) Cache::get(self::VERSION_KEY, 1);
        } catch (\Throwable) {
            return 1;
        }
    }

    public static function bump(): void
    {
        try {
            $next = self::version() + 1;
            Cache::forever(self::VERSION_KEY, $next);
        } catch (\Throwable) {
        }
    }

    /**
     * Scoped read-through cache that automatically invalidates whenever any write bumps the version.
     *
     * @template T
     *
     * @param  callable(): T  $resolver
     * @return T
     */
    public static function remember(string $namespace, array $scope, callable $resolver, int $ttlSeconds = 15)
    {
        $scopeKey = sha1(json_encode([
            'isGlobal' => !empty($scope['isGlobal']),
            'brandIds' => array_values($scope['brandIds'] ?? []),
            'brandNames' => array_values($scope['brandNames'] ?? []),
        ]));
        $cacheKey = "sumas:{$namespace}:v" . self::version() . ":{$scopeKey}";

        try {
            return Cache::remember($cacheKey, $ttlSeconds, $resolver);
        } catch (\Throwable) {
            return $resolver();
        }
    }
}
