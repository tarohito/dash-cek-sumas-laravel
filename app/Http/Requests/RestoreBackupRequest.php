<?php

namespace App\Http\Requests;

class RestoreBackupRequest extends ApiFormRequest
{
    protected ?string $requiredPermission = 'settings.manage';

    public function rules(): array
    {
        return [
            'system' => ['required', 'string'],
            'data' => ['required', 'array'],
        ];
    }

    public function messages(): array
    {
        return [
            'system.required' => 'Format berkas cadangan tidak valid atau rusak.',
            'data.required' => 'Format berkas cadangan tidak valid atau rusak.',
            'data.array' => 'Format berkas cadangan tidak valid atau rusak.',
        ];
    }
}
