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
}
