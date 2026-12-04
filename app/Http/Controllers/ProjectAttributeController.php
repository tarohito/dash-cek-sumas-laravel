<?php

namespace App\Http\Controllers;

use App\Services\RbacService;
use App\Services\SecurityHardeningService;
use App\Services\WarrantyDateService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ProjectAttributeController extends Controller
{
    private const SETTINGS_KEY = 'project_attribute_options';

    /**
     * @return array{materialSpecs: string[], warranties: array<int, array{label: string, durationValue: int, durationUnit: string}>}
     */
    private static function defaultAttributes(): array
    {
        return [
            'materialSpecs' => [],
            'warranties' => [],
        ];
    }

    /**
     * @param mixed $items
     * @return string[]
     */
    private static function sanitizeOptionList(mixed $items, int $maxLength): array
    {
        if (!is_array($items)) {
            return [];
        }

        $result = [];
        $seen = [];

        foreach ($items as $raw) {
            if (!is_string($raw) && !is_numeric($raw)) {
                continue;
            }
            $clean = SecurityHardeningService::sanitizeStringInput((string) $raw, $maxLength);
            if ($clean === '' || $clean === '-') {
                continue;
            }
            $key = mb_strtolower($clean, 'UTF-8');
            if (isset($seen[$key])) {
                continue;
            }
            $seen[$key] = true;
            $result[] = $clean;
            if (count($result) >= 200) {
                break;
            }
        }

        return $result;
    }

    /**
     * @param mixed $items
     * @return array<int, array{label: string, durationValue: int, durationUnit: string}>
     */
    private static function sanitizeWarrantyList(mixed $items): array
    {
        if (!is_array($items)) {
            return [];
        }

        $result = [];
        $seen = [];

        foreach ($items as $raw) {
            $label = '';
            $durationValue = 0;
            $durationUnit = 'none';

            if (is_string($raw) || is_numeric($raw)) {
                $label = SecurityHardeningService::sanitizeStringInput((string) $raw, 120);
            } elseif (is_array($raw)) {
                $label = SecurityHardeningService::sanitizeStringInput($raw['label'] ?? '', 120);
                $normalizedUnit = WarrantyDateService::normalizeUnit($raw['durationUnit'] ?? null);
                $rawVal = isset($raw['durationValue']) && is_numeric($raw['durationValue'])
                    ? (int) $raw['durationValue']
                    : 0;
                if ($normalizedUnit !== null && $rawVal >= 1) {
                    $durationUnit = $normalizedUnit;
                    $durationValue = min(999, $rawVal);
                }
            }

            if ($label === '' || $label === '-') {
                continue;
            }

            $key = mb_strtolower($label, 'UTF-8');
            if (isset($seen[$key])) {
                continue;
            }
            $seen[$key] = true;

            $result[] = [
                'label' => $label,
                'durationValue' => $durationUnit === 'none' ? 0 : $durationValue,
                'durationUnit' => $durationUnit,
            ];

            if (count($result) >= 200) {
                break;
            }
        }

        return $result;
    }

    /**
     * @return array{materialSpecs: string[], warranties: array<int, array{label: string, durationValue: int, durationUnit: string}>, updatedAt: string}
     */
    private static function loadAttributes(): array
    {
        $defaults = self::defaultAttributes();

        try {
            $row = DB::table('system_settings')->where('key', self::SETTINGS_KEY)->first(['value', 'updatedAt']);
            if ($row && !empty($row->value)) {
                $decoded = json_decode((string) $row->value, true);
                if (is_array($decoded)) {
                    return [
                        'materialSpecs' => array_key_exists('materialSpecs', $decoded)
                            ? self::sanitizeOptionList($decoded['materialSpecs'], 300)
                            : $defaults['materialSpecs'],
                        'warranties' => array_key_exists('warranties', $decoded)
                            ? self::sanitizeWarrantyList($decoded['warranties'])
                            : $defaults['warranties'],
                        'updatedAt' => (string) ($row->updatedAt ?? ''),
                    ];
                }
            }
        } catch (\Throwable) {
        }

        return [
            'materialSpecs' => $defaults['materialSpecs'],
            'warranties' => $defaults['warranties'],
            'updatedAt' => '',
        ];
    }

    public function index(Request $request): JsonResponse
    {
        if (!$this->canAny($request, 'batches.view', 'batches.allocate', 'batches.create', 'settings.view', 'settings.manage')) {
            return $this->deny($request);
        }

        return response()->json(self::loadAttributes());
    }

    public function update(Request $request): JsonResponse
    {
        if (!$this->canAny($request, 'batches.allocate', 'settings.manage')) {
            return $this->deny($request);
        }

        $current = self::loadAttributes();
        $body = $request->all();

        $materialSpecs = array_key_exists('materialSpecs', $body)
            ? self::sanitizeOptionList($body['materialSpecs'], 300)
            : $current['materialSpecs'];

        $warranties = array_key_exists('warranties', $body)
            ? self::sanitizeWarrantyList($body['warranties'])
            : $current['warranties'];

        $updatedAt = RbacService::formatIndonesianTimestamp();
        $payload = [
            'materialSpecs' => $materialSpecs,
            'warranties' => $warranties,
        ];

        DB::table('system_settings')->updateOrInsert(
            ['key' => self::SETTINGS_KEY],
            ['value' => json_encode($payload, JSON_UNESCAPED_UNICODE), 'updatedAt' => $updatedAt]
        );

        return response()->json([
            'success' => true,
            'materialSpecs' => $materialSpecs,
            'warranties' => $warranties,
            'updatedAt' => $updatedAt,
        ]);
    }
}
