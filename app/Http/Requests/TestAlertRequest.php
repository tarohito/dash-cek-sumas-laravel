<?php

namespace App\Http\Requests;

class TestAlertRequest extends ApiFormRequest
{
    protected ?string $requiredPermission = 'settings.manage';

    public function rules(): array
    {
        return [
            'channel' => ['required', 'string', 'in:email,telegram,whatsapp'],
            'config' => ['nullable', 'array'],
            'target' => ['nullable', 'string', 'max:500'],
        ];
    }

    public function messages(): array
    {
        return [
            'channel.required' => 'Channel notifikasi tidak valid.',
            'channel.in' => 'Channel notifikasi tidak valid.',
        ];
    }
}
