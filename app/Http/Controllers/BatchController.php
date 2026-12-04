<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreBatchRequest;
use App\Services\BatchTagGeneratorService;
use App\Services\NotificationService;
use App\Services\RbacService;
use App\Services\SecurityHardeningService;
use App\Services\TrashService;
use App\Services\WarrantyDateService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class BatchController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        if (!$this->canAny($request, 'batches.view', 'dashboard.view')) {
            return $this->deny($request);
        }

        $scope = $this->brandScope($request);
        $isGlobal = !empty($scope['isGlobal']);

        $activeBrandNameSet = [];
        $allowedBrandNamesExact = [];
        foreach (DB::table('brands')->select(['id', 'name'])->get() as $br) {
            $exact = trim((string) ($br->name ?? ''));
            $lower = strtolower($exact);
            if ($lower !== '') {
                $activeBrandNameSet[$lower] = true;
                if ($isGlobal || RbacService::canScopeAccessBrand($scope, $exact, $br->id ?? null)) {
                    $allowedBrandNamesExact[] = $exact;
                }
            }
        }

        if (empty($allowedBrandNamesExact)) {
            return response()->json([]);
        }

        $batchQuery = DB::table('batches')->orderByDesc('date')->orderByDesc('id');
        if (!$isGlobal) {
            $batchQuery->whereIn('brand', $allowedBrandNamesExact);
        }
        $rows = $batchQuery->get();

        $visibleRows = [];
        $visibleBatchIds = [];
        foreach ($rows as $rowObj) {
            $row = (array) $rowObj;
            $rowBrandLower = strtolower(trim((string) ($row['brand'] ?? '')));
            if ($rowBrandLower === '' || !isset($activeBrandNameSet[$rowBrandLower])) {
                continue;
            }
            if (!$isGlobal && !RbacService::canScopeAccessBrand($scope, $row['brand'] ?? null)) {
                continue;
            }
            $visibleRows[] = $row;
            $visibleBatchIds[] = (string) $row['id'];
        }

        $tagCounts = count($visibleBatchIds) > 0
            ? DB::table('tags')
                ->whereIn('batchId', $visibleBatchIds)
                ->select('batchId')
                ->selectRaw("COUNT(*) as total_count, SUM(CASE WHEN status = 'Tersedia' THEN 1 ELSE 0 END) as available_count, SUM(CASE WHEN status = 'Telah Digunakan' THEN 1 ELSE 0 END) as used_count, MIN(tagNumber) as sample_tag_number, MAX(pin) as sample_pin")
                ->groupBy('batchId')
                ->get()
                ->keyBy('batchId')
            : collect();

        $result = [];
        foreach ($visibleRows as $row) {
            $tc = $tagCounts->get($row['id']);
            $samplePin = $tc ? (string) ($tc->sample_pin ?? '') : '';
            $row['qty'] = (int) ($row['qty'] ?? 0);
            $row['pinLength'] = (int) ($row['pinLength'] ?? 8);
            $row['pinFormat'] = $samplePin !== ''
                ? (preg_match('/[A-Za-z]/', $samplePin) ? 'alphanumeric' : 'numeric')
                : 'alphanumeric';
            $row['sampleTag'] = ($tc && !empty($tc->sample_tag_number))
                ? ['tagNumber' => (string) $tc->sample_tag_number, 'pin' => $samplePin]
                : null;
            $row['actualTagCount'] = $tc ? (int) $tc->total_count : 0;
            $row['availableCount'] = $tc ? (int) $tc->available_count : 0;
            $row['usedCount'] = $tc ? (int) $tc->used_count : 0;
            $row['isB2B'] = (bool) ($row['isB2B'] ?? false);
            $row['redirectUrl'] = $row['redirectUrl'] ?: SecurityHardeningService::defaultQrRedirectUrl();
            $row['qrType'] = $row['qrType'] ?: 'dynamic';
            $row['requirePin'] = $row['requirePin'] === null ? true : (bool) $row['requirePin'];
            $row['enableGps'] = $row['enableGps'] === null ? true : (bool) $row['enableGps'];
            $row['tags'] = null;
            $result[] = $row;
        }

        return response()->json($result);
    }

    public function store(StoreBatchRequest $request): JsonResponse
    {
        $b = $request->all();
        $batchBrand = SecurityHardeningService::sanitizeStringInput($b['brand'] ?? '', 120);
        $batchSku = SecurityHardeningService::sanitizeStringInput($b['sku'] ?? '', 200);
        $batchCode = SecurityHardeningService::sanitizeStringInput($b['batchId'] ?? '', 120);
        $batchPk = SecurityHardeningService::sanitizeStringInput($b['id'] ?? '', 120)
            ?: ('batch-' . (int) round(microtime(true) * 1000) . '-' . bin2hex(random_bytes(3)));

        if ($batchBrand === '' || $batchSku === '' || $batchCode === '') {
            return response()->json(['error' => 'ID Batch, Brand, dan SKU wajib diisi.'], 400);
        }

        $scope = $this->brandScope($request);
        if ($denied = RbacService::assertBrandAccess($scope, $batchBrand)) {
            return $denied;
        }
        $brandActive = DB::table('brands')->whereRaw('LOWER(name) = LOWER(?)', [$batchBrand])->exists();
        if (!$brandActive) {
            return response()->json(['error' => "Brand \"{$batchBrand}\" sudah dihapus atau berada di Tempat Sampah."], 422);
        }

        $rawQty = (int) ($b['qty'] ?? 0);
        if ($rawQty < 1 || $rawQty > 25000) {
            return response()->json(['error' => 'Jumlah tag per batch harus antara 1 hingga 25.000 tag.'], 400);
        }

        $pinLength = min(12, max(4, (int) ($b['pinLength'] ?? 8) ?: 8));
        $pinFormat = 'alphanumeric';
        $isB2B = !empty($b['isB2B']) ? 1 : 0;

        $defaultRedirectUrl = SecurityHardeningService::defaultQrRedirectUrl();
        $urlCheck = SecurityHardeningService::validateHttpUrl($b['redirectUrl'] ?? '', true, $defaultRedirectUrl);
        if (!$urlCheck['valid']) {
            return response()->json(['error' => $urlCheck['error'] ?? 'URL pengalihan QR tidak valid.'], 400);
        }

        $redirectUrl = $urlCheck['url'] ?: $defaultRedirectUrl;
        $qrType = ($b['qrType'] ?? '') === 'static' ? 'static' : 'dynamic';
        $requirePin = (isset($b['requirePin']) && ($b['requirePin'] === false || $b['requirePin'] === 0 || $b['requirePin'] === '0')) ? 0 : 1;
        $enableGps = (isset($b['enableGps']) && ($b['enableGps'] === false || $b['enableGps'] === 0 || $b['enableGps'] === '0')) ? 0 : 1;
        $safeStatus = ($b['status'] ?? '') === 'Disuspend' ? 'Disuspend' : 'Aktif';
        $safeDate = SecurityHardeningService::sanitizeStringInput($b['date'] ?? '', 80) ?: RbacService::formatIndonesianTimestamp();
        $safeSpecs = SecurityHardeningService::sanitizeStringInput($b['specs'] ?? '', 500) ?: '-';
        $safeProject = !empty($b['project']) ? SecurityHardeningService::sanitizeStringInput($b['project'], 200) : null;

        $tagsToInsert = BatchTagGeneratorService::generateTagRows($batchPk, $rawQty, $pinLength, $pinFormat);

        DB::transaction(function () use (
            $batchPk, $batchCode, $safeDate, $safeProject, $batchSku, $batchBrand,
            $rawQty, $safeSpecs, $pinLength, $safeStatus, $isB2B, $redirectUrl,
            $qrType, $requirePin, $enableGps, $tagsToInsert
        ) {
            DB::table('batches')->insert([
                'id' => $batchPk,
                'batchId' => $batchCode,
                'date' => $safeDate,
                'project' => $safeProject,
                'sku' => $batchSku,
                'brand' => $batchBrand,
                'qty' => $rawQty,
                'specs' => $safeSpecs,
                'pinLength' => $pinLength,
                'status' => $safeStatus,
                'isB2B' => $isB2B,
                'redirectUrl' => $redirectUrl,
                'qrType' => $qrType,
                'requirePin' => $requirePin,
                'enableGps' => $enableGps,
            ]);

            foreach (array_chunk($tagsToInsert, 400) as $chunk) {
                DB::table('tags')->insert($chunk);
            }
        });

        return response()->json([
            ...$b,
            'id' => $batchPk,
            'batchId' => $batchCode,
            'date' => $safeDate,
            'project' => $safeProject,
            'sku' => $batchSku,
            'brand' => $batchBrand,
            'specs' => $safeSpecs,
            'status' => $safeStatus,
            'qty' => $rawQty,
            'pinLength' => $pinLength,
            'pinFormat' => $pinFormat,
            'sampleTag' => isset($tagsToInsert[0])
                ? ['tagNumber' => $tagsToInsert[0]['tagNumber'], 'pin' => $tagsToInsert[0]['pin']]
                : null,
            'isB2B' => (bool) $isB2B,
            'redirectUrl' => $redirectUrl,
            'qrType' => $qrType,
            'requirePin' => (bool) $requirePin,
            'enableGps' => (bool) $enableGps,
            'actualTagCount' => $rawQty,
            'availableCount' => $rawQty,
            'usedCount' => 0,
        ]);
    }

    public function tags(Request $request, string $id): JsonResponse
    {
        if (!$this->canAny($request, 'batches.view', 'dashboard.view')) {
            return $this->deny($request);
        }

        $decodedId = urldecode($id);
        $batchRecord = DB::table('batches')
            ->where('id', $decodedId)
            ->orWhere('batchId', $decodedId)
            ->first(['id', 'batchId', 'brand']);

        if (!$batchRecord) {
            return response()->json(['error' => 'Batch tidak ditemukan.'], 404);
        }
        if ($denied = RbacService::assertBrandAccess($this->brandScope($request), $batchRecord->brand)) {
            return $denied;
        }

        $page = max(1, (int) $request->query('page', '1'));
        $limit = min(500, max(10, (int) $request->query('limit', '96')));
        $offset = ($page - 1) * $limit;
        $search = strtolower(SecurityHardeningService::sanitizeStringInput($request->query('search', ''), 120));
        $status = SecurityHardeningService::sanitizeStringInput($request->query('status', 'all'), 40) ?: 'all';
        $project = SecurityHardeningService::sanitizeStringInput($request->query('project', 'all'), 120) ?: 'all';

        $query = DB::table('tags')->where('batchId', $batchRecord->id);

        if ($search !== '') {
            $escaped = '%' . SecurityHardeningService::escapeLikePattern($search) . '%';
            $query->where(function ($q) use ($escaped) {
                $q->whereRaw("LOWER(pin) LIKE ? ESCAPE '!'", [$escaped])
                    ->orWhereRaw("LOWER(tagNumber) LIKE ? ESCAPE '!'", [$escaped])
                    ->orWhereRaw("LOWER(COALESCE(project, '')) LIKE ? ESCAPE '!'", [$escaped])
                    ->orWhereRaw("LOWER(COALESCE(specs, '')) LIKE ? ESCAPE '!'", [$escaped])
                    ->orWhereRaw("LOWER(COALESCE(codeType, '')) LIKE ? ESCAPE '!'", [$escaped])
                    ->orWhereRaw("LOWER(COALESCE(prodCode, '')) LIKE ? ESCAPE '!'", [$escaped])
                    ->orWhereRaw("LOWER(COALESCE(warranty, '')) LIKE ? ESCAPE '!'", [$escaped])
                    ->orWhereRaw("LOWER(COALESCE(note, '')) LIKE ? ESCAPE '!'", [$escaped]);
            });
        }
        if ($status !== 'all') {
            $query->where('status', $status);
        }
        if ($project !== 'all') {
            if ($project === 'unallocated') {
                $query->where(function ($q) {
                    $q->whereNull('project')->orWhere('project', '');
                });
            } else {
                $query->where('project', $project);
            }
        }

        $totalCount = (clone $query)->count();
        $tags = $query->orderBy('prodCode')->orderBy('id')->offset($offset)->limit($limit)->get();

        $summary = DB::table('tags')
            ->where('batchId', $batchRecord->id)
            ->selectRaw("COUNT(*) as total, SUM(CASE WHEN status = 'Tersedia' THEN 1 ELSE 0 END) as available, SUM(CASE WHEN status = 'Telah Digunakan' THEN 1 ELSE 0 END) as used")
            ->first();

        return response()->json([
            'tags' => $tags,
            'page' => $page,
            'limit' => $limit,
            'totalCount' => $totalCount,
            'totalPages' => max(1, (int) ceil($totalCount / $limit)),
            'batchSummary' => [
                'total' => (int) ($summary->total ?? 0),
                'available' => (int) ($summary->available ?? 0),
                'used' => (int) ($summary->used ?? 0),
            ],
        ]);
    }

    public function allTags(Request $request, string $id): JsonResponse
    {
        if (!$this->can($request, 'batches.download')) {
            return $this->deny($request, 'Akses ditolak. Fitur unduh data batch & tag hanya dapat diakses oleh akun dengan izin Unduh Data Batch (Super Admin).');
        }

        $decodedId = urldecode($id);
        $batch = DB::table('batches')->where('id', $decodedId)->orWhere('batchId', $decodedId)->first();
        if (!$batch) {
            return response()->json(['error' => 'Batch tidak ditemukan'], 404);
        }
        if ($denied = RbacService::assertBrandAccess($this->brandScope($request), $batch->brand)) {
            return $denied;
        }

        $tags = DB::table('tags')
            ->select(['id', 'batchId', 'tagNumber', 'pin', 'status', 'project', 'specs'])
            ->where('batchId', $batch->id)
            ->orderBy('prodCode')
            ->orderBy('id')
            ->get();

        return response()->json([
            'batch' => $batch,
            'tags' => $tags,
            'total' => $tags->count(),
        ]);
    }

    public function summary(Request $request, string $id): JsonResponse
    {
        if (!$this->canAny($request, 'batches.view', 'dashboard.view')) {
            return $this->deny($request);
        }

        $decodedId = urldecode($id);
        $batch = DB::table('batches')->where('id', $decodedId)->orWhere('batchId', $decodedId)->first();
        if (!$batch) {
            return response()->json(['error' => 'Batch tidak ditemukan'], 404);
        }
        if ($denied = RbacService::assertBrandAccess($this->brandScope($request), $batch->brand)) {
            return $denied;
        }

        $tagStats = DB::table('tags')
            ->where('batchId', $batch->id)
            ->selectRaw("COUNT(*) as total, SUM(CASE WHEN status = 'Tersedia' THEN 1 ELSE 0 END) as available, SUM(CASE WHEN status = 'Telah Digunakan' THEN 1 ELSE 0 END) as used")
            ->first();

        $grammar = DB::getQueryGrammar();
        $wCodeType = $grammar->wrap('codeType');
        $wProdCode = $grammar->wrap('prodCode');
        $wAllocatedAt = $grammar->wrap('allocatedAt');
        $wWarrantyStart = $grammar->wrap('warrantyStartDate');
        $wWarrantyEnd = $grammar->wrap('warrantyEndDate');
        $wWarrantyDurVal = $grammar->wrap('warrantyDurationValue');
        $wWarrantyDurUnit = $grammar->wrap('warrantyDurationUnit');

        $latestDateByProject = [];
        $tagNumbersByProject = [];
        $allocatedTagsByProject = [];
        $allocatedTagMeta = DB::table('tags')
            ->select(['id', 'project', 'tagNumber', 'pin', 'allocatedAt'])
            ->where('batchId', $batch->id)
            ->whereNotNull('project')
            ->where('status', 'Telah Digunakan')
            ->orderBy('prodCode')
            ->orderBy('id')
            ->get();

        foreach ($allocatedTagMeta as $dRow) {
            $pName = (string) ($dRow->project ?? '');
            if ($pName === '') {
                continue;
            }
            $tagNum = trim((string) ($dRow->tagNumber ?? ''));
            if ($tagNum !== '' && (!isset($tagNumbersByProject[$pName]) || count($tagNumbersByProject[$pName]) < 2000)) {
                $tagNumbersByProject[$pName][] = $tagNum;
            }
            if (!isset($allocatedTagsByProject[$pName]) || count($allocatedTagsByProject[$pName]) < 2000) {
                $allocatedTagsByProject[$pName][] = [
                    'id' => (string) ($dRow->id ?? ''),
                    'tagNumber' => $tagNum,
                    'pin' => (string) ($dRow->pin ?? ''),
                ];
            }
            $dStr = isset($dRow->allocatedAt) ? trim((string) $dRow->allocatedAt) : '';
            $ts = self::parseAllocationTimestamp($dStr);
            if (!isset($latestDateByProject[$pName]) || $ts > $latestDateByProject[$pName]['ts']) {
                $latestDateByProject[$pName] = ['ts' => $ts, 'date' => $dStr !== '' ? $dStr : null];
            }
        }

        $projectAllocations = DB::table('tags')
            ->selectRaw("project as name, COUNT(*) as count, MAX(specs) as specs, MAX(warranty) as warranty, MAX({$wWarrantyStart}) as warranty_start_date, MAX({$wWarrantyEnd}) as warranty_end_date, MAX({$wWarrantyDurVal}) as warranty_duration_value, MAX({$wWarrantyDurUnit}) as warranty_duration_unit, MAX({$wCodeType}) as code_type, MAX({$wProdCode}) as prod_code, MAX(note) as note, MAX({$wAllocatedAt}) as date")
            ->where('batchId', $batch->id)
            ->whereNotNull('project')
            ->where('status', 'Telah Digunakan')
            ->groupBy('project')
            ->get()
            ->map(function ($row) use ($latestDateByProject, $tagNumbersByProject, $allocatedTagsByProject) {
                $arr = (array) $row;
                $name = (string) ($arr['name'] ?? '');
                $bestDate = $latestDateByProject[$name]['date'] ?? ($arr['date'] ?? null);
                $sortTs = $latestDateByProject[$name]['ts'] ?? self::parseAllocationTimestamp($bestDate);

                return [
                    'name' => $arr['name'] ?? null,
                    'count' => (int) ($arr['count'] ?? 0),
                    'specs' => $arr['specs'] ?? null,
                    'warranty' => $arr['warranty'] ?? null,
                    'warrantyStartDate' => $arr['warranty_start_date'] ?? null,
                    'warrantyEndDate' => $arr['warranty_end_date'] ?? null,
                    'warrantyDurationValue' => isset($arr['warranty_duration_value']) ? (int) $arr['warranty_duration_value'] : null,
                    'warrantyDurationUnit' => $arr['warranty_duration_unit'] ?? null,
                    'codeType' => $arr['code_type'] ?? null,
                    'prodCode' => $arr['prod_code'] ?? null,
                    'note' => $arr['note'] ?? null,
                    'date' => $bestDate,
                    'tagNumbers' => $tagNumbersByProject[$name] ?? [],
                    'allocatedTags' => $allocatedTagsByProject[$name] ?? [],
                    '_sortTs' => $sortTs,
                ];
            })
            ->all();

        usort($projectAllocations, static function (array $a, array $b): int {
            $cmp = ($b['_sortTs'] ?? 0) <=> ($a['_sortTs'] ?? 0);
            if ($cmp !== 0) {
                return $cmp;
            }
            return strcasecmp((string) ($a['name'] ?? ''), (string) ($b['name'] ?? ''));
        });

        $projectAllocations = array_map(static function (array $item): array {
            unset($item['_sortTs']);
            return $item;
        }, $projectAllocations);

        $isB2B = RbacService::isBrandB2B($batch->brand, $batch->isB2B);
        $batchArr = (array) $batch;
        $batchArr['qty'] = (int) ($batchArr['qty'] ?? 0);
        $batchArr['pinLength'] = (int) ($batchArr['pinLength'] ?? 8);
        $batchArr['isB2B'] = $isB2B;
        $batchArr['requirePin'] = $batchArr['requirePin'] === null ? true : (bool) $batchArr['requirePin'];
        $batchArr['enableGps'] = $batchArr['enableGps'] === null ? true : (bool) $batchArr['enableGps'];

        return response()->json([
            'batch' => $batchArr,
            'totalTags' => (int) ($tagStats->total ?? $batch->qty),
            'availableCount' => (int) ($tagStats->available ?? 0),
            'usedCount' => (int) ($tagStats->used ?? 0),
            'projects' => $isB2B ? $projectAllocations : [],
        ]);
    }

    private static function syncBatchProjectColumn(string $batchPk): void
    {
        $distinctProjects = DB::table('tags')
            ->where('batchId', $batchPk)
            ->whereNotNull('project')
            ->where('status', 'Telah Digunakan')
            ->distinct()
            ->pluck('project')
            ->all();

        DB::table('batches')->where('id', $batchPk)->update([
            'project' => count($distinctProjects) > 0 ? implode(', ', $distinctProjects) : null,
        ]);
    }

    private static function parseAllocationTimestamp(?string $raw): int
    {
        $str = trim((string) $raw);
        if ($str === '' || $str === '-') {
            return 0;
        }

        // ISO or standard PHP-parsable date first
        if (preg_match('/^\d{4}-\d{2}-\d{2}/', $str)) {
            $ts = strtotime($str);
            return $ts !== false ? $ts : 0;
        }

        $months = [
            'jan' => 1, 'januari' => 1,
            'feb' => 2, 'februari' => 2,
            'mar' => 3, 'maret' => 3,
            'apr' => 4, 'april' => 4,
            'mei' => 5, 'may' => 5,
            'jun' => 6, 'juni' => 6,
            'jul' => 7, 'juli' => 7,
            'agt' => 8, 'agu' => 8, 'agustus' => 8, 'aug' => 8,
            'sep' => 9, 'sept' => 9, 'september' => 9,
            'okt' => 10, 'oktober' => 10, 'oct' => 10,
            'nov' => 11, 'november' => 11,
            'des' => 12, 'desember' => 12, 'dec' => 12,
        ];

        // Match Indonesian format e.g. "25 Nov 2026, 14.36 WIB" or "04 Nov 2026, 09:30"
        if (preg_match('/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})(?:[,\s]+(\d{1,2})[.:](\d{2})(?:[.:](\d{2}))?)?/u', $str, $m)) {
            $day = (int) $m[1];
            $monKey = strtolower($m[2]);
            $month = $months[$monKey] ?? 0;
            $year = (int) $m[3];
            $hour = isset($m[4]) && $m[4] !== '' ? (int) $m[4] : 0;
            $min = isset($m[5]) && $m[5] !== '' ? (int) $m[5] : 0;
            $sec = isset($m[6]) && $m[6] !== '' ? (int) $m[6] : 0;

            if ($month >= 1 && $month <= 12 && checkdate($month, $day, $year)) {
                try {
                    $dt = new \DateTimeImmutable(
                        sprintf('%04d-%02d-%02d %02d:%02d:%02d', $year, $month, $day, $hour, $min, $sec),
                        new \DateTimeZone('Asia/Jakarta')
                    );
                    return $dt->getTimestamp();
                } catch (\Throwable) {
                }
            }
        }

        $fallback = strtotime($str);
        return $fallback !== false ? $fallback : 0;
    }

    public function updateRedirectUrl(Request $request, string $id): JsonResponse
    {
        if (!$this->can($request, 'batches.redirect_url')) {
            return $this->deny($request);
        }

        $decodedId = urldecode($id);
        $batch = DB::table('batches')->where('id', $decodedId)->first();
        if (!$batch) {
            return response()->json(['error' => 'Batch tidak ditemukan'], 404);
        }
        if ($denied = RbacService::assertBrandAccess($this->brandScope($request), $batch->brand)) {
            return $denied;
        }

        if (($batch->qrType ?? '') === 'static') {
            return response()->json([
                'error' => 'Batch dengan tipe QR Statis tidak mendukung perubahan URL karena alamat URL telah tertanam permanen pada stiker fisik.',
            ], 400);
        }

        $body = $request->all();
        $newUrl = $batch->redirectUrl ?: SecurityHardeningService::defaultQrRedirectUrl();
        if (array_key_exists('redirectUrl', $body)) {
            $urlCheck = SecurityHardeningService::validateHttpUrl($body['redirectUrl'], false);
            if (!$urlCheck['valid']) {
                return response()->json([
                    'error' => $urlCheck['error'] ?? 'URL pengalihan QR hanya boleh menggunakan http:// atau https://.',
                ], 400);
            }
            $newUrl = $urlCheck['url'];
        }

        $newQrType = ($body['qrType'] ?? null) === 'static'
            ? 'static'
            : (($body['qrType'] ?? null) === 'dynamic' ? 'dynamic' : ($batch->qrType ?: 'dynamic'));
        $newRequirePin = array_key_exists('requirePin', $body) ? ($body['requirePin'] ? 1 : 0) : ($batch->requirePin ?? 1);
        $newEnableGps = array_key_exists('enableGps', $body) ? ($body['enableGps'] ? 1 : 0) : ($batch->enableGps ?? 1);

        DB::table('batches')->where('id', $decodedId)->update([
            'redirectUrl' => $newUrl,
            'qrType' => $newQrType,
            'requirePin' => $newRequirePin,
            'enableGps' => $newEnableGps,
        ]);

        $authUser = $this->authUser($request);
        $actorLabel = $this->actorLabel($request);

        try {
            DB::table('audit_logs')->insert([
                'id' => RbacService::nextAuditLogId(),
                'batchId' => $batch->batchId,
                'timestamp' => RbacService::formatIndonesianTimestamp(),
                'user' => $authUser['name'],
                'reason' => 'Pembaruan URL Pengalihan QR Dinamis',
                'changes' => json_encode([
                    ['field' => 'URL Pengalihan', 'old' => $batch->redirectUrl ?: '-', 'new' => $newUrl],
                    ['field' => 'Tipe QR', 'old' => $batch->qrType ?: 'dynamic', 'new' => $newQrType],
                ]),
            ]);
        } catch (\Throwable) {
        }

        NotificationService::createNotification([
            'type' => 'edit',
            'severity' => 'info',
            'audience' => 'brand_scope',
            'brandName' => $batch->brand,
            'actorUserId' => $authUser['id'] ?? null,
            'title' => "Pengaturan QR Diperbarui · {$batch->batchId}",
            'subtitle' => "Oleh {$actorLabel}",
            'description' => "URL pengalihan QR diubah menjadi {$newUrl}",
            'entityType' => 'batch',
            'entityId' => $batch->batchId,
            'status' => 'edited',
            'dedupeKey' => "batch-url:{$batch->batchId}:{$newUrl}",
            'dedupeWindowMs' => 10000,
            'metadata' => [
                'user' => $actorLabel,
                'batchId' => $batch->batchId,
                'brand' => $batch->brand,
            ],
        ]);

        return response()->json([
            'success' => true,
            'redirectUrl' => $newUrl,
            'qrType' => $newQrType,
            'requirePin' => (bool) $newRequirePin,
            'enableGps' => (bool) $newEnableGps,
        ]);
    }

    public function allocate(Request $request, string $id): JsonResponse
    {
        if (!$this->can($request, 'batches.allocate')) {
            return $this->deny($request);
        }

        $decodedId = urldecode($id);
        $batch = DB::table('batches')->where('id', $decodedId)->first(['id', 'brand', 'isB2B']);
        if (!$batch) {
            return response()->json(['error' => 'Batch tidak ditemukan'], 404);
        }
        if ($denied = RbacService::assertBrandAccess($this->brandScope($request), $batch->brand)) {
            return $denied;
        }
        if (!RbacService::isBrandB2B($batch->brand, $batch->isB2B)) {
            return response()->json([
                'error' => "Batch milik brand \"{$batch->brand}\" bertipe Retail dan tidak memiliki fitur alokasi proyek.",
            ], 403);
        }

        $body = $request->all();
        $tagIds = is_array($body['tagIds'] ?? null) ? array_values(array_filter($body['tagIds'], fn ($t) => is_string($t) && $t !== '')) : [];
        if (count($tagIds) === 0 || count($tagIds) > 10000) {
            return response()->json(['error' => 'Jumlah tag yang dipilih harus antara 1 hingga 10.000 tag.'], 400);
        }

        $cleanProject = SecurityHardeningService::sanitizeStringInput($body['project'] ?? '', 200);
        if ($cleanProject === '') {
            return response()->json(['error' => 'Nama proyek wajib diisi.'], 400);
        }

        $warrantyResolved = WarrantyDateService::resolveFromRequest($body);
        if (!$warrantyResolved['valid']) {
            return response()->json(['error' => $warrantyResolved['error'] ?? 'Data garansi tidak valid.'], 422);
        }

        $allocatedAt = RbacService::formatIndonesianTimestamp();
        $updatePayload = [
            'status' => 'Telah Digunakan',
            'project' => $cleanProject,
            'specs' => SecurityHardeningService::sanitizeStringInput($body['specs'] ?? '', 300) ?: '-',
            'codeType' => SecurityHardeningService::sanitizeStringInput($body['codeType'] ?? '', 120) ?: '-',
            'warranty' => $warrantyResolved['warranty'],
            'warrantyStartDate' => $warrantyResolved['warrantyStartDate'],
            'warrantyEndDate' => $warrantyResolved['warrantyEndDate'],
            'warrantyDurationValue' => $warrantyResolved['warrantyDurationValue'],
            'warrantyDurationUnit' => $warrantyResolved['warrantyDurationUnit'],
            'prodCode' => SecurityHardeningService::sanitizeStringInput($body['prodCode'] ?? '', 120) ?: '-',
            'note' => SecurityHardeningService::sanitizeStringInput($body['note'] ?? '', 500) ?: '-',
            'allocatedAt' => $allocatedAt,
        ];

        $runAllocate = function () use ($decodedId, $tagIds, $updatePayload): int {
            $affected = 0;
            foreach (array_chunk($tagIds, 400) as $chunk) {
                $affected += DB::table('tags')
                    ->where('batchId', $decodedId)
                    ->where('status', 'Tersedia')
                    ->whereIn('id', $chunk)
                    ->update($updatePayload);
            }

            self::syncBatchProjectColumn($decodedId);

            return $affected;
        };

        try {
            $allocatedCount = \Illuminate\Support\Facades\Cache::lock("batch_alloc:{$decodedId}", 5)->block(3, $runAllocate);
        } catch (\Throwable) {
            $allocatedCount = $runAllocate();
        }

        return response()->json([
            'success' => true,
            'allocatedCount' => $allocatedCount,
            'project' => $cleanProject,
            'allocatedAt' => $allocatedAt,
            'warrantyStartDate' => $warrantyResolved['warrantyStartDate'],
            'warrantyEndDate' => $warrantyResolved['warrantyEndDate'],
        ]);
    }

    public function deallocate(Request $request, string $id): JsonResponse
    {
        if (!$this->can($request, 'batches.allocate')) {
            return $this->deny($request);
        }

        $decodedId = urldecode($id);
        $project = SecurityHardeningService::sanitizeStringInput($request->input('project', ''), 200);
        $batch = DB::table('batches')->where('id', $decodedId)->first(['id', 'brand', 'isB2B']);
        if (!$batch) {
            return response()->json(['error' => 'Batch tidak ditemukan'], 404);
        }
        if ($denied = RbacService::assertBrandAccess($this->brandScope($request), $batch->brand)) {
            return $denied;
        }
        if (!RbacService::isBrandB2B($batch->brand, $batch->isB2B)) {
            return response()->json(['error' => 'Operasi alokasi proyek hanya berlaku untuk brand/batch B2B.'], 403);
        }

        $runDeallocate = function () use ($decodedId, $project): int {
            $affected = DB::table('tags')
                ->where('batchId', $decodedId)
                ->where('project', $project)
                ->where('status', 'Telah Digunakan')
                ->update([
                    'status' => 'Tersedia',
                    'project' => null,
                    'specs' => '-',
                    'codeType' => '-',
                    'warranty' => '-',
                    'warrantyStartDate' => null,
                    'warrantyEndDate' => null,
                    'warrantyDurationValue' => null,
                    'warrantyDurationUnit' => null,
                    'prodCode' => '-',
                    'note' => '-',
                    'allocatedAt' => null,
                ]);

            self::syncBatchProjectColumn($decodedId);

            return $affected;
        };

        try {
            $deallocatedCount = \Illuminate\Support\Facades\Cache::lock("batch_dealloc:{$decodedId}:" . sha1($project), 5)->block(3, $runDeallocate);
        } catch (\Throwable) {
            $deallocatedCount = $runDeallocate();
        }

        return response()->json([
            'success' => true,
            'deallocatedProject' => $project,
            'deallocatedCount' => $deallocatedCount,
        ]);
    }

    public function updateProjects(Request $request, string $id): JsonResponse
    {
        if (!$this->can($request, 'batches.allocate')) {
            return $this->deny($request);
        }

        $decodedId = urldecode($id);
        $batch = DB::table('batches')
            ->where('id', $decodedId)
            ->orWhere('batchId', $decodedId)
            ->first(['id', 'batchId', 'brand', 'isB2B']);
        if (!$batch) {
            return response()->json(['error' => 'Batch tidak ditemukan'], 404);
        }
        if ($denied = RbacService::assertBrandAccess($this->brandScope($request), $batch->brand)) {
            return $denied;
        }
        if (!RbacService::isBrandB2B($batch->brand, $batch->isB2B)) {
            return response()->json(['error' => 'Pengeditan data proyek hanya berlaku untuk brand/batch B2B.'], 403);
        }

        $b = $request->all();
        $trimmedOld = SecurityHardeningService::sanitizeStringInput($b['oldProjectName'] ?? '', 200);
        $trimmedNew = SecurityHardeningService::sanitizeStringInput($b['newProjectName'] ?? '', 200);
        if ($trimmedOld === '' || $trimmedNew === '') {
            return response()->json(['error' => 'Nama proyek lama dan baru wajib diisi.'], 422);
        }

        $warrantyResolved = WarrantyDateService::resolveFromRequest($b);
        if (!$warrantyResolved['valid']) {
            return response()->json(['error' => $warrantyResolved['error'] ?? 'Data garansi tidak valid.'], 422);
        }

        $existingQuery = DB::table('tags')
            ->where('batchId', $batch->id)
            ->where('status', 'Telah Digunakan')
            ->where('project', $trimmedOld);

        $existingCount = (int) (clone $existingQuery)->count();
        if ($existingCount === 0) {
            return response()->json(['error' => 'Proyek alokasi tidak ditemukan pada batch ini.'], 404);
        }

        $sampleTag = (clone $existingQuery)->first([
            'project',
            'specs',
            'codeType',
            'warranty',
            'warrantyStartDate',
            'warrantyEndDate',
            'prodCode',
            'note',
        ]);

        // Prevent silent merge when renaming to another project name that already exists in the same batch
        if (mb_strtolower($trimmedOld, 'UTF-8') !== mb_strtolower($trimmedNew, 'UTF-8')) {
            $duplicateExists = DB::table('tags')
                ->where('batchId', $batch->id)
                ->where('status', 'Telah Digunakan')
                ->whereNotNull('project')
                ->whereRaw('LOWER(project) = ?', [mb_strtolower($trimmedNew, 'UTF-8')])
                ->exists();

            if ($duplicateExists) {
                return response()->json([
                    'error' => "Nama proyek \"{$trimmedNew}\" sudah digunakan pada batch ini. Gunakan nama proyek yang berbeda agar data tidak saling menimpa.",
                ], 422);
            }
        }

        $nextSpecs = SecurityHardeningService::sanitizeStringInput($b['specs'] ?? '', 300) ?: '-';
        $nextCodeType = SecurityHardeningService::sanitizeStringInput($b['codeType'] ?? '', 120) ?: '-';
        $nextProdCode = SecurityHardeningService::sanitizeStringInput($b['prodCode'] ?? '', 120) ?: '-';
        $nextNote = SecurityHardeningService::sanitizeStringInput($b['note'] ?? '', 500) ?: '-';
        $reason = SecurityHardeningService::sanitizeStringInput((string) ($b['reason'] ?? ''), 240);

        $formatDateShort = static function (?string $iso): string {
            if (!$iso || !preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $iso, $m)) {
                return (string) ($iso ?? '');
            }
            $months = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
            $mo = (int) $m[2];

            return (int) $m[3] . ' ' . ($months[$mo] ?? $m[2]) . ' ' . $m[1];
        };

        $formatWarrantySummary = static function (?string $label, ?string $start, ?string $end) use ($formatDateShort): string {
            $cleanLabel = trim((string) ($label ?? ''));
            if ($cleanLabel === '') {
                $cleanLabel = '-';
            }
            if ($start && $end) {
                return "{$cleanLabel} ({$formatDateShort($start)} - {$formatDateShort($end)})";
            }

            return $cleanLabel;
        };

        $changes = [];
        if ($trimmedOld !== $trimmedNew) {
            $changes[] = ['field' => 'Nama Proyek', 'old' => $trimmedOld, 'new' => $trimmedNew];
        }
        $prevSpecs = trim((string) ($sampleTag->specs ?? '')) ?: '-';
        if ($prevSpecs !== $nextSpecs) {
            $changes[] = ['field' => 'Spesifikasi Material', 'old' => $prevSpecs, 'new' => $nextSpecs];
        }
        $prevCodeType = trim((string) ($sampleTag->codeType ?? '')) ?: '-';
        if ($prevCodeType !== $nextCodeType) {
            $changes[] = ['field' => 'Kode + Type', 'old' => $prevCodeType, 'new' => $nextCodeType];
        }
        $prevProdCode = trim((string) ($sampleTag->prodCode ?? '')) ?: '-';
        if ($prevProdCode !== $nextProdCode) {
            $changes[] = ['field' => 'Kode Produksi', 'old' => $prevProdCode, 'new' => $nextProdCode];
        }
        $prevWarrantySummary = $formatWarrantySummary(
            $sampleTag->warranty ?? '-',
            $sampleTag->warrantyStartDate ?? null,
            $sampleTag->warrantyEndDate ?? null
        );
        $nextWarrantySummary = $formatWarrantySummary(
            $warrantyResolved['warranty'],
            $warrantyResolved['warrantyStartDate'],
            $warrantyResolved['warrantyEndDate']
        );
        if ($prevWarrantySummary !== $nextWarrantySummary) {
            $changes[] = ['field' => 'Masa Garansi', 'old' => $prevWarrantySummary, 'new' => $nextWarrantySummary];
        }
        $prevNote = trim((string) ($sampleTag->note ?? '')) ?: '-';
        if ($prevNote !== $nextNote) {
            $changes[] = ['field' => 'Catatan', 'old' => $prevNote, 'new' => $nextNote];
        }
        if (count($changes) === 0) {
            $changes[] = ['field' => 'Pembaruan Data Proyek', 'old' => $trimmedOld, 'new' => $trimmedNew];
        }

        $actorName = $this->actorLabel($request);
        $updatedCount = 0;

        DB::transaction(function () use (
            $batch,
            $trimmedOld,
            $trimmedNew,
            $nextSpecs,
            $nextCodeType,
            $nextProdCode,
            $nextNote,
            $warrantyResolved,
            $reason,
            $changes,
            $actorName,
            &$updatedCount
        ) {
            $updatedCount = DB::table('tags')
                ->where('batchId', $batch->id)
                ->where('status', 'Telah Digunakan')
                ->where('project', $trimmedOld)
                ->update([
                    'project' => $trimmedNew,
                    'specs' => $nextSpecs,
                    'codeType' => $nextCodeType,
                    'warranty' => $warrantyResolved['warranty'],
                    'warrantyStartDate' => $warrantyResolved['warrantyStartDate'],
                    'warrantyEndDate' => $warrantyResolved['warrantyEndDate'],
                    'warrantyDurationValue' => $warrantyResolved['warrantyDurationValue'],
                    'warrantyDurationUnit' => $warrantyResolved['warrantyDurationUnit'],
                    'prodCode' => $nextProdCode,
                    'note' => $nextNote,
                ]);

            self::syncBatchProjectColumn($batch->id);

            $auditReason = $reason !== ''
                ? $reason
                : "Pembaruan data alokasi proyek {$trimmedNew}";

            DB::table('audit_logs')->insert([
                'id' => RbacService::nextAuditLogId(),
                'batchId' => $batch->batchId ?: $batch->id,
                'timestamp' => RbacService::formatIndonesianTimestamp(),
                'user' => $actorName,
                'reason' => mb_substr($auditReason, 0, 240),
                'changes' => json_encode($changes, JSON_UNESCAPED_UNICODE),
            ]);
        });

        $authUser = $this->authUser($request);
        $fieldSummary = implode(', ', array_map(static fn ($c) => $c['field'], $changes));
        $notifDesc = "Data proyek \"{$trimmedNew}\" ({$updatedCount} tag) diperbarui ({$fieldSummary})"
            . ($reason !== '' ? " · Alasan: {$reason}" : '.');

        NotificationService::createNotification([
            'type' => 'edit',
            'severity' => 'info',
            'audience' => 'brand_scope',
            'brandName' => $batch->brand,
            'actorUserId' => $authUser['id'] ?? null,
            'title' => "Edit Proyek {$trimmedNew} · {$batch->batchId}",
            'subtitle' => "Oleh {$actorName}",
            'description' => $notifDesc,
            'entityType' => 'batch',
            'entityId' => $batch->batchId,
            'status' => 'edited',
            'dedupeKey' => "batch-edit-project:{$batch->batchId}:" . sha1($trimmedOld . '|' . $trimmedNew . '|' . $fieldSummary . '|' . time()),
            'metadata' => [
                'user' => $actorName,
                'batchId' => $batch->batchId,
                'brand' => $batch->brand,
            ],
        ]);

        return response()->json([
            'success' => true,
            'updatedCount' => $updatedCount,
            'projectName' => $trimmedNew,
            'changes' => $changes,
        ]);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $decodedId = urldecode($id);
        $existing = DB::table('batches')->where('id', $decodedId)->first();
        if (!$existing) {
            return response()->json(['error' => 'Batch tidak ditemukan.'], 404);
        }
        if ($denied = RbacService::assertBrandAccess($this->brandScope($request), $existing->brand)) {
            return $denied;
        }

        $b = $request->all();
        $nextProject = array_key_exists('project', $b)
            ? ($b['project'] === null ? null : SecurityHardeningService::sanitizeStringInput($b['project'], 200))
            : $existing->project;
        $nextSpecs = array_key_exists('specs', $b)
            ? SecurityHardeningService::sanitizeStringInput($b['specs'], 500)
            : $existing->specs;
        $nextStatus = array_key_exists('status', $b)
            ? (($b['status'] === 'Disuspend') ? 'Disuspend' : 'Aktif')
            : $existing->status;

        $isModifyingDetails = (array_key_exists('project', $b) && $nextProject !== $existing->project)
            || (array_key_exists('specs', $b) && $nextSpecs !== $existing->specs);
        $isModifyingStatus = array_key_exists('status', $b) && $nextStatus !== $existing->status;

        if ($isModifyingDetails && !$this->canAny($request, 'batches.allocate', 'batches.create')) {
            return $this->deny($request, 'Akses ditolak. Anda tidak memiliki izin untuk mengubah detail batch.');
        }
        if ($isModifyingStatus && !$this->can($request, 'batches.suspend')) {
            return $this->deny($request, 'Akses ditolak. Anda tidak memiliki izin untuk menangguhkan atau memulihkan batch.');
        }

        DB::table('batches')->where('id', $decodedId)->update([
            'project' => $nextProject,
            'specs' => $nextSpecs,
            'status' => $nextStatus,
        ]);

        $result = (array) DB::table('batches')->where('id', $decodedId)->first();

        if ($existing->status !== $nextStatus) {
            $isSuspendedNow = $nextStatus === 'Disuspend';
            $authUser = $this->authUser($request);
            $actorLabel = $this->actorLabel($request);
            NotificationService::createNotification([
                'type' => 'edit',
                'severity' => $isSuspendedNow ? 'warning' : 'info',
                'audience' => 'brand_scope',
                'brandName' => $existing->brand,
                'actorUserId' => $authUser['id'] ?? null,
                'title' => $isSuspendedNow ? "Batch Disuspend · {$existing->batchId}" : "Batch Diaktifkan · {$existing->batchId}",
                'subtitle' => "Oleh {$actorLabel}",
                'description' => $isSuspendedNow
                    ? "Status batch {$existing->batchId} ({$existing->sku}) dinonaktifkan sementara."
                    : "Status batch {$existing->batchId} ({$existing->sku}) telah diaktifkan kembali.",
                'entityType' => 'batch',
                'entityId' => $existing->batchId,
                'status' => 'edited',
                'dedupeKey' => "batch-status:{$existing->batchId}:{$nextStatus}",
                'dedupeWindowMs' => 10000,
                'metadata' => [
                    'user' => $actorLabel,
                    'batchId' => $existing->batchId,
                    'brand' => $existing->brand,
                ],
            ]);
        }

        $result['isB2B'] = (bool) ($result['isB2B'] ?? false);
        $result['tags'] = null;

        return response()->json($result);
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        if (!$this->can($request, 'batches.delete')) {
            return $this->deny($request);
        }

        $decodedId = urldecode($id);
        $existing = DB::table('batches')->where('id', $decodedId)->first();
        if (!$existing) {
            return response()->json(['error' => 'Batch tidak ditemukan.'], 404);
        }
        if ($denied = RbacService::assertBrandAccess($this->brandScope($request), $existing->brand)) {
            return $denied;
        }

        $authUser = $this->authUser($request);
        TrashService::ensureTableExists();
        $trashId = null;
        DB::transaction(function () use ($decodedId, $existing, $authUser, $request, &$trashId) {
            $tags = DB::table('tags')->where('batchId', $decodedId)->get()->map(fn ($r) => (array) $r)->all();
            $auditLogs = DB::table('audit_logs')->where('batchId', $existing->batchId)->get()->map(fn ($r) => (array) $r)->all();

            $trashId = TrashService::moveToTrash([
                'entityType' => 'batch',
                'entityId' => (string) $existing->id,
                'title' => (string) ($existing->batchId ?: $existing->id),
                'subtitle' => trim(($existing->sku ?? '') . ' · ' . number_format((int) ($existing->qty ?? count($tags)), 0, ',', '.') . ' Tag'),
                'brandName' => $existing->brand ?? null,
                'deletedById' => $authUser['id'] ?? null,
                'deletedByName' => $this->actorLabel($request),
                'itemCount' => 1 + count($tags),
                'payload' => [
                    'batch' => (array) $existing,
                    'tags' => $tags,
                    'auditLogs' => $auditLogs,
                ],
            ]);

            DB::table('batches')->where('id', $decodedId)->delete();
            DB::table('tags')->where('batchId', $decodedId)->delete();
            $auditKeys = array_values(array_unique(array_filter([(string) ($existing->batchId ?? ''), $decodedId])));
            if (count($auditKeys) > 0) {
                DB::table('audit_logs')->whereIn('batchId', $auditKeys)->delete();
            }
        });

        return response()->json(['success' => true, 'trashed' => true, 'trashId' => $trashId]);
    }

    public function deleteTags(Request $request, string $id): JsonResponse
    {
        if (!$this->can($request, 'batches.delete')) {
            return $this->deny($request);
        }

        $decodedId = urldecode($id);
        $batch = DB::table('batches')->where('id', $decodedId)->orWhere('batchId', $decodedId)->first();
        if (!$batch) {
            return response()->json(['error' => 'Batch tidak ditemukan.'], 404);
        }
        if ($denied = RbacService::assertBrandAccess($this->brandScope($request), $batch->brand)) {
            return $denied;
        }

        $rawIds = $request->input('tagIds');
        if (!is_array($rawIds) || count($rawIds) === 0) {
            return response()->json(['error' => 'Pilih minimal satu PIN yang akan dihapus.'], 422);
        }
        if (count($rawIds) > 500) {
            return response()->json(['error' => 'Maksimal 500 PIN dapat dihapus dalam satu kali tindakan demi keamanan sistem.'], 422);
        }

        $tagIds = array_values(array_unique(array_filter(array_map(
            fn ($v) => SecurityHardeningService::sanitizeStringInput((string) $v, 160),
            $rawIds
        ))));
        if (count($tagIds) === 0) {
            return response()->json(['error' => 'Daftar ID tag tidak valid.'], 422);
        }

        $reason = SecurityHardeningService::sanitizeStringInput((string) $request->input('reason', ''), 240);
        $allowAllocatedRelease = filter_var($request->input('allowAllocatedRelease', false), FILTER_VALIDATE_BOOLEAN);
        $isB2B = RbacService::isBrandB2B($batch->brand, $batch->isB2B);

        $tags = collect();
        foreach (array_chunk($tagIds, 400) as $chunk) {
            $tags = $tags->merge(
                DB::table('tags')
                    ->where('batchId', $batch->id)
                    ->whereIn('id', $chunk)
                    ->get()
            );
        }

        if ($tags->count() !== count($tagIds)) {
            return response()->json(['error' => 'Sebagian PIN tidak ditemukan pada batch ini atau sudah dihapus.'], 404);
        }

        $lockedCount = 0;
        $allocatedByProject = [];
        $tagNumbers = [];
        foreach ($tags as $tag) {
            $projectName = trim((string) ($tag->project ?? ''));
            $isAvailable = ($tag->status ?? '') === 'Tersedia' && $projectName === '';
            if (!$isAvailable) {
                if ($allowAllocatedRelease && $isB2B && ($tag->status ?? '') === 'Telah Digunakan' && $projectName !== '') {
                    $allocatedByProject[$projectName] = ($allocatedByProject[$projectName] ?? 0) + 1;
                } else {
                    $lockedCount++;
                }
            }
            $tagNumbers[] = (string) $tag->tagNumber;
        }

        if ($lockedCount > 0) {
            return response()->json([
                'error' => !$isB2B
                    ? "{$lockedCount} PIN Retail sudah berstatus Terverifikasi dan dikunci demi integritas data."
                    : "{$lockedCount} PIN berstatus teralokasi/terverifikasi dan tidak memenuhi syarat penghapusan.",
            ], 422);
        }

        $hasScanRecords = false;
        foreach (array_chunk($tagNumbers, 400) as $chunk) {
            if (DB::table('scan_points')->whereIn('latestTagId', $chunk)->exists()) {
                $hasScanRecords = true;
                break;
            }
        }
        if ($hasScanRecords) {
            return response()->json([
                'error' => 'Salah satu PIN/Tag yang dipilih sudah memiliki riwayat pemindaian konsumen di lapangan sehingga dikunci dan tidak dapat dihapus.',
            ], 422);
        }

        $authUser = $this->authUser($request);
        $actorName = $this->actorLabel($request);
        $tagsArray = $tags->map(function ($r) {
            $arr = (array) $r;
            // Always store released/clean status in Trash payload so restore brings tags back safely as Tersedia
            $arr['previousProject'] = $arr['project'] ?? null;
            $arr['status'] = 'Tersedia';
            $arr['project'] = null;
            $arr['specs'] = '-';
            $arr['codeType'] = '-';
            $arr['warranty'] = '-';
            $arr['warrantyStartDate'] = null;
            $arr['warrantyEndDate'] = null;
            $arr['warrantyDurationValue'] = null;
            $arr['warrantyDurationUnit'] = null;
            $arr['prodCode'] = '-';
            $arr['note'] = '-';
            $arr['allocatedAt'] = null;
            return $arr;
        })->all();
        $pins = array_values(array_filter(array_map(fn ($t) => (string) ($t['pin'] ?? ''), $tagsArray)));
        $deletedCount = count($tagsArray);
        $samplePins = implode(', ', array_slice($pins ?: $tagNumbers, 0, 5)) . ($deletedCount > 5 ? ', ...' : '');

        $projectBeforeAfterChanges = [];
        foreach ($allocatedByProject as $projName => $removedQty) {
            $currentProjCount = (int) DB::table('tags')
                ->where('batchId', $batch->id)
                ->where('project', $projName)
                ->where('status', 'Telah Digunakan')
                ->count();
            $nextProjCount = max(0, $currentProjCount - $removedQty);
            $projectBeforeAfterChanges[] = [
                'field' => "Proyek {$projName}",
                'old' => "{$currentProjCount} Tag",
                'new' => $nextProjCount > 0 ? "{$nextProjCount} Tag" : '0 Tag (kosong)',
            ];
        }

        TrashService::ensureTableExists();
        $trashId = null;
        $summary = ['total' => 0, 'available' => 0, 'used' => 0];

        DB::transaction(function () use (
            $batch, $tagIds, $tagsArray, $pins, $tagNumbers, $deletedCount, $samplePins,
            $allocatedByProject, $projectBeforeAfterChanges, $reason, $authUser, $actorName, &$trashId, &$summary
        ) {
            $firstTag = $tagsArray[0];
            $trashTitle = $deletedCount === 1
                ? "PIN {$firstTag['pin']} ({$firstTag['tagNumber']})"
                : "{$deletedCount} PIN · Batch {$batch->batchId}";
            $releasedNote = count($allocatedByProject) > 0
                ? ' · Lepas dari ' . implode(', ', array_keys($allocatedByProject))
                : '';
            $trashSubtitle = $deletedCount === 1
                ? trim("Batch {$batch->batchId} · " . ($batch->sku ?? '') . $releasedNote)
                : trim("Batch {$batch->batchId} · Contoh: {$samplePins}" . $releasedNote);

            $trashId = TrashService::moveToTrash([
                'entityType' => 'tag',
                'entityId' => $deletedCount === 1
                    ? (string) $firstTag['id']
                    : "tags-{$batch->id}-" . (int) round(microtime(true) * 1000),
                'title' => $trashTitle,
                'subtitle' => $trashSubtitle,
                'brandName' => $batch->brand ?? null,
                'deletedById' => $authUser['id'] ?? null,
                'deletedByName' => $actorName,
                'itemCount' => $deletedCount,
                'payload' => [
                    'batchId' => $batch->id,
                    'batchCode' => $batch->batchId,
                    'sku' => $batch->sku ?? '',
                    'brand' => $batch->brand ?? '',
                    'reason' => $reason !== '' ? $reason : null,
                    'releasedFromProjects' => $allocatedByProject,
                    'tags' => $tagsArray,
                ],
            ]);

            foreach (array_chunk($tagIds, 400) as $chunk) {
                DB::table('tags')
                    ->where('batchId', $batch->id)
                    ->whereIn('id', $chunk)
                    ->delete();
            }

            $stats = DB::table('tags')
                ->where('batchId', $batch->id)
                ->selectRaw("COUNT(*) as total, SUM(CASE WHEN status = 'Tersedia' THEN 1 ELSE 0 END) as available, SUM(CASE WHEN status = 'Telah Digunakan' THEN 1 ELSE 0 END) as used")
                ->first();

            $remainingQty = (int) ($stats->total ?? 0);
            DB::table('batches')->where('id', $batch->id)->update(['qty' => $remainingQty]);
            self::syncBatchProjectColumn($batch->id);

            $summary = [
                'total' => $remainingQty,
                'available' => (int) ($stats->available ?? 0),
                'used' => (int) ($stats->used ?? 0),
            ];

            $auditPrefix = count($allocatedByProject) > 0
                ? "Lepas & Hapus {$deletedCount} PIN Proyek"
                : "Hapus {$deletedCount} PIN ke Tempat Sampah";
            $auditReason = $reason !== '' ? "{$auditPrefix}: {$reason}" : $auditPrefix;

            $auditChanges = array_merge(
                [
                    [
                        'field' => 'PIN Dihapus',
                        'old' => "{$deletedCount} PIN ({$samplePins})",
                        'new' => 'Tempat Sampah (30 Hari)',
                    ],
                    [
                        'field' => 'Total Tag Batch',
                        'old' => number_format($remainingQty + $deletedCount, 0, ',', '.'),
                        'new' => number_format($remainingQty, 0, ',', '.'),
                    ],
                ],
                $projectBeforeAfterChanges
            );

            DB::table('audit_logs')->insert([
                'id' => RbacService::nextAuditLogId(),
                'batchId' => $batch->batchId ?: $batch->id,
                'timestamp' => RbacService::formatIndonesianTimestamp(),
                'user' => $actorName,
                'reason' => mb_substr($auditReason, 0, 240),
                'changes' => json_encode($auditChanges, JSON_UNESCAPED_UNICODE),
            ]);
        });

        $notifDesc = "{$deletedCount} PIN ({$samplePins}) dipindahkan ke Tempat Sampah"
            . ($reason !== '' ? " · Alasan: {$reason}" : ' dan dinonaktifkan dari verifikasi QR.');
        NotificationService::createNotification([
            'type' => 'edit',
            'severity' => 'warning',
            'audience' => 'brand_scope',
            'brandName' => $batch->brand,
            'actorUserId' => $authUser['id'] ?? null,
            'title' => "Penghapusan {$deletedCount} PIN · {$batch->batchId}",
            'subtitle' => "Oleh {$actorName}",
            'description' => $notifDesc,
            'entityType' => 'batch',
            'entityId' => $batch->batchId,
            'status' => 'edited',
            'dedupeKey' => "batch-delete-tags:{$batch->batchId}:{$trashId}",
            'metadata' => [
                'user' => $actorName,
                'batchId' => $batch->batchId,
                'brand' => $batch->brand,
            ],
        ]);

        return response()->json([
            'success' => true,
            'trashed' => true,
            'trashId' => $trashId,
            'deletedCount' => $deletedCount,
            'remainingQty' => $summary['total'],
            'summary' => $summary,
        ]);
    }

    public function deallocateTags(Request $request, string $id): JsonResponse
    {
        if (!$this->can($request, 'batches.allocate')) {
            return $this->deny($request);
        }

        $decodedId = urldecode($id);
        $batch = DB::table('batches')->where('id', $decodedId)->orWhere('batchId', $decodedId)->first();
        if (!$batch) {
            return response()->json(['error' => 'Batch tidak ditemukan.'], 404);
        }
        if ($denied = RbacService::assertBrandAccess($this->brandScope($request), $batch->brand)) {
            return $denied;
        }
        if (!RbacService::isBrandB2B($batch->brand, $batch->isB2B)) {
            return response()->json(['error' => 'Operasi lepas alokasi hanya berlaku untuk brand/batch B2B.'], 403);
        }

        $rawIds = $request->input('tagIds');
        if (!is_array($rawIds) || count($rawIds) === 0) {
            return response()->json(['error' => 'Pilih minimal satu PIN teralokasi yang akan dilepas.'], 422);
        }
        if (count($rawIds) > 500) {
            return response()->json(['error' => 'Maksimal 500 PIN dapat dilepas dalam satu kali tindakan.'], 422);
        }

        $tagIds = array_values(array_unique(array_filter(array_map(
            fn ($v) => SecurityHardeningService::sanitizeStringInput((string) $v, 160),
            $rawIds
        ))));
        if (count($tagIds) === 0) {
            return response()->json(['error' => 'Daftar ID tag tidak valid.'], 422);
        }

        $reason = SecurityHardeningService::sanitizeStringInput((string) $request->input('reason', ''), 240);

        $tags = collect();
        foreach (array_chunk($tagIds, 400) as $chunk) {
            $tags = $tags->merge(
                DB::table('tags')
                    ->where('batchId', $batch->id)
                    ->whereIn('id', $chunk)
                    ->get()
            );
        }

        if ($tags->count() !== count($tagIds)) {
            return response()->json(['error' => 'Sebagian PIN tidak ditemukan pada batch ini.'], 404);
        }

        $allocatedByProject = [];
        $nonAllocatedCount = 0;
        $tagNumbers = [];
        $pins = [];
        foreach ($tags as $tag) {
            $proj = trim((string) ($tag->project ?? ''));
            if (($tag->status ?? '') !== 'Telah Digunakan' || $proj === '') {
                $nonAllocatedCount++;
            } else {
                $allocatedByProject[$proj] = ($allocatedByProject[$proj] ?? 0) + 1;
            }
            $tagNumbers[] = (string) $tag->tagNumber;
            if (!empty($tag->pin)) {
                $pins[] = (string) $tag->pin;
            }
        }

        if ($nonAllocatedCount > 0) {
            return response()->json([
                'error' => "{$nonAllocatedCount} PIN tidak sedang teralokasi ke proyek.",
            ], 422);
        }

        $projectChanges = [];
        foreach ($allocatedByProject as $projName => $removedQty) {
            $currentProjCount = (int) DB::table('tags')
                ->where('batchId', $batch->id)
                ->where('project', $projName)
                ->where('status', 'Telah Digunakan')
                ->count();
            $nextProjCount = max(0, $currentProjCount - $removedQty);
            $projectChanges[] = [
                'field' => "Proyek {$projName}",
                'old' => "{$currentProjCount} Tag",
                'new' => $nextProjCount > 0 ? "{$nextProjCount} Tag" : '0 Tag (dilepas semua)',
            ];
        }

        $deallocatedCount = count($tagIds);
        $samplePins = implode(', ', array_slice($pins ?: $tagNumbers, 0, 5)) . ($deallocatedCount > 5 ? ', ...' : '');
        $actorName = $this->actorLabel($request);
        $summary = ['total' => 0, 'available' => 0, 'used' => 0];

        DB::transaction(function () use (
            $batch, $tagIds, $deallocatedCount, $samplePins, $projectChanges, $reason, $actorName, &$summary
        ) {
            foreach (array_chunk($tagIds, 400) as $chunk) {
                DB::table('tags')
                    ->where('batchId', $batch->id)
                    ->where('status', 'Telah Digunakan')
                    ->whereIn('id', $chunk)
                    ->update([
                        'status' => 'Tersedia',
                        'project' => null,
                        'specs' => '-',
                        'codeType' => '-',
                        'warranty' => '-',
                        'warrantyStartDate' => null,
                        'warrantyEndDate' => null,
                        'warrantyDurationValue' => null,
                        'warrantyDurationUnit' => null,
                        'prodCode' => '-',
                        'note' => '-',
                        'allocatedAt' => null,
                    ]);
            }

            self::syncBatchProjectColumn($batch->id);

            $stats = DB::table('tags')
                ->where('batchId', $batch->id)
                ->selectRaw("COUNT(*) as total, SUM(CASE WHEN status = 'Tersedia' THEN 1 ELSE 0 END) as available, SUM(CASE WHEN status = 'Telah Digunakan' THEN 1 ELSE 0 END) as used")
                ->first();

            $summary = [
                'total' => (int) ($stats->total ?? 0),
                'available' => (int) ($stats->available ?? 0),
                'used' => (int) ($stats->used ?? 0),
            ];

            $auditReason = $reason !== ''
                ? "Lepas alokasi {$deallocatedCount} PIN: {$reason}"
                : "Lepas alokasi {$deallocatedCount} PIN ke status Tersedia";

            $auditChanges = array_merge(
                [[
                    'field' => 'PIN Dilepas ke Tersedia',
                    'old' => 'Teralokasi',
                    'new' => "{$deallocatedCount} PIN ({$samplePins})",
                ]],
                $projectChanges
            );

            DB::table('audit_logs')->insert([
                'id' => RbacService::nextAuditLogId(),
                'batchId' => $batch->batchId ?: $batch->id,
                'timestamp' => RbacService::formatIndonesianTimestamp(),
                'user' => $actorName,
                'reason' => mb_substr($auditReason, 0, 240),
                'changes' => json_encode($auditChanges, JSON_UNESCAPED_UNICODE),
            ]);
        });

        $authUser = $this->authUser($request);
        $notifDesc = "{$deallocatedCount} PIN ({$samplePins}) dilepas ke status Tersedia"
            . ($reason !== '' ? " · Alasan: {$reason}" : '.');
        NotificationService::createNotification([
            'type' => 'edit',
            'severity' => 'info',
            'audience' => 'brand_scope',
            'brandName' => $batch->brand,
            'actorUserId' => $authUser['id'] ?? null,
            'title' => "Pelepasan {$deallocatedCount} PIN · {$batch->batchId}",
            'subtitle' => "Oleh {$actorName}",
            'description' => $notifDesc,
            'entityType' => 'batch',
            'entityId' => $batch->batchId,
            'status' => 'edited',
            'dedupeKey' => "batch-dealloc-tags:{$batch->batchId}:" . sha1(implode(',', $tagIds)),
            'metadata' => [
                'user' => $actorName,
                'batchId' => $batch->batchId,
                'brand' => $batch->brand,
            ],
        ]);

        return response()->json([
            'success' => true,
            'deallocatedCount' => $deallocatedCount,
            'summary' => $summary,
        ]);
    }

    public function reassignTags(Request $request, string $id): JsonResponse
    {
        if (!$this->can($request, 'batches.allocate')) {
            return $this->deny($request);
        }

        $decodedId = urldecode($id);
        $batch = DB::table('batches')
            ->where('id', $decodedId)
            ->orWhere('batchId', $decodedId)
            ->first();
        if (!$batch) {
            return response()->json(['error' => 'Batch tidak ditemukan.'], 404);
        }
        if ($denied = RbacService::assertBrandAccess($this->brandScope($request), $batch->brand)) {
            return $denied;
        }
        if (!RbacService::isBrandB2B($batch->brand, $batch->isB2B)) {
            return response()->json(['error' => 'Operasi pindah proyek hanya berlaku untuk brand/batch B2B.'], 403);
        }
        if (($batch->status ?? '') === 'Disuspend') {
            return response()->json(['error' => 'Batch yang sedang disuspend tidak dapat memindahkan alokasi proyek.'], 403);
        }

        $rawIds = $request->input('tagIds');
        if (!is_array($rawIds) || count($rawIds) === 0) {
            return response()->json(['error' => 'Pilih minimal satu PIN teralokasi yang akan dipindahkan.'], 422);
        }
        if (count($rawIds) > 500) {
            return response()->json(['error' => 'Maksimal 500 PIN dapat dipindahkan dalam satu kali tindakan.'], 422);
        }

        $tagIds = array_values(array_unique(array_filter(array_map(
            fn ($v) => SecurityHardeningService::sanitizeStringInput((string) $v, 160),
            $rawIds
        ))));
        if (count($tagIds) === 0) {
            return response()->json(['error' => 'Daftar ID tag tidak valid.'], 422);
        }

        $b = $request->all();
        $rawTargetProject = SecurityHardeningService::sanitizeStringInput((string) ($b['targetProject'] ?? ''), 200);
        if ($rawTargetProject === '') {
            return response()->json(['error' => 'Nama proyek tujuan wajib diisi.'], 422);
        }
        $reason = SecurityHardeningService::sanitizeStringInput((string) ($b['reason'] ?? ''), 240);

        $tags = collect();
        foreach (array_chunk($tagIds, 400) as $chunk) {
            $tags = $tags->merge(
                DB::table('tags')
                    ->where('batchId', $batch->id)
                    ->whereIn('id', $chunk)
                    ->get()
            );
        }

        if ($tags->count() !== count($tagIds)) {
            return response()->json(['error' => 'Sebagian PIN tidak ditemukan pada batch ini.'], 404);
        }

        $nonAllocatedCount = 0;
        foreach ($tags as $tag) {
            $proj = trim((string) ($tag->project ?? ''));
            if (($tag->status ?? '') !== 'Telah Digunakan' || $proj === '') {
                $nonAllocatedCount++;
            }
        }
        if ($nonAllocatedCount > 0) {
            return response()->json([
                'error' => "{$nonAllocatedCount} PIN tidak sedang teralokasi ke proyek.",
            ], 422);
        }

        // Detect whether targetProject already exists in this batch (case-insensitive)
        $existingTargetTag = DB::table('tags')
            ->where('batchId', $batch->id)
            ->where('status', 'Telah Digunakan')
            ->whereNotNull('project')
            ->whereRaw('LOWER(project) = ?', [mb_strtolower($rawTargetProject, 'UTF-8')])
            ->first([
                'project',
                'specs',
                'codeType',
                'warranty',
                'warrantyStartDate',
                'warrantyEndDate',
                'warrantyDurationValue',
                'warrantyDurationUnit',
                'prodCode',
                'note',
            ]);

        $isExistingTarget = $existingTargetTag !== null;
        $resolvedTargetProject = $isExistingTarget
            ? trim((string) $existingTargetTag->project)
            : $rawTargetProject;

        // Filter tags that are actually moving (skip any already in targetProject)
        $movingTags = $tags->filter(
            fn ($tag) => mb_strtolower(trim((string) ($tag->project ?? '')), 'UTF-8') !== mb_strtolower($resolvedTargetProject, 'UTF-8')
        )->values();

        if ($movingTags->count() === 0) {
            return response()->json([
                'error' => "Seluruh PIN terpilih sudah berada di proyek \"{$resolvedTargetProject}\". Pilih proyek tujuan yang berbeda.",
            ], 422);
        }

        $skippedSameProjectCount = $tags->count() - $movingTags->count();
        $movingIds = $movingTags->pluck('id')->all();

        $allocatedAt = RbacService::formatIndonesianTimestamp();
        if ($isExistingTarget) {
            $updatePayload = [
                'status' => 'Telah Digunakan',
                'project' => $resolvedTargetProject,
                'specs' => trim((string) ($existingTargetTag->specs ?? '')) ?: '-',
                'codeType' => trim((string) ($existingTargetTag->codeType ?? '')) ?: '-',
                'warranty' => trim((string) ($existingTargetTag->warranty ?? '')) ?: '-',
                'warrantyStartDate' => $existingTargetTag->warrantyStartDate ?? null,
                'warrantyEndDate' => $existingTargetTag->warrantyEndDate ?? null,
                'warrantyDurationValue' => $existingTargetTag->warrantyDurationValue ?? null,
                'warrantyDurationUnit' => $existingTargetTag->warrantyDurationUnit ?? null,
                'prodCode' => trim((string) ($existingTargetTag->prodCode ?? '')) ?: '-',
                'note' => trim((string) ($existingTargetTag->note ?? '')) ?: '-',
                'allocatedAt' => $allocatedAt,
            ];
        } else {
            $safeSpecs = SecurityHardeningService::sanitizeStringInput($b['specs'] ?? '', 300);
            if ($safeSpecs === '') {
                return response()->json(['error' => 'Spesifikasi material wajib diisi untuk proyek baru.'], 422);
            }
            $warrantyResolved = WarrantyDateService::resolveFromRequest($b);
            if (!$warrantyResolved['valid']) {
                return response()->json(['error' => $warrantyResolved['error'] ?? 'Data garansi tidak valid.'], 422);
            }
            $updatePayload = [
                'status' => 'Telah Digunakan',
                'project' => $resolvedTargetProject,
                'specs' => $safeSpecs,
                'codeType' => SecurityHardeningService::sanitizeStringInput($b['codeType'] ?? '', 120) ?: '-',
                'warranty' => $warrantyResolved['warranty'],
                'warrantyStartDate' => $warrantyResolved['warrantyStartDate'],
                'warrantyEndDate' => $warrantyResolved['warrantyEndDate'],
                'warrantyDurationValue' => $warrantyResolved['warrantyDurationValue'],
                'warrantyDurationUnit' => $warrantyResolved['warrantyDurationUnit'],
                'prodCode' => SecurityHardeningService::sanitizeStringInput($b['prodCode'] ?? '', 120) ?: '-',
                'note' => SecurityHardeningService::sanitizeStringInput($b['note'] ?? '', 500) ?: '-',
                'allocatedAt' => $allocatedAt,
            ];
        }

        // Compute before -> after counts for source & target projects
        $movedBySource = [];
        foreach ($movingTags as $t) {
            $src = trim((string) ($t->project ?? ''));
            $movedBySource[$src] = ($movedBySource[$src] ?? 0) + 1;
        }

        $projectChanges = [];
        foreach ($movedBySource as $srcName => $removedQty) {
            $curCount = (int) DB::table('tags')
                ->where('batchId', $batch->id)
                ->where('status', 'Telah Digunakan')
                ->where('project', $srcName)
                ->count();
            $nextCount = max(0, $curCount - $removedQty);
            $projectChanges[] = [
                'field' => "Proyek {$srcName}",
                'old' => "{$curCount} Tag",
                'new' => $nextCount === 0 ? '0 Tag (Kosong)' : "{$nextCount} Tag",
            ];
        }

        $targetBeforeCount = $isExistingTarget
            ? (int) DB::table('tags')
                ->where('batchId', $batch->id)
                ->where('status', 'Telah Digunakan')
                ->where('project', $resolvedTargetProject)
                ->count()
            : 0;
        $movedCount = $movingTags->count();
        $targetAfterCount = $targetBeforeCount + $movedCount;

        $projectChanges[] = [
            'field' => "Proyek {$resolvedTargetProject}",
            'old' => $isExistingTarget ? "{$targetBeforeCount} Tag" : 'Proyek Baru (0 Tag)',
            'new' => "{$targetAfterCount} Tag",
        ];

        $pins = $movingTags->pluck('pin')->filter()->values()->all();
        $tagNumbers = $movingTags->pluck('tagNumber')->filter()->values()->all();
        $samplePins = implode(', ', array_slice($pins ?: $tagNumbers, 0, 5)) . ($movedCount > 5 ? ', ...' : '');
        $sourceSummary = implode(', ', array_keys($movedBySource));
        $actorName = $this->actorLabel($request);
        $summary = ['total' => 0, 'available' => 0, 'used' => 0];

        $runReassign = function () use (
            $batch,
            $movingIds,
            $updatePayload,
            $movedCount,
            $samplePins,
            $sourceSummary,
            $resolvedTargetProject,
            $projectChanges,
            $reason,
            $actorName,
            &$summary
        ) {
            DB::transaction(function () use (
                $batch,
                $movingIds,
                $updatePayload,
                $movedCount,
                $samplePins,
                $sourceSummary,
                $resolvedTargetProject,
                $projectChanges,
                $reason,
                $actorName,
                &$summary
            ) {
                foreach (array_chunk($movingIds, 400) as $chunk) {
                    DB::table('tags')
                        ->where('batchId', $batch->id)
                        ->where('status', 'Telah Digunakan')
                        ->whereIn('id', $chunk)
                        ->update($updatePayload);
                }

                self::syncBatchProjectColumn($batch->id);

                $stats = DB::table('tags')
                    ->where('batchId', $batch->id)
                    ->selectRaw("COUNT(*) as total, SUM(CASE WHEN status = 'Tersedia' THEN 1 ELSE 0 END) as available, SUM(CASE WHEN status = 'Telah Digunakan' THEN 1 ELSE 0 END) as used")
                    ->first();

                $summary = [
                    'total' => (int) ($stats->total ?? 0),
                    'available' => (int) ($stats->available ?? 0),
                    'used' => (int) ($stats->used ?? 0),
                ];

                $auditReason = $reason !== ''
                    ? "Pindah proyek {$movedCount} PIN ke {$resolvedTargetProject}: {$reason}"
                    : "Pindah proyek {$movedCount} PIN dari {$sourceSummary} ke {$resolvedTargetProject}";

                $auditChanges = array_merge(
                    [[
                        'field' => 'Pindah Proyek PIN',
                        'old' => $sourceSummary,
                        'new' => "{$resolvedTargetProject} ({$movedCount} PIN: {$samplePins})",
                    ]],
                    $projectChanges
                );

                DB::table('audit_logs')->insert([
                    'id' => RbacService::nextAuditLogId(),
                    'batchId' => $batch->batchId ?: $batch->id,
                    'timestamp' => RbacService::formatIndonesianTimestamp(),
                    'user' => $actorName,
                    'reason' => mb_substr($auditReason, 0, 240),
                    'changes' => json_encode($auditChanges, JSON_UNESCAPED_UNICODE),
                ]);
            });
        };

        try {
            \Illuminate\Support\Facades\Cache::lock("batch_reassign:{$batch->id}", 5)->block(3, $runReassign);
        } catch (\Throwable) {
            $runReassign();
        }

        $authUser = $this->authUser($request);
        $notifDesc = "{$movedCount} PIN ({$samplePins}) dipindahkan dari {$sourceSummary} ke \"{$resolvedTargetProject}\""
            . ($reason !== '' ? " · Alasan: {$reason}" : '.');
        NotificationService::createNotification([
            'type' => 'edit',
            'severity' => 'info',
            'audience' => 'brand_scope',
            'brandName' => $batch->brand,
            'actorUserId' => $authUser['id'] ?? null,
            'title' => "Pindah {$movedCount} PIN ke {$resolvedTargetProject} · {$batch->batchId}",
            'subtitle' => "Oleh {$actorName}",
            'description' => $notifDesc,
            'entityType' => 'batch',
            'entityId' => $batch->batchId,
            'status' => 'edited',
            'dedupeKey' => "batch-reassign-tags:{$batch->batchId}:" . sha1(implode(',', $movingIds) . '|' . $resolvedTargetProject . '|' . time()),
            'metadata' => [
                'user' => $actorName,
                'batchId' => $batch->batchId,
                'brand' => $batch->brand,
            ],
        ]);

        return response()->json([
            'success' => true,
            'mode' => $isExistingTarget ? 'existing' : 'new',
            'movedCount' => $movedCount,
            'skippedSameProjectCount' => $skippedSameProjectCount,
            'targetProject' => $resolvedTargetProject,
            'summary' => $summary,
        ]);
    }
}
