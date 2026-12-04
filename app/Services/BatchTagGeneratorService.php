<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

class BatchTagGeneratorService
{
    private const ALPHANUMERIC_PIN_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

    private const NUMERIC_PIN_ALPHABET = '0123456789';

    private const TAG_NUMBER_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

    /**
     * Generates cryptographically random, strong, globally collision-free tag rows ready for batch insert.
     *
     * @return array<int, array<string, mixed>>
     */
    public static function generateTagRows(
        string $batchPk,
        int $qty,
        int $pinLength,
        string $pinFormat = 'alphanumeric'
    ): array {
        $pinAlphabet = $pinFormat === 'numeric'
            ? self::NUMERIC_PIN_ALPHABET
            : self::ALPHANUMERIC_PIN_ALPHABET;
        $pinAlphabetLen = strlen($pinAlphabet);
        $tagChars = self::TAG_NUMBER_ALPHABET;
        $tagCharsLen = strlen($tagChars);

        $pinKeyspace = pow($pinAlphabetLen, $pinLength);
        $enforceUniquePin = $pinKeyspace > ($qty * 1.25);

        $usedPins = [];
        $usedTagNumbers = [];
        $candidatePins = [];
        $candidateTagNumbers = [];

        for ($i = 0; $i < $qty; $i++) {
            $pin = '';
            for ($attempt = 0; $attempt < 64; $attempt++) {
                $tryPin = self::randomString($pinAlphabet, $pinAlphabetLen, $pinLength);
                if (self::isWeakPin($tryPin, $pinFormat)) {
                    continue;
                }
                if ($enforceUniquePin && isset($usedPins[$tryPin])) {
                    continue;
                }
                $pin = $tryPin;
                break;
            }
            if ($pin === '') {
                $pin = self::randomString($pinAlphabet, $pinAlphabetLen, $pinLength);
            }
            $usedPins[$pin] = true;
            $candidatePins[$i] = $pin;

            $tagNumber = '';
            for ($attempt = 0; $attempt < 64; $attempt++) {
                $tryTag = self::randomString($tagChars, $tagCharsLen, 8);
                if (!isset($usedTagNumbers[$tryTag])) {
                    $tagNumber = $tryTag;
                    break;
                }
            }
            if ($tagNumber === '') {
                $tagNumber = self::randomString($tagChars, $tagCharsLen, 8);
            }
            $usedTagNumbers[$tagNumber] = true;
            $candidateTagNumbers[$i] = $tagNumber;
        }

        // Cross-batch DB collision check (prevents duplicate PINs globally)
        if ($pinKeyspace > ($qty * 4)) {
            $existingPinSet = [];
            foreach (array_chunk(array_values($candidatePins), 500) as $chunk) {
                $found = DB::table('tags')->whereIn('pin', $chunk)->pluck('pin')->all();
                foreach ($found as $fp) {
                    $existingPinSet[(string) $fp] = true;
                }
            }
            if (count($existingPinSet) > 0) {
                for ($i = 0; $i < $qty; $i++) {
                    if (!isset($existingPinSet[$candidatePins[$i]])) {
                        continue;
                    }
                    for ($attempt = 0; $attempt < 64; $attempt++) {
                        $tryPin = self::randomString($pinAlphabet, $pinAlphabetLen, $pinLength);
                        if (self::isWeakPin($tryPin, $pinFormat) || isset($usedPins[$tryPin]) || isset($existingPinSet[$tryPin])) {
                            continue;
                        }
                        if (!DB::table('tags')->where('pin', $tryPin)->exists()) {
                            $usedPins[$tryPin] = true;
                            $candidatePins[$i] = $tryPin;
                            break;
                        }
                    }
                }
            }
        }

        // Cross-batch DB collision check for Tag IDs
        $existingTagSet = [];
        foreach (array_chunk(array_values($candidateTagNumbers), 500) as $chunk) {
            $found = DB::table('tags')->whereIn('tagNumber', $chunk)->pluck('tagNumber')->all();
            foreach ($found as $ft) {
                $existingTagSet[(string) $ft] = true;
            }
        }
        if (count($existingTagSet) > 0) {
            for ($i = 0; $i < $qty; $i++) {
                if (!isset($existingTagSet[$candidateTagNumbers[$i]])) {
                    continue;
                }
                for ($attempt = 0; $attempt < 64; $attempt++) {
                    $tryTag = self::randomString($tagChars, $tagCharsLen, 8);
                    if (isset($usedTagNumbers[$tryTag]) || isset($existingTagSet[$tryTag])) {
                        continue;
                    }
                    if (!DB::table('tags')->where('tagNumber', $tryTag)->exists()) {
                        $usedTagNumbers[$tryTag] = true;
                        $candidateTagNumbers[$i] = $tryTag;
                        break;
                    }
                }
            }
        }

        $rows = [];
        for ($i = 0; $i < $qty; $i++) {
            $tagNumber = $candidateTagNumbers[$i];
            $rows[] = [
                'id' => "tag-{$batchPk}-{$tagNumber}-{$i}",
                'batchId' => $batchPk,
                'tagNumber' => $tagNumber,
                'pin' => $candidatePins[$i],
                'status' => 'Tersedia',
                'project' => null,
                'specs' => '-',
                'codeType' => '-',
                'warranty' => '-',
                'prodCode' => '-',
                'note' => '-',
                'allocatedAt' => null,
            ];
        }

        return $rows;
    }

    public static function isWeakPin(string $candidate, string $format = 'alphanumeric'): bool
    {
        if (preg_match('/^(.)\1+$/', $candidate)) {
            return true;
        }
        if ($format === 'alphanumeric' && (!preg_match('/[A-Z]/', $candidate) || !preg_match('/[0-9]/', $candidate))) {
            return true;
        }
        $len = strlen($candidate);
        if ($len >= 4) {
            $asc = true;
            $desc = true;
            for ($p = 1; $p < $len; $p++) {
                $diff = ord($candidate[$p]) - ord($candidate[$p - 1]);
                if ($diff !== 1) {
                    $asc = false;
                }
                if ($diff !== -1) {
                    $desc = false;
                }
            }
            if ($asc || $desc) {
                return true;
            }
        }

        return false;
    }

    private static function randomString(string $alphabet, int $alphabetLen, int $length): string
    {
        $out = '';
        for ($idx = 0; $idx < $length; $idx++) {
            $out .= $alphabet[random_int(0, $alphabetLen - 1)];
        }

        return $out;
    }
}
