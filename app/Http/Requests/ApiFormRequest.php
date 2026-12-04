<?php

namespace App\Http\Requests;

use App\Services\RbacService;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;

abstract class ApiFormRequest extends FormRequest
{
    protected int $errorStatusCode = 400;

    protected ?string $requiredPermission = null;

    public function authorize(): bool
    {
        if ($this->requiredPermission === null) {
            return true;
        }

        $user = $this->attributes->get('sumas_user', []);
        $matrix = $this->attributes->get('sumas_matrix', RbacService::DEFAULT_ROLE_PERMISSIONS);

        return RbacService::hasPermission($user['role'] ?? null, $this->requiredPermission, $matrix);
    }

    protected function failedAuthorization(): void
    {
        $user = $this->attributes->get('sumas_user', []);
        $role = $user['role'] ?? 'Admin Brand';

        throw new HttpResponseException(response()->json([
            'error' => "Akses ditolak. Peran \"{$role}\" tidak memiliki izin untuk melakukan tindakan ini.",
        ], 403));
    }

    protected function failedValidation(Validator $validator): void
    {
        $errors = $validator->errors();
        $firstField = array_key_first($errors->toArray());

        throw new HttpResponseException(response()->json([
            'success' => false,
            'error' => $errors->first() ?: 'Data permintaan tidak valid.',
            'field' => $firstField,
            'errors' => $errors->toArray(),
        ], $this->errorStatusCode));
    }
}
