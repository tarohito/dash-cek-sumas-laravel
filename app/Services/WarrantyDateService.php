<?php

namespace App\Services;

use DateTimeImmutable;
use DateTimeZone;

class WarrantyDateService
{
    public const VALID_UNITS = ['days', 'months', 'years'];

    public static function isValidIsoDate(?string $date): bool
    {
        if (!is_string($date)) {
            return false;
        }
        $trimmed = trim($date);
        if (!preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $trimmed, $m)) {
            return false;
        }
        $y = (int) $m[1];
        $mo = (int) $m[2];
        $d = (int) $m[3];
        if ($y < 1970 || $y > 2199) {
            return false;
        }
        return checkdate($mo, $d, $y);
    }

    public static function todayWibIso(): string
    {
        return (new DateTimeImmutable('now', new DateTimeZone('Asia/Jakarta')))->format('Y-m-d');
    }

    public static function normalizeUnit(mixed $unit): ?string
    {
        if (!is_string($unit)) {
            return null;
        }
        $u = strtolower(trim($unit));
        return match ($u) {
            'day', 'days', 'hari' => 'days',
            'month', 'months', 'bulan' => 'months',
            'year', 'years', 'tahun' => 'years',
            default => null,
        };
    }

    public static function daysInMonth(int $year, int $month): int
    {
        return (int) (new DateTimeImmutable(sprintf('%04d-%02d-01', $year, $month), new DateTimeZone('UTC')))->format('t');
    }

    /**
     * Pure proleptic Gregorian calendar calculation (no local timezone drift, clamped month-end).
     *
     * Rules:
     * - days:   exact +N calendar days
     * - months: +(N months) with day clamped to target month's last day (e.g. 2026-01-31 + 1m = 2026-02-28)
     * - years:  +(N*12 months) with day clamped (e.g. 2028-02-29 + 1y = 2029-02-28)
     */
    public static function calculateEndDate(string $startIso, int $durationValue, string $durationUnit): ?string
    {
        if (!self::isValidIsoDate($startIso) || $durationValue < 1 || $durationValue > 999) {
            return null;
        }

        $unit = self::normalizeUnit($durationUnit);
        if ($unit === null) {
            return null;
        }

        [$year, $month, $day] = array_map('intval', explode('-', trim($startIso)));

        if ($unit === 'days') {
            $dt = new DateTimeImmutable(sprintf('%04d-%02d-%02d', $year, $month, $day), new DateTimeZone('UTC'));
            return $dt->modify("+{$durationValue} days")->format('Y-m-d');
        }

        $monthsToAdd = $unit === 'years' ? $durationValue * 12 : $durationValue;
        $zeroBasedMonth = ($year * 12 + ($month - 1)) + $monthsToAdd;
        $targetYear = intdiv($zeroBasedMonth, 12);
        $targetMonth = ($zeroBasedMonth % 12) + 1;

        if ($targetYear > 2199) {
            return null;
        }

        $maxDay = self::daysInMonth($targetYear, $targetMonth);
        $targetDay = min($day, $maxDay);

        return sprintf('%04d-%02d-%02d', $targetYear, $targetMonth, $targetDay);
    }

    /**
     * Resolve and validate warranty schedule payload from request input.
     *
     * @param array<string, mixed> $input
     * @return array{
     *   valid: bool,
     *   error?: string,
     *   warranty: string,
     *   warrantyStartDate: ?string,
     *   warrantyEndDate: ?string,
     *   warrantyDurationValue: ?int,
     *   warrantyDurationUnit: ?string
     * }
     */
    public static function resolveFromRequest(array $input): array
    {
        $warrantyLabel = SecurityHardeningService::sanitizeStringInput($input['warranty'] ?? '', 120);
        if ($warrantyLabel === '') {
            $warrantyLabel = '-';
        }

        $rawStart = is_string($input['warrantyStartDate'] ?? null) ? trim($input['warrantyStartDate']) : '';
        $rawDurationVal = $input['warrantyDurationValue'] ?? null;
        $rawDurationUnit = $input['warrantyDurationUnit'] ?? null;

        // Clear warranty schedule when warranty label is empty / '-'
        if ($warrantyLabel === '-') {
            if ($rawStart !== '') {
                return [
                    'valid' => false,
                    'error' => 'Pilih Masa Garansi terlebih dahulu sebelum menentukan tanggal mulai garansi.',
                    'warranty' => '-',
                    'warrantyStartDate' => null,
                    'warrantyEndDate' => null,
                    'warrantyDurationValue' => null,
                    'warrantyDurationUnit' => null,
                ];
            }

            return [
                'valid' => true,
                'warranty' => '-',
                'warrantyStartDate' => null,
                'warrantyEndDate' => null,
                'warrantyDurationValue' => null,
                'warrantyDurationUnit' => null,
            ];
        }

        $unit = self::normalizeUnit($rawDurationUnit);
        $durationVal = ($rawDurationVal !== null && $rawDurationVal !== '' && is_numeric($rawDurationVal))
            ? (int) $rawDurationVal
            : null;

        // Non-timed warranty (e.g. "Garansi Seumur Hidup" or legacy label without start date)
        if ($rawStart === '' && ($unit === null || $durationVal === null)) {
            return [
                'valid' => true,
                'warranty' => $warrantyLabel,
                'warrantyStartDate' => null,
                'warrantyEndDate' => null,
                'warrantyDurationValue' => null,
                'warrantyDurationUnit' => null,
            ];
        }

        // Timed warranty without start date: keep duration metadata only if explicitly supplied, without guessing a start date
        if ($rawStart === '') {
            if ($durationVal !== null && ($durationVal < 1 || $durationVal > 999)) {
                return [
                    'valid' => false,
                    'error' => 'Durasi masa garansi harus antara 1 hingga 999.',
                    'warranty' => $warrantyLabel,
                    'warrantyStartDate' => null,
                    'warrantyEndDate' => null,
                    'warrantyDurationValue' => null,
                    'warrantyDurationUnit' => null,
                ];
            }

            return [
                'valid' => true,
                'warranty' => $warrantyLabel,
                'warrantyStartDate' => null,
                'warrantyEndDate' => null,
                'warrantyDurationValue' => ($unit !== null && $durationVal !== null) ? $durationVal : null,
                'warrantyDurationUnit' => ($unit !== null && $durationVal !== null) ? $unit : null,
            ];
        }

        // Start date is provided -> require valid ISO date AND explicit durationValue + durationUnit
        if (!self::isValidIsoDate($rawStart)) {
            return [
                'valid' => false,
                'error' => 'Format Tanggal Mulai Garansi tidak valid (wajib YYYY-MM-DD).',
                'warranty' => $warrantyLabel,
                'warrantyStartDate' => null,
                'warrantyEndDate' => null,
                'warrantyDurationValue' => null,
                'warrantyDurationUnit' => null,
            ];
        }

        if ($unit === null || $durationVal === null || $durationVal < 1 || $durationVal > 999) {
            return [
                'valid' => false,
                'error' => 'Masa Garansi harus memiliki angka (1-999) dan satuan (Hari/Bulan/Tahun) yang jelas agar tanggal berakhir dapat dihitung.',
                'warranty' => $warrantyLabel,
                'warrantyStartDate' => null,
                'warrantyEndDate' => null,
                'warrantyDurationValue' => null,
                'warrantyDurationUnit' => null,
            ];
        }

        $endIso = self::calculateEndDate($rawStart, $durationVal, $unit);
        if ($endIso === null) {
            return [
                'valid' => false,
                'error' => 'Tanggal berakhir garansi di luar rentang kalender yang didukung (1970-2199).',
                'warranty' => $warrantyLabel,
                'warrantyStartDate' => null,
                'warrantyEndDate' => null,
                'warrantyDurationValue' => null,
                'warrantyDurationUnit' => null,
            ];
        }

        return [
            'valid' => true,
            'warranty' => $warrantyLabel,
            'warrantyStartDate' => $rawStart,
            'warrantyEndDate' => $endIso,
            'warrantyDurationValue' => $durationVal,
            'warrantyDurationUnit' => $unit,
        ];
    }
}
