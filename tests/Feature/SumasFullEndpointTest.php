<?php

namespace Tests\Feature;

use Database\Seeders\SumasSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class SumasFullEndpointTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(SumasSeeder::class);
    }

    /**
     * @return array{cookie: string, csrf: string, user: array<string, mixed>}
     */
    private function loginAs(string $identifier, string $password): array
    {
        $res = $this->postJson('/api/auth/login', [
            'identifier' => $identifier,
            'password' => $password,
            'rememberMe' => true,
        ]);

        $res->assertStatus(200)
            ->assertJson(['success' => true]);

        $sessionCookie = $res->getCookie('sumas_session', false);
        $this->assertNotNull($sessionCookie, 'Expected sumas_session cookie on login');

        return [
            'cookie' => (string) $sessionCookie->getValue(),
            'csrf' => (string) $res->json('csrfToken'),
            'user' => (array) $res->json('user'),
        ];
    }

    /**
     * @param array{cookie: string, csrf: string} $auth
     */
    private function authedGet(array $auth, string $uri)
    {
        return $this->withCredentials()->withUnencryptedCookies([
            'sumas_session' => $auth['cookie'],
            'sumas_csrf' => $auth['csrf'],
        ])->getJson($uri);
    }

    /**
     * @param array{cookie: string, csrf: string} $auth
     * @param array<string, mixed> $payload
     */
    private function authedMutation(array $auth, string $method, string $uri, array $payload = [])
    {
        return $this->withCredentials()->withUnencryptedCookies([
            'sumas_session' => $auth['cookie'],
            'sumas_csrf' => $auth['csrf'],
        ])->withHeaders([
            'X-Requested-With' => 'XMLHttpRequest',
            'X-Sumas-CSRF' => $auth['csrf'],
        ])->json($method, $uri, $payload);
    }

    public function test_public_routes_and_qr_verification_pages(): void
    {
        $this->get('/up')->assertStatus(200);
        $this->get('/')->assertStatus(200);
        $this->getJson('/api/auth/me')->assertStatus(200)->assertJson(['authenticated' => false]);
        $this->getJson('/api/auth/demo-accounts')->assertStatus(200);
        $this->getJson('/api/does-not-exist')->assertStatus(404)->assertJson(['success' => false]);

        // Unregistered QR tag returns 404 HTML
        $this->get('/q/NON-EXISTENT-TAG-99999')
            ->assertStatus(404)
            ->assertSee('Tag Tidak Terdaftar');

        // Registered QR tag returns 200 HTML verification page
        $sampleTag = DB::table('tags')->first();
        $this->assertNotNull($sampleTag);
        $this->get('/q/' . rawurlencode($sampleTag->tagNumber))
            ->assertStatus(200);

        // Public QR verify endpoint
        $verifyRes = $this->postJson('/api/q/' . rawurlencode($sampleTag->tagNumber) . '/verify', [
            'gpsGranted' => false,
        ]);
        $verifyRes->assertStatus(200);
    }

    public function test_authentication_csrf_and_logout_lifecycle(): void
    {
        // Wrong password fails with 401
        $this->postJson('/api/auth/login', [
            'identifier' => 'kalinggajeandy3@gmail.com',
            'password' => 'wrong-password',
        ])->assertStatus(401)->assertJson(['success' => false]);

        // Protected route without session returns 401
        $this->getJson('/api/dashboard/stats')->assertStatus(401);

        // Valid login works
        $auth = $this->loginAs('kalinggajeandy3@gmail.com', 'SumasPass2026!');
        $this->assertSame('Super Admin', $auth['user']['role']);

        // /api/auth/me returns authenticated user
        $this->authedGet($auth, '/api/auth/me')
            ->assertStatus(200)
            ->assertJson([
                'authenticated' => true,
                'user' => ['email' => 'kalinggajeandy3@gmail.com'],
            ]);

        // Mutating request without CSRF header is blocked (403)
        $this->withCredentials()->withUnencryptedCookies([
            'sumas_session' => $auth['cookie'],
            'sumas_csrf' => $auth['csrf'],
        ])->postJson('/api/audit-logs', [
            'batchId' => 'TEST',
            'reason' => 'No CSRF',
        ])->assertStatus(403);

        // Logout invalidates session
        $this->authedMutation($auth, 'POST', '/api/auth/logout')
            ->assertStatus(200)
            ->assertJson(['success' => true]);

        $this->authedGet($auth, '/api/auth/me')
            ->assertStatus(200)
            ->assertJson(['authenticated' => false]);
    }

    public function test_admin_brand_sumas_isolation_and_rbac_restrictions(): void
    {
        $sumasAuth = $this->loginAs('budi.s@sumas.id', 'SumasPass2026!');
        $this->assertSame('Admin Brand', $sumasAuth['user']['role']);

        // Allowed read endpoints for Admin Brand
        $this->authedGet($sumasAuth, '/api/dashboard/stats')->assertStatus(200);
        $this->authedGet($sumasAuth, '/api/scans/stats')->assertStatus(200);
        $this->authedGet($sumasAuth, '/api/scans/activity')->assertStatus(200);
        $this->authedGet($sumasAuth, '/api/notifications')->assertStatus(200);

        // Brand isolation: Brands list only contains Sumas
        $brandsRes = $this->authedGet($sumasAuth, '/api/brands')->assertStatus(200);
        $brands = $brandsRes->json();
        $this->assertNotEmpty($brands);
        foreach ($brands as $b) {
            $this->assertSame('Sumas', $b['name'], 'Admin Brand Sumas should only see Sumas brand');
        }

        // Brand isolation: Products only belong to Sumas
        $productsRes = $this->authedGet($sumasAuth, '/api/products')->assertStatus(200);
        foreach ($productsRes->json() as $p) {
            $this->assertSame('Sumas', $p['brandName'], 'Admin Brand Sumas should only see Sumas products');
        }

        // Brand isolation: Batches only belong to Sumas
        $batchesRes = $this->authedGet($sumasAuth, '/api/batches')->assertStatus(200);
        foreach ($batchesRes->json() as $batch) {
            $this->assertSame('Sumas', $batch['brand'], 'Admin Brand Sumas should only see Sumas batches');
        }

        // Brand isolation: Scan locations only belong to Sumas
        $scansRes = $this->authedGet($sumasAuth, '/api/scans/locations')->assertStatus(200);
        foreach ($scansRes->json() as $scan) {
            $this->assertSame('Sumas', $scan['brand'], 'Admin Brand Sumas should only see Sumas scans');
        }

        // RBAC restrictions: Admin Brand calling GET /api/users only receives their own profile (never other users)
        $usersRes = $this->authedGet($sumasAuth, '/api/users')->assertStatus(200);
        $this->assertCount(1, $usersRes->json());
        $this->assertSame('budi.s@sumas.id', $usersRes->json('0.email'));

        // Admin Brand must be denied (403) on Super Admin-only endpoints
        $this->authedMutation($sumasAuth, 'POST', '/api/users', ['name' => 'Hacker', 'email' => 'h@x.id'])->assertStatus(403);
        $this->authedGet($sumasAuth, '/api/settings')->assertStatus(403);
        $this->authedGet($sumasAuth, '/api/settings/backup')->assertStatus(403);
        $this->authedMutation($sumasAuth, 'POST', '/api/brands', ['name' => 'Unauthorized Brand'])->assertStatus(403);
        $this->authedMutation($sumasAuth, 'POST', '/api/categories', ['name' => 'Unauthorized Cat', 'level' => 1])->assertStatus(403);
        $this->authedMutation($sumasAuth, 'PUT', '/api/rbac/permissions', ['Admin Brand' => ['dashboard.view']])->assertStatus(403);
    }

    public function test_super_admin_all_pages_read_endpoints(): void
    {
        $auth = $this->loginAs('kalinggajeandy3@gmail.com', 'SumasPass2026!');

        $readEndpoints = [
            '/api/dashboard/stats',
            '/api/scans/locations',
            '/api/scans/stats',
            '/api/scans/activity',
            '/api/batches',
            '/api/audit-logs',
            '/api/brands',
            '/api/categories',
            '/api/products',
            '/api/users',
            '/api/password-resets',
            '/api/notifications',
            '/api/settings',
            '/api/rbac/permissions',
            '/api/tag-layouts',
            '/api/auth/check-username?username=new_unique_user_99',
        ];

        foreach ($readEndpoints as $endpoint) {
            $this->authedGet($auth, $endpoint)
                ->assertStatus(200, "Failed GET {$endpoint}");
        }
    }

    public function test_super_admin_crud_brands_categories_products_batches_users_settings(): void
    {
        $auth = $this->loginAs('kalinggajeandy3@gmail.com', 'SumasPass2026!');

        // 1. Brand CRUD
        $brandCreate = $this->authedMutation($auth, 'POST', '/api/brands', [
            'name' => 'QA Test Brand',
            'ownerId' => 'u2',
            'category' => 'Skincare',
            'businessType' => 'Retail',
            'status' => 'Aktif',
            'description' => 'Brand uji otomatis',
        ])->assertSuccessful();
        $brandId = $brandCreate->json('brand.id') ?? $brandCreate->json('id');
        $this->assertNotEmpty($brandId);

        $this->authedMutation($auth, 'PUT', "/api/brands/{$brandId}", [
            'name' => 'QA Test Brand Updated',
            'status' => 'Aktif',
        ])->assertSuccessful();

        // 2. Category CRUD
        $catCreate = $this->authedMutation($auth, 'POST', '/api/categories', [
            'name' => 'QA Test Category',
            'level' => 1,
            'parentId' => null,
        ])->assertSuccessful();
        $catId = $catCreate->json('category.id') ?? $catCreate->json('id');
        $this->assertNotEmpty($catId);

        $this->authedMutation($auth, 'PUT', "/api/categories/{$catId}", [
            'name' => 'QA Test Category Updated',
        ])->assertSuccessful();

        $this->authedMutation($auth, 'PUT', "/api/categories/{$catId}/specs", [
            'specSchema' => [
                ['key' => 'volume', 'label' => 'Volume', 'type' => 'text', 'required' => false],
            ],
        ])->assertSuccessful();

        // 3. Product / SKU CRUD
        $prodCreate = $this->authedMutation($auth, 'POST', '/api/products', [
            'brandId' => $brandId,
            'brandName' => 'QA Test Brand Updated',
            'sku' => 'QA Serum Glow 30ml',
            'skuCode' => 'QA-SRM-030',
            'category' => 'QA Test Category Updated',
            'isB2B' => false,
            'description' => 'Produk uji otomatis',
        ])->assertSuccessful();
        $prodId = $prodCreate->json('product.id') ?? $prodCreate->json('id');
        $this->assertNotEmpty($prodId);

        $this->authedGet($auth, "/api/products/{$prodId}/relational")->assertStatus(200);
        $this->authedMutation($auth, 'PUT', "/api/products/{$prodId}", [
            'sku' => 'QA Serum Glow 50ml',
            'brandId' => $brandId,
            'brandName' => 'QA Test Brand Updated',
        ])->assertSuccessful();

        // 4. Batch & Tag Operations
        $batchCreate = $this->authedMutation($auth, 'POST', '/api/batches', [
            'batchId' => 'BATCH-QA-001',
            'brand' => 'QA Test Brand Updated',
            'sku' => 'QA Serum Glow 50ml',
            'qty' => 5,
            'pinLength' => 6,
            'isB2B' => true,
            'redirectUrl' => 'https://cek.sumas.id/',
            'qrType' => 'dynamic',
            'requirePin' => true,
            'enableGps' => true,
        ])->assertSuccessful();
        $batchId = $batchCreate->json('batch.id') ?? $batchCreate->json('id');
        $this->assertNotEmpty($batchId);

        $tagsRes = $this->authedGet($auth, "/api/batches/{$batchId}/tags")->assertStatus(200);
        $tags = $tagsRes->json('data') ?? $tagsRes->json('tags') ?? $tagsRes->json();
        $this->assertNotEmpty($tags);

        $this->authedGet($auth, "/api/batches/{$batchId}/summary")->assertStatus(200);
        $this->authedMutation($auth, 'PATCH', "/api/batches/{$batchId}/redirect-url", [
            'redirectUrl' => 'https://cek.maklonkosmetik.id/',
        ])->assertSuccessful();

        // 5. User CRUD
        $userCreate = $this->authedMutation($auth, 'POST', '/api/users', [
            'name' => 'QA Brand Admin',
            'username' => 'qa.brand.admin',
            'email' => 'qa.admin@sumas.id',
            'phone' => '081234567890',
            'role' => 'Admin Brand',
            'status' => 'Aktif',
            'password' => 'QaPassword2026!',
        ])->assertSuccessful();
        $userId = $userCreate->json('user.id') ?? $userCreate->json('id');
        $this->assertNotEmpty($userId);

        $this->authedMutation($auth, 'PUT', "/api/users/{$userId}", [
            'name' => 'QA Brand Admin Edited',
            'role' => 'Admin Brand',
            'status' => 'Aktif',
        ])->assertSuccessful();

        // 6. Settings & Backup
        $settings = $this->authedGet($auth, '/api/settings')->assertStatus(200)->json();
        $this->authedMutation($auth, 'PUT', '/api/settings', $settings)
            ->assertSuccessful()
            ->assertJson(['success' => true]);

        $this->authedGet($auth, '/api/settings/backup')->assertStatus(200);

        // 7. Cleanup created records
        $this->authedMutation($auth, 'DELETE', "/api/batches/{$batchId}")->assertSuccessful();
        $this->authedMutation($auth, 'DELETE', "/api/products/{$prodId}")->assertSuccessful();
        $this->authedMutation($auth, 'DELETE', "/api/categories/{$catId}")->assertSuccessful();
        $this->authedMutation($auth, 'DELETE', "/api/brands/{$brandId}")->assertSuccessful();
        $this->authedMutation($auth, 'DELETE', "/api/users/{$userId}")->assertSuccessful();
    }

    public function test_rapid_duplicate_audit_log_and_notification_are_deduplicated(): void
    {
        $auth = $this->loginAs('kalinggajeandy3@gmail.com', 'SumasPass2026!');
        $sampleBatch = DB::table('batches')->first();
        $this->assertNotNull($sampleBatch);

        $reason = 'Membatalkan alokasi proyek: PIK 2 Central Market';
        $changes = [
            ['field' => 'Alokasi Proyek', 'old' => 'PIK 2 Central Market', 'new' => 'Tersedia Kembali'],
        ];

        $beforeLogs = DB::table('audit_logs')
            ->where('batchId', $sampleBatch->batchId)
            ->where('reason', $reason)
            ->count();
        $expectedNotifTitle = "Pembatalan Alokasi: {$sampleBatch->batchId}";
        $beforeNotifs = DB::table('notifications')
            ->where('title', $expectedNotifTitle)
            ->count();

        // Simulate user rapidly clicking 10x on a slow connection with a client clock skewed 1 hour behind server
        $skewedClientId = (time() - 3600) * 1000;
        for ($i = 0; $i < 10; $i++) {
            $this->authedMutation($auth, 'POST', '/api/audit-logs', [
                'id' => $skewedClientId + $i,
                'batchId' => $sampleBatch->batchId,
                'reason' => $reason,
                'changes' => $changes,
            ])->assertSuccessful();
        }

        $afterLogs = DB::table('audit_logs')
            ->where('batchId', $sampleBatch->batchId)
            ->where('reason', $reason)
            ->count();
        $createdNotif = DB::table('notifications')
            ->where('title', $expectedNotifTitle)
            ->orderByDesc('createdAtTs')
            ->first();
        $afterNotifs = DB::table('notifications')
            ->where('title', $expectedNotifTitle)
            ->count();

        $this->assertSame($beforeLogs + 1, $afterLogs, 'Rapid 10x clicks must only create 1 audit log even with client clock skew');
        $this->assertSame($beforeNotifs + 1, $afterNotifs, 'Rapid 10x clicks must only create 1 notification');
        $this->assertNotNull($createdNotif);
        $this->assertStringContainsString('Kalingga Jeandy', (string) $createdNotif->subtitle);
        $this->assertSame($reason, (string) $createdNotif->description);
        $this->assertTrue(
            DB::table('read_notifications')
                ->where('userId', $auth['user']['id'])
                ->where('notificationId', $createdNotif->id)
                ->exists(),
            'Actor should have their own action notification auto-marked as read'
        );

        // Verify double allocate & double deallocate are idempotent
        $b2bBatch = DB::table('batches')->where('isB2B', 1)->first();
        $this->assertNotNull($b2bBatch);
        $availTags = DB::table('tags')
            ->where('batchId', $b2bBatch->id)
            ->where('status', 'Tersedia')
            ->limit(2)
            ->pluck('id')
            ->all();
        $this->assertNotEmpty($availTags);

        $alloc1 = $this->authedMutation($auth, 'POST', "/api/batches/{$b2bBatch->id}/allocate", [
            'tagIds' => $availTags,
            'project' => 'QA Idempotent Project',
            'specs' => 'Phenolic',
        ])->assertSuccessful();
        $this->assertSame(count($availTags), $alloc1->json('allocatedCount'));

        $alloc2 = $this->authedMutation($auth, 'POST', "/api/batches/{$b2bBatch->id}/allocate", [
            'tagIds' => $availTags,
            'project' => 'QA Idempotent Project',
            'specs' => 'Phenolic',
        ])->assertSuccessful();
        $this->assertSame(0, $alloc2->json('allocatedCount'), 'Duplicate allocate must affect 0 tags');

        $dealloc1 = $this->authedMutation($auth, 'POST', "/api/batches/{$b2bBatch->id}/deallocate", [
            'project' => 'QA Idempotent Project',
        ])->assertSuccessful();
        $this->assertSame(count($availTags), $dealloc1->json('deallocatedCount'));

        $dealloc2 = $this->authedMutation($auth, 'POST', "/api/batches/{$b2bBatch->id}/deallocate", [
            'project' => 'QA Idempotent Project',
        ])->assertSuccessful();
        $this->assertSame(0, $dealloc2->json('deallocatedCount'), 'Duplicate deallocate must affect 0 tags');
    }

    public function test_project_allocations_are_sorted_newest_to_oldest(): void
    {
        $auth = $this->loginAs('kalinggajeandy3@gmail.com', 'SumasPass2026!');

        $batchCreate = $this->authedMutation($auth, 'POST', '/api/batches', [
            'batchId' => 'BATCH-SORT-001',
            'brand' => 'Sumas',
            'sku' => 'Partisi Cubicle',
            'qty' => 3,
            'pinLength' => 6,
            'isB2B' => true,
        ])->assertSuccessful();
        $batchId = $batchCreate->json('batch.id') ?? $batchCreate->json('id');

        $tagIds = DB::table('tags')->where('batchId', $batchId)->pluck('id')->all();
        $this->assertCount(3, $tagIds);

        // Assign 3 projects across Okt, Nov, and Des (string order would fail without date parsing!)
        DB::table('tags')->where('id', $tagIds[0])->update([
            'status' => 'Telah Digunakan',
            'project' => 'Zeta Oldest',
            'allocatedAt' => '29 Okt 2026, 10.20 WIB',
        ]);
        DB::table('tags')->where('id', $tagIds[1])->update([
            'status' => 'Telah Digunakan',
            'project' => 'Alpha Newest',
            'allocatedAt' => '02 Des 2026, 08.15 WIB',
        ]);
        DB::table('tags')->where('id', $tagIds[2])->update([
            'status' => 'Telah Digunakan',
            'project' => 'Middle Project',
            'allocatedAt' => '25 Nov 2026, 14.36 WIB',
        ]);

        $summary = $this->authedGet($auth, "/api/batches/{$batchId}/summary")->assertStatus(200);
        $names = array_column($summary->json('projects'), 'name');

        $this->assertSame(['Alpha Newest', 'Middle Project', 'Zeta Oldest'], $names);
    }

    public function test_android_chrome_user_agent_and_raw_device_info_parsing(): void
    {
        $chromeAndroidUa = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
        $parsed = \App\Services\SecurityPolicyService::parseDeviceAndBrowser($chromeAndroidUa);

        $this->assertSame('Android Mobile', $parsed['device']);
        $this->assertSame('Google Chrome', $parsed['browser']);
    }

    public function test_scan_activities_table_updates_dynamically_on_new_scan(): void
    {
        $beforeSum = (int) DB::table('scan_activities')->where('rangeType', '12m')->sum('scans');
        $this->assertGreaterThan(0, DB::table('scan_activities')->count());

        $sampleTag = DB::table('tags')->first();
        $this->assertNotNull($sampleTag);

        $this->postJson('/api/q/' . rawurlencode($sampleTag->tagNumber) . '/verify', [
            'gpsGranted' => true,
            'lat' => -7.2575,
            'lng' => 112.7521,
            'accuracyMeters' => 15,
        ])->assertSuccessful();

        $afterSum = (int) DB::table('scan_activities')->where('rangeType', '12m')->sum('scans');
        $this->assertGreaterThan($beforeSum, $afterSum, 'scan_activities table must reflect newly recorded scan dynamically');
    }

    public function test_unregistered_or_random_pin_is_never_recorded_in_scan_points(): void
    {
        $beforePoints = DB::table('scan_points')->count();
        $beforeNotifs = DB::table('notifications')->count();

        // 1. Random PIN sent to /api/scans/record must be rejected (404) and NOT saved
        $this->postJson('/api/scans/record', [
            'pin' => 'RANDOM999XYZ',
            'gpsGranted' => false,
        ])->assertStatus(404)->assertJson([
            'success' => false,
            'recorded' => false,
        ]);

        // 2. Random tagNumber sent to /api/scans/record must be rejected (404) and NOT saved
        $this->postJson('/api/scans/record', [
            'tagNumber' => 'FAKE-TAG-999999',
            'pin' => 'FAKEPIN1',
            'gpsGranted' => false,
        ])->assertStatus(404)->assertJson([
            'success' => false,
            'recorded' => false,
        ]);

        // 3. Registered tag paired with a wrong/random PIN must be rejected on both GET /q and POST /api/scans/record
        $sampleTag = DB::table('tags')->first();
        $this->assertNotNull($sampleTag);

        $this->get('/q/' . rawurlencode($sampleTag->tagNumber) . '?pin=WRONGRND')
            ->assertStatus(404)
            ->assertSee('Tag Tidak Terdaftar');

        $this->postJson('/api/scans/record', [
            'tagNumber' => $sampleTag->tagNumber,
            'pin' => 'WRONGRND',
            'gpsGranted' => false,
        ])->assertStatus(404)->assertJson([
            'success' => false,
            'recorded' => false,
        ]);

        $this->assertSame($beforePoints, DB::table('scan_points')->count(), 'Unregistered/random PIN must not insert rows into scan_points');
        $this->assertSame($beforeNotifs, DB::table('notifications')->count(), 'Unregistered/random PIN must not create notifications');
    }

    public function test_distinct_qr_scans_in_flexible_mode_record_separate_rows_with_iso_timestamps(): void
    {
        $batch = DB::table('batches')->first();
        $this->assertNotNull($batch);

        // Put batch in flexible mode (enableGps = 0)
        DB::table('batches')->where('id', $batch->id)->update(['enableGps' => 0]);

        $tags = DB::table('tags')
            ->where('batchId', $batch->id)
            ->whereNotIn('tagNumber', DB::table('scan_points')->pluck('latestTagId')->filter()->all())
            ->limit(2)
            ->get();
        $this->assertCount(2, $tags);

        // Scan QR #1
        $this->get('/q/' . rawurlencode($tags[0]->tagNumber))
            ->assertStatus(302);

        // Scan QR #2 (different tag & PIN)
        $this->get('/q/' . rawurlencode($tags[1]->tagNumber))
            ->assertStatus(302);

        $row1 = DB::table('scan_points')->where('latestTagId', $tags[0]->tagNumber)->first();
        $row2 = DB::table('scan_points')->where('latestTagId', $tags[1]->tagNumber)->first();

        $this->assertNotNull($row1);
        $this->assertNotNull($row2);
        $this->assertNotSame($row1->id, $row2->id);
        $this->assertSame(1, (int) $row1->totalScans);
        $this->assertSame(1, (int) $row2->totalScans);
        $this->assertSame('valid', $row1->status);
        $this->assertSame('valid', $row2->status);
        $this->assertMatchesRegularExpression('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/', (string) $row1->createdAt);
        $this->assertMatchesRegularExpression('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/', (string) $row2->createdAt);

        $hist1 = json_decode((string) $row1->scanHistory, true);
        $hist2 = json_decode((string) $row2->scanHistory, true);
        $this->assertNotEmpty($hist1[0]['scannedAtIso'] ?? null);
        $this->assertNotEmpty($hist2[0]['scannedAtIso'] ?? null);
    }

    public function test_today_scans_resets_across_wib_calendar_days_for_same_tag(): void
    {
        $settings = \App\Services\SecurityPolicyService::defaultSystemSettings();
        $yesterdayIso = '2026-11-28T03:00:00Z'; // 2026-11-28 10:00 WIB
        $todayMorningMs = strtotime('2026-11-29T03:00:00Z') * 1000; // 2026-11-29 10:00 WIB
        $todayLaterMs = strtotime('2026-11-29T04:00:00Z') * 1000;   // 2026-11-29 11:00 WIB

        $yesterdayHistory = [[
            'scanNumber' => 1,
            'scannedAt' => '28 Nov 2026, 10.00 WIB',
            'scannedAtIso' => $yesterdayIso,
            'city' => 'Jakarta',
            'province' => 'DKI Jakarta',
            'lat' => -6.2088,
            'lng' => 106.8456,
            'ipAddress' => '180.252.10.1',
            'device' => 'iPhone (iOS)',
            'status' => 'valid',
        ]];

        // Re-scan on a NEW calendar day (WIB): totalScans = 2, todayScans resets to 1
        $evalNewDay = \App\Services\SecurityPolicyService::evaluateScanAgainstPolicy([
            'settings' => $settings,
            'nowMs' => $todayMorningMs,
            'existingTotalScans' => 1,
            'existingTodayScans' => 1,
            'existingHistory' => $yesterdayHistory,
            'gpsGranted' => false,
            'ipAddress' => '180.252.10.1',
            'userAgent' => 'Mozilla/5.0 (iPhone)',
        ]);
        $this->assertSame(2, $evalNewDay['newTotalScans']);
        $this->assertSame(1, $evalNewDay['newTodayScans']);

        // Re-scan 1 hour later on the SAME calendar day (WIB): totalScans = 3, todayScans = 2
        $evalSameDay = \App\Services\SecurityPolicyService::evaluateScanAgainstPolicy([
            'settings' => $settings,
            'nowMs' => $todayLaterMs,
            'existingTotalScans' => $evalNewDay['newTotalScans'],
            'existingTodayScans' => $evalNewDay['newTodayScans'],
            'existingHistory' => array_merge([$evalNewDay['historyEntry']], $yesterdayHistory),
            'gpsGranted' => false,
            'ipAddress' => '180.252.10.1',
            'userAgent' => 'Mozilla/5.0 (iPhone)',
        ]);
        $this->assertSame(3, $evalSameDay['newTotalScans']);
        $this->assertSame(2, $evalSameDay['newTodayScans']);
    }

    public function test_project_attributes_crud_persistence(): void
    {
        $this->getJson('/api/project-attributes')->assertStatus(401);

        $auth = $this->loginAs('budi.s@sumas.id', 'SumasPass2026!');

        $initial = $this->authedGet($auth, '/api/project-attributes')
            ->assertStatus(200)
            ->json();
        $this->assertSame([], $initial['materialSpecs']);
        $this->assertSame([], $initial['warranties']);

        $updated = $this->authedMutation($auth, 'PUT', '/api/project-attributes', [
            'materialSpecs' => ['Phenolic Board 18mm Custom', 'phenolic board 18mm custom', 'Acrylic Solid 10mm'],
            'warranties' => [
                ['label' => '5 Tahun Garansi Resmi', 'durationValue' => 5, 'durationUnit' => 'years'],
                ['label' => '5 Tahun Garansi Resmi', 'durationValue' => 99, 'durationUnit' => 'days'],
                ['label' => '6 Bulan Pemasangan', 'durationValue' => 6, 'durationUnit' => 'months'],
            ],
        ])->assertStatus(200)->json();

        $this->assertTrue($updated['success']);
        $this->assertSame(['Phenolic Board 18mm Custom', 'Acrylic Solid 10mm'], $updated['materialSpecs']);
        $this->assertSame([
            ['label' => '5 Tahun Garansi Resmi', 'durationValue' => 5, 'durationUnit' => 'years'],
            ['label' => '6 Bulan Pemasangan', 'durationValue' => 6, 'durationUnit' => 'months'],
        ], $updated['warranties']);

        $reloaded = $this->authedGet($auth, '/api/project-attributes')
            ->assertStatus(200)
            ->json();
        $this->assertSame(['Phenolic Board 18mm Custom', 'Acrylic Solid 10mm'], $reloaded['materialSpecs']);
        $this->assertSame([
            ['label' => '5 Tahun Garansi Resmi', 'durationValue' => 5, 'durationUnit' => 'years'],
            ['label' => '6 Bulan Pemasangan', 'durationValue' => 6, 'durationUnit' => 'months'],
        ], $reloaded['warranties']);
    }

    public function test_warranty_calendar_deterministic_math_and_allocation_validation(): void
    {
        // Leap year & month-end clamping checks
        $this->assertSame('2029-02-28', \App\Services\WarrantyDateService::calculateEndDate('2028-02-29', 1, 'years'));
        $this->assertSame('2032-02-29', \App\Services\WarrantyDateService::calculateEndDate('2028-02-29', 4, 'years'));
        $this->assertSame('2026-02-28', \App\Services\WarrantyDateService::calculateEndDate('2026-01-31', 1, 'months'));
        $this->assertSame('2028-02-29', \App\Services\WarrantyDateService::calculateEndDate('2028-01-31', 1, 'months'));
        $this->assertSame('2027-01-02', \App\Services\WarrantyDateService::calculateEndDate('2026-12-03', 30, 'days'));
        $this->assertNull(\App\Services\WarrantyDateService::calculateEndDate('2026-02-30', 1, 'years'));

        $auth = $this->loginAs('budi.s@sumas.id', 'SumasPass2026!');

        $b2bBatch = DB::table('batches')->where('brand', 'Sumas')->where('isB2B', 1)->first();
        $this->assertNotNull($b2bBatch);
        $availableTag = DB::table('tags')->where('batchId', $b2bBatch->id)->where('status', 'Tersedia')->first();
        $this->assertNotNull($availableTag);

        // Reject invalid calendar date (Feb 30)
        $this->authedMutation($auth, 'POST', '/api/batches/' . $b2bBatch->id . '/allocate', [
            'tagIds' => [$availableTag->id],
            'project' => 'RS Test Invalid Date',
            'specs' => 'Phenolic 12mm',
            'warranty' => '1 Tahun',
            'warrantyStartDate' => '2026-02-30',
            'warrantyDurationValue' => 1,
            'warrantyDurationUnit' => 'years',
        ])->assertStatus(422);

        // Reject start date without explicit duration unit/value
        $this->authedMutation($auth, 'POST', '/api/batches/' . $b2bBatch->id . '/allocate', [
            'tagIds' => [$availableTag->id],
            'project' => 'RS Test Missing Duration',
            'specs' => 'Phenolic 12mm',
            'warranty' => 'Garansi Bebas',
            'warrantyStartDate' => '2026-12-03',
        ])->assertStatus(422);

        // Valid allocation calculates authoritative warrantyEndDate on server
        $allocRes = $this->authedMutation($auth, 'POST', '/api/batches/' . $b2bBatch->id . '/allocate', [
            'tagIds' => [$availableTag->id],
            'project' => 'RS Test Garansi Resmi',
            'specs' => 'Phenolic 12mm',
            'warranty' => '1 Tahun Garansi Resmi',
            'warrantyStartDate' => '2028-02-29',
            'warrantyDurationValue' => 1,
            'warrantyDurationUnit' => 'years',
        ])->assertStatus(200)->json();

        $this->assertSame('2028-02-29', $allocRes['warrantyStartDate']);
        $this->assertSame('2029-02-28', $allocRes['warrantyEndDate']);

        $summaryRes = $this->authedGet($auth, '/api/batches/' . $b2bBatch->id . '/summary')
            ->assertStatus(200)
            ->json();
        $projRow = collect($summaryRes['projects'] ?? [])->firstWhere('name', 'RS Test Garansi Resmi');
        $this->assertNotNull($projRow);
        $this->assertSame('2028-02-29', $projRow['warrantyStartDate']);
        $this->assertSame('2029-02-28', $projRow['warrantyEndDate']);
        $this->assertSame(1, $projRow['warrantyDurationValue']);
        $this->assertSame('years', $projRow['warrantyDurationUnit']);

        // Deallocate clears warranty dates cleanly
        $this->authedMutation($auth, 'POST', '/api/batches/' . $b2bBatch->id . '/deallocate', [
            'project' => 'RS Test Garansi Resmi',
        ])->assertStatus(200);

        $clearedTag = DB::table('tags')->where('id', $availableTag->id)->first();
        $this->assertNull($clearedTag->warrantyStartDate);
        $this->assertNull($clearedTag->warrantyEndDate);
    }

    public function test_scan_activity_custom_date_and_range_aggregation(): void
    {
        $auth = $this->loginAs('budi.s@sumas.id', 'SumasPass2026!');

        $syntheticPoints = [
            [
                'brand' => 'Sumas',
                'totalScans' => 3,
                'status' => 'valid',
                'createdAt' => '2026-11-10T09:15:00+07:00',
                'scanHistory' => json_encode([
                    ['scannedAtIso' => '2026-11-10T09:15:00+07:00', 'status' => 'valid'],
                    ['scannedAtIso' => '2026-11-10T14:40:00+07:00', 'status' => 'suspicious'],
                    ['scannedAtIso' => '2026-11-12T10:05:00+07:00', 'status' => 'valid'],
                ]),
            ],
        ];

        // 1. Single date returns 24 hourly WIB buckets
        $hourly = \App\Services\SecurityPolicyService::aggregateScanActivityFromPoints(
            $syntheticPoints,
            'custom',
            null,
            '2026-11-10',
            '2026-11-10'
        );
        $this->assertCount(24, $hourly);
        $this->assertSame('custom_hourly', $hourly[0]['rangeType']);
        $this->assertSame(1, $hourly[9]['scans']);
        $this->assertSame(1, $hourly[9]['valid']);
        $this->assertSame(1, $hourly[14]['scans']);
        $this->assertSame(0, $hourly[14]['valid']);

        // 2. Short custom date range (with reversed dates) returns daily buckets
        $daily = \App\Services\SecurityPolicyService::aggregateScanActivityFromPoints(
            $syntheticPoints,
            'custom',
            null,
            '2026-11-12',
            '2026-11-10'
        );
        $this->assertCount(3, $daily);
        $this->assertSame('custom_daily', $daily[0]['rangeType']);
        $this->assertSame(2, $daily[0]['scans']);
        $this->assertSame(0, $daily[1]['scans']);
        $this->assertSame(1, $daily[2]['scans']);

        // 3. Weekly (>45d) & Monthly (>180d) adaptive buckets
        $weekly = \App\Services\SecurityPolicyService::aggregateScanActivityFromPoints(
            $syntheticPoints,
            'custom',
            null,
            '2026-10-01',
            '2026-11-30'
        );
        $this->assertSame('custom_weekly', $weekly[0]['rangeType']);
        $this->assertSame(3, array_sum(array_column($weekly, 'scans')));

        $monthly = \App\Services\SecurityPolicyService::aggregateScanActivityFromPoints(
            $syntheticPoints,
            'custom',
            null,
            '2026-01-01',
            '2026-12-31'
        );
        $this->assertCount(12, $monthly);
        $this->assertSame('custom_monthly', $monthly[0]['rangeType']);
        $this->assertSame(3, $monthly[10]['scans']); // Nov 2026 (index 10)

        // 4. API endpoint integration check
        $res = $this->authedGet($auth, '/api/scans/activity?range=custom&startDate=2026-12-01&endDate=2026-12-03');
        $res->assertStatus(200);
        $payload = $res->json();
        $this->assertIsArray($payload);
        $this->assertCount(3, $payload);
        $this->assertSame('custom_daily', $payload[0]['rangeType']);
    }

    public function test_safe_pin_deletion_and_trash_restore(): void
    {
        $brandAdminAuth = $this->loginAs('budi.s@sumas.id', 'SumasPass2026!');
        $auth = $this->loginAs('kalinggajeandy3@gmail.com', 'SumasPass2026!');

        $batch = DB::table('batches')->where('brand', 'Sumas')->where('isB2B', 1)->first();
        $this->assertNotNull($batch);

        $availableTags = DB::table('tags')
            ->where('batchId', $batch->id)
            ->where('status', 'Tersedia')
            ->limit(3)
            ->get();
        $this->assertCount(3, $availableTags);

        // 0. RBAC: account without batches.delete is blocked with 403
        $this->authedMutation($brandAdminAuth, 'POST', '/api/batches/' . $batch->id . '/tags/delete', [
            'tagIds' => [$availableTags[0]->id],
        ])->assertStatus(403);

        $allocatedTag = DB::table('tags')
            ->where('batchId', $batch->id)
            ->where('status', 'Telah Digunakan')
            ->first();

        // 1. Refuse deleting allocated/used tags
        if ($allocatedTag) {
            $this->authedMutation($auth, 'POST', '/api/batches/' . $batch->id . '/tags/delete', [
                'tagIds' => [$allocatedTag->id],
                'reason' => 'Should fail allocated',
            ])->assertStatus(422);
        }

        // 2. Refuse deleting tag with recorded field scan history
        $scannedTag = $availableTags[0];
        DB::table('scan_points')->insert([
            'id' => 'scan-guard-' . uniqid(),
            'city' => 'Jakarta',
            'province' => 'DKI Jakarta',
            'venue' => 'Toko Test',
            'lat' => -6.2,
            'lng' => 106.8,
            'totalScans' => 1,
            'todayScans' => 1,
            'brand' => $batch->brand,
            'productType' => $batch->sku,
            'batchId' => $batch->batchId,
            'latestTagId' => $scannedTag->tagNumber,
            'pin' => $scannedTag->pin,
            'latestTime' => '03 Des 2026, 16:00 WIB',
            'isB2B' => 1,
            'status' => 'valid',
            'anomalyReason' => 'Scan normal.',
            'deviceInfo' => 'Test Browser',
            'scanHistory' => json_encode([]),
            'createdAt' => gmdate('Y-m-d\TH:i:s\Z'),
        ]);

        $this->authedMutation($auth, 'POST', '/api/batches/' . $batch->id . '/tags/delete', [
            'tagIds' => [$scannedTag->id],
        ])->assertStatus(422);

        // 3. Delete two clean unused PINs -> moved safely to 30-day Trash & qty synced
        $initialQty = DB::table('tags')->where('batchId', $batch->id)->count();
        $deleteTargets = [$availableTags[1], $availableTags[2]];
        $delRes = $this->authedMutation($auth, 'POST', '/api/batches/' . $batch->id . '/tags/delete', [
            'tagIds' => [$deleteTargets[0]->id, $deleteTargets[1]->id],
            'reason' => 'Rusak cetak fisik',
        ])->assertStatus(200)->json();

        $this->assertTrue($delRes['success']);
        $this->assertTrue($delRes['trashed']);
        $this->assertSame(2, $delRes['deletedCount']);
        $this->assertSame($initialQty - 2, $delRes['remainingQty']);
        $this->assertSame($initialQty - 2, (int) DB::table('batches')->where('id', $batch->id)->value('qty'));

        // Sumas Brand Admin receives unread notification with batchId populated for "Lihat riwayat"
        $brandAdminNotifs = $this->authedGet($brandAdminAuth, '/api/notifications?category=edit')
            ->assertStatus(200)
            ->json('notifications');
        $deleteNotif = collect($brandAdminNotifs)->firstWhere('sourceId', $batch->batchId);
        $this->assertNotNull($deleteNotif);
        $this->assertSame($batch->batchId, $deleteNotif['batchId']);
        $this->assertFalse((bool) ($deleteNotif['isRead'] ?? true));

        // Super Admin actor sees the notification auto-marked as read
        $superNotifs = $this->authedGet($auth, '/api/notifications?category=edit')
            ->assertStatus(200)
            ->json('notifications');
        $superDeleteNotif = collect($superNotifs)->firstWhere('id', $deleteNotif['id']);
        $this->assertNotNull($superDeleteNotif);
        $this->assertTrue((bool) ($superDeleteNotif['isRead'] ?? false));

        // Trashed PIN must be rejected on public scan verification immediately
        $this->postJson('/api/scans/record', [
            'tagNumber' => $deleteTargets[0]->tagNumber,
            'pin' => $deleteTargets[0]->pin,
        ])->assertStatus(404);

        // Trash listing contains the bundled 'tag' entry
        $trashRes = $this->authedGet($auth, '/api/trash?type=tag')->assertStatus(200)->json();
        $trashRow = collect($trashRes['items'] ?? [])->firstWhere('id', $delRes['trashId']);
        $this->assertNotNull($trashRow);
        $this->assertSame('tag', $trashRow['entityType']);
        $this->assertSame(2, $trashRow['itemCount']);

        // 4. Restore from Trash puts PINs back & recalculates batch qty
        $restoreRes = $this->authedMutation($auth, 'POST', '/api/trash/' . $delRes['trashId'] . '/restore')
            ->assertStatus(200)
            ->json();
        $this->assertTrue($restoreRes['success']);
        $this->assertSame(2, $restoreRes['restoredCount']);
        $this->assertSame($initialQty, (int) DB::table('batches')->where('id', $batch->id)->value('qty'));
        $this->assertNotNull(DB::table('tags')->where('id', $deleteTargets[0]->id)->first());
        $this->assertNotNull(DB::table('tags')->where('id', $deleteTargets[1]->id)->first());

        // 5. Per-PIN deallocate returns an allocated B2B tag back to Tersedia without wiping the whole project
        $allocBatchTags = [$deleteTargets[0]->id, $deleteTargets[1]->id];
        $this->authedMutation($auth, 'POST', '/api/batches/' . $batch->id . '/allocate', [
            'tagIds' => $allocBatchTags,
            'project' => 'Proyek Uji Per-PIN',
            'specs' => 'Phenolic 12mm',
            'warranty' => 'Garansi Uji',
        ])->assertStatus(200);

        $deallocOne = $this->authedMutation($auth, 'POST', '/api/batches/' . $batch->id . '/tags/deallocate', [
            'tagIds' => [$deleteTargets[0]->id],
            'reason' => 'Revisi alokasi 1 unit',
        ])->assertStatus(200)->json();
        $this->assertTrue($deallocOne['success']);
        $this->assertSame(1, $deallocOne['deallocatedCount']);

        $releasedRow = DB::table('tags')->where('id', $deleteTargets[0]->id)->first();
        $keptRow = DB::table('tags')->where('id', $deleteTargets[1]->id)->first();
        $this->assertSame('Tersedia', $releasedRow->status);
        $this->assertNull($releasedRow->project);
        $this->assertSame('Telah Digunakan', $keptRow->status);
        $this->assertSame('Proyek Uji Per-PIN', $keptRow->project);

        // 6. Allocated release+delete moves remaining allocated tag to Trash cleanly as Tersedia & updates project count
        $delAllocRes = $this->authedMutation($auth, 'POST', '/api/batches/' . $batch->id . '/tags/delete', [
            'tagIds' => [$deleteTargets[1]->id],
            'reason' => 'Rusak di proyek',
            'allowAllocatedRelease' => true,
        ])->assertStatus(200)->json();
        $this->assertTrue($delAllocRes['success']);
        $this->assertSame(1, $delAllocRes['deletedCount']);
        $this->assertSame($initialQty - 1, $delAllocRes['remainingQty']);
        $this->assertSame(
            0,
            DB::table('tags')->where('batchId', $batch->id)->where('project', 'Proyek Uji Per-PIN')->count()
        );

        // Restoring the released-and-deleted PIN brings it back safely as Tersedia (unallocated)
        $this->authedMutation($auth, 'POST', '/api/trash/' . $delAllocRes['trashId'] . '/restore')
            ->assertStatus(200);
        $restoredCleanTag = DB::table('tags')->where('id', $deleteTargets[1]->id)->first();
        $this->assertNotNull($restoredCleanTag);
        $this->assertSame('Tersedia', $restoredCleanTag->status);
        $this->assertNull($restoredCleanTag->project);
        $this->assertSame($initialQty, (int) DB::table('batches')->where('id', $batch->id)->value('qty'));

        // Audit logs created by deleteTags, deallocateTags, and Trash restore must have monotonic IDs & old/new keys
        $logsRes = $this->authedGet($auth, '/api/audit-logs')->assertStatus(200)->json();
        $batchLogs = array_values(array_filter($logsRes, fn ($l) => ($l['batchId'] ?? '') === $batch->batchId));
        $this->assertGreaterThanOrEqual(4, count($batchLogs));
        $this->assertStringContainsString('Pemulihan', (string) ($batchLogs[0]['reason'] ?? ''));
        $this->assertArrayHasKey('old', $batchLogs[0]['changes'][0] ?? []);
        $this->assertArrayHasKey('new', $batchLogs[0]['changes'][0] ?? []);
        $this->assertArrayNotHasKey('oldValue', $batchLogs[0]['changes'][0] ?? []);
    }

    public function test_batch_summary_project_tag_numbers_and_backup_restore_system_settings(): void
    {
        $auth = $this->loginAs('kalinggajeandy3@gmail.com', 'SumasPass2026!');

        $batch = DB::table('batches')->where('isB2B', 1)->first();
        $this->assertNotNull($batch);

        $summary = $this->authedGet($auth, '/api/batches/' . $batch->id . '/summary')
            ->assertStatus(200)
            ->json();

        $this->assertNotEmpty($summary['projects'] ?? []);
        $firstProject = $summary['projects'][0];
        $this->assertArrayHasKey('tagNumbers', $firstProject);
        $this->assertIsArray($firstProject['tagNumbers']);
        $this->assertSame((int) $firstProject['count'], count($firstProject['tagNumbers']));
        $this->assertArrayHasKey('allocatedTags', $firstProject);
        $this->assertNotEmpty($firstProject['allocatedTags']);
        $this->assertArrayHasKey('pin', $firstProject['allocatedTags'][0]);
        $this->assertArrayHasKey('tagNumber', $firstProject['allocatedTags'][0]);

        $this->authedMutation($auth, 'PUT', '/api/project-attributes', [
            'materialSpecs' => ['Phenolic Board Sync Test'],
            'warranties' => [
                ['label' => '18 Bulan Sync Test', 'durationValue' => 18, 'durationUnit' => 'months'],
            ],
        ])->assertStatus(200);

        $backupJson = json_decode(
            (string) $this->authedGet($auth, '/api/settings/backup?format=json')
                ->assertStatus(200)
                ->getContent(),
            true
        );

        $this->assertArrayHasKey('systemSettings', $backupJson['data'] ?? []);
        $keys = array_column($backupJson['data']['systemSettings'], 'key');
        $this->assertContains('project_attribute_options', $keys);

        DB::table('system_settings')->where('key', 'project_attribute_options')->delete();
        $this->authedMutation($auth, 'POST', '/api/settings/restore', $backupJson)
            ->assertStatus(200);

        $restoredAttrs = $this->authedGet($auth, '/api/project-attributes')
            ->assertStatus(200)
            ->json();
        $this->assertSame(['Phenolic Board Sync Test'], $restoredAttrs['materialSpecs'] ?? []);
    }

    public function test_provider_whatsapp_support_setting_and_client_endpoint(): void
    {
        $superAdmin = $this->loginAs('kalinggajeandy3@gmail.com', 'SumasPass2026!');
        $brandAdmin = $this->loginAs('budi.s@sumas.id', 'SumasPass2026!');

        // Default: disabled
        $initial = $this->authedGet($brandAdmin, '/api/support-contact')
            ->assertStatus(200)
            ->json();
        $this->assertFalse($initial['enabled']);

        // Reject enabling without a valid Indonesian WhatsApp number (with structured field error)
        $badRes = $this->authedMutation($superAdmin, 'PUT', '/api/settings', [
            'providerSupport' => [
                'whatsappEnabled' => true,
                'whatsappNumber' => '123',
            ],
        ])->assertStatus(422)->json();
        $this->assertSame('providerSupport.whatsappNumber', $badRes['field'] ?? null);

        // Super Admin enables & saves provider WhatsApp support using layperson 08952175677 format
        $this->authedMutation($superAdmin, 'PUT', '/api/settings', [
            'providerSupport' => [
                'whatsappEnabled' => true,
                'whatsappNumber' => '08952175677',
                'label' => 'Bantuan Teknis',
                'defaultMessage' => 'Halo tim support, mohon bantuannya.',
            ],
        ])->assertStatus(200);

        // Admin Brand (client) can fetch support contact without settings.view permission
        $active = $this->authedGet($brandAdmin, '/api/support-contact')
            ->assertStatus(200)
            ->json();
        $this->assertTrue($active['enabled']);
        $this->assertSame('628952175677', $active['whatsappNumber']);
        $this->assertSame('+628952175677', $active['displayNumber']);
        $this->assertSame('Bantuan Teknis', $active['label']);
        $this->assertSame('Halo tim support, mohon bantuannya.', $active['defaultMessage']);

        // Verify persistence in dedicated provider_support_settings table & clean non-null GET /api/settings
        $dbSupport = DB::table('provider_support_settings')->where('id', 1)->first();
        $this->assertNotNull($dbSupport);
        $this->assertSame(1, (int) $dbSupport->whatsappEnabled);
        $this->assertSame('+628952175677', $dbSupport->whatsappNumber);
        $this->assertSame('628952175677', $dbSupport->normalizedWhatsappNumber);

        $fullSettings = $this->authedGet($superAdmin, '/api/settings')->assertStatus(200)->json();
        $this->assertIsString($fullSettings['notifications']['emailRecipients']);
        $this->assertSame('+628952175677', $fullSettings['providerSupport']['whatsappNumber']);

        // Empty label should be preserved as '' so floating button renders icon-only circular style
        $this->authedMutation($superAdmin, 'PUT', '/api/settings', [
            'providerSupport' => [
                'whatsappEnabled' => true,
                'whatsappNumber' => '+628952175677',
                'label' => '',
                'defaultMessage' => 'Halo tim support, mohon bantuannya.',
            ],
        ])->assertStatus(200);

        $iconOnly = $this->authedGet($brandAdmin, '/api/support-contact')
            ->assertStatus(200)
            ->json();
        $this->assertTrue($iconOnly['enabled']);
        $this->assertSame('', $iconOnly['label']);
        $this->assertSame('', DB::table('provider_support_settings')->where('id', 1)->value('label'));

        // Also auto-correct "+62 0895-2175-677" double-prefix typo cleanly
        $this->authedMutation($superAdmin, 'PUT', '/api/settings', [
            'providerSupport' => [
                'whatsappEnabled' => false,
                'whatsappNumber' => '+62 0895-2175-677',
                'label' => 'Bantuan Teknis',
                'defaultMessage' => 'Halo tim support, mohon bantuannya.',
            ],
        ])->assertStatus(200);

        $disabled = $this->authedGet($brandAdmin, '/api/support-contact')
            ->assertStatus(200)
            ->json();
        $this->assertFalse($disabled['enabled']);
        $this->assertSame('+628952175677', DB::table('provider_support_settings')->where('id', 1)->value('whatsappNumber'));
        $this->assertSame('628952175677', DB::table('provider_support_settings')->where('id', 1)->value('normalizedWhatsappNumber'));
    }

    public function test_reassign_allocated_tags_to_existing_and_new_project(): void
    {
        $auth = $this->loginAs('kalinggajeandy3@gmail.com', 'SumasPass2026!');

        $batch = DB::table('batches')->where('isB2B', 1)->first();
        $this->assertNotNull($batch);

        $availTags = DB::table('tags')
            ->where('batchId', $batch->id)
            ->where('status', 'Tersedia')
            ->limit(4)
            ->get();
        $this->assertCount(4, $availTags);

        // Allocate 2 tags to Proyek Asal A and 2 tags to Proyek Tujuan B
        $this->authedMutation($auth, 'POST', '/api/batches/' . $batch->id . '/allocate', [
            'tagIds' => [$availTags[0]->id, $availTags[1]->id],
            'project' => 'Proyek Asal A',
            'specs' => 'Material Asal A',
            'codeType' => 'TYPE-A',
            'warranty' => '3 Tahun',
            'prodCode' => 'PRD-A',
            'note' => 'Catatan A',
        ])->assertStatus(200);

        $this->authedMutation($auth, 'POST', '/api/batches/' . $batch->id . '/allocate', [
            'tagIds' => [$availTags[2]->id, $availTags[3]->id],
            'project' => 'Proyek Tujuan B',
            'specs' => 'Material Tujuan B',
            'codeType' => 'TYPE-B',
            'warranty' => '5 Tahun',
            'warrantyStartDate' => '2026-12-01',
            'warrantyDurationValue' => 5,
            'warrantyDurationUnit' => 'years',
            'prodCode' => 'PRD-B',
            'note' => 'Catatan B',
        ])->assertStatus(200);

        // 1. Reject no-op reassign to the same project
        $this->authedMutation($auth, 'POST', '/api/batches/' . $batch->id . '/tags/reassign', [
            'tagIds' => [$availTags[0]->id],
            'targetProject' => 'Proyek Asal A',
        ])->assertStatus(422);

        // 2. Reassign 1 tag from Proyek Asal A -> existing Proyek Tujuan B (must inherit metadata of Proyek Tujuan B)
        $resExisting = $this->authedMutation($auth, 'POST', '/api/batches/' . $batch->id . '/tags/reassign', [
            'tagIds' => [$availTags[0]->id],
            'targetProject' => 'proyek tujuan b',
            'reason' => 'Revisi alokasi lapangan',
        ])->assertStatus(200)->json();

        $this->assertSame('existing', $resExisting['mode']);
        $this->assertSame(1, $resExisting['movedCount']);
        $this->assertSame('Proyek Tujuan B', $resExisting['targetProject']);

        $movedTag = DB::table('tags')->where('id', $availTags[0]->id)->first();
        $this->assertSame('Proyek Tujuan B', $movedTag->project);
        $this->assertSame('Material Tujuan B', $movedTag->specs);
        $this->assertSame('TYPE-B', $movedTag->codeType);
        $this->assertSame('PRD-B', $movedTag->prodCode);
        $this->assertSame('2026-12-01', $movedTag->warrantyStartDate);
        $this->assertSame('2031-12-01', $movedTag->warrantyEndDate);

        // 3. Reassign remaining tag of Proyek Asal A -> Brand-new Proyek Baru C (source project becomes empty)
        $resNew = $this->authedMutation($auth, 'POST', '/api/batches/' . $batch->id . '/tags/reassign', [
            'tagIds' => [$availTags[1]->id],
            'targetProject' => 'Proyek Baru C',
            'specs' => 'Material Baru C',
            'codeType' => 'TYPE-C',
            'warranty' => '2 Tahun',
            'prodCode' => 'PRD-C',
            'note' => 'Split proyek baru',
        ])->assertStatus(200)->json();

        $this->assertSame('new', $resNew['mode']);
        $this->assertSame(1, $resNew['movedCount']);
        $this->assertSame('Proyek Baru C', $resNew['targetProject']);

        $this->assertSame(0, DB::table('tags')->where('batchId', $batch->id)->where('project', 'Proyek Asal A')->count());
        $this->assertSame(3, DB::table('tags')->where('batchId', $batch->id)->where('project', 'Proyek Tujuan B')->count());
        $this->assertSame(1, DB::table('tags')->where('batchId', $batch->id)->where('project', 'Proyek Baru C')->count());

        $latestLog = DB::table('audit_logs')->where('batchId', $batch->batchId)->orderByDesc('id')->first();
        $this->assertNotNull($latestLog);
        $this->assertStringContainsString('Pindah proyek', (string) $latestLog->reason);
    }
}
