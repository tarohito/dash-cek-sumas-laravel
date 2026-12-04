<?php

namespace Tests\Unit;

use App\Services\BatchTagGeneratorService;
use Tests\TestCase;

class BatchTagGeneratorServiceTest extends TestCase
{
    public function test_weak_pin_detection_rejects_predictable_patterns(): void
    {
        $this->assertTrue(BatchTagGeneratorService::isWeakPin('AAAAAAAA', 'alphanumeric'));
        $this->assertTrue(BatchTagGeneratorService::isWeakPin('ABCDEFGH', 'alphanumeric'));
        $this->assertTrue(BatchTagGeneratorService::isWeakPin('12345678', 'alphanumeric'));
        $this->assertTrue(BatchTagGeneratorService::isWeakPin('87654321', 'numeric'));
        $this->assertFalse(BatchTagGeneratorService::isWeakPin('A7K9M2P4', 'alphanumeric'));
        $this->assertFalse(BatchTagGeneratorService::isWeakPin('49281736', 'numeric'));
    }
}
