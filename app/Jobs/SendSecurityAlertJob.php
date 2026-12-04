<?php

namespace App\Jobs;

use App\Services\NotificationService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

class SendSecurityAlertJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;

    public int $timeout = 20;

    /** @var array<int, int> */
    public array $backoff = [10, 30, 60];

    public function __construct(
        public string $channel,
        public array $notificationConfig,
        public string $subject,
        public string $plainText,
        public string $htmlBody
    ) {
    }

    public function handle(): void
    {
        NotificationService::sendAlertChannel(
            $this->channel,
            $this->notificationConfig,
            $this->subject,
            $this->plainText,
            $this->htmlBody
        );
    }
}
