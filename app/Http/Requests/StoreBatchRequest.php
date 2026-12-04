<?php

namespace App\Http\Requests;

class StoreBatchRequest extends ApiFormRequest
{
    protected ?string $requiredPermission = 'batches.create';

    public function rules(): array
    {
        return [
            'batchId' => ['required', 'string', 'max:120'],
            'brand' => ['required', 'string', 'max:120'],
            'sku' => ['required', 'string', 'max:200'],
            'qty' => ['required', 'integer', 'min:1', 'max:25000'],
            'pinLength' => ['nullable', 'integer', 'min:4', 'max:12'],
            'redirectUrl' => ['nullable', 'string', 'max:500'],
            'qrType' => ['nullable', 'string', 'in:dynamic,static'],
            'status' => ['nullable', 'string', 'max:40'],
            'specs' => ['nullable', 'string', 'max:500'],
            'project' => ['nullable', 'string', 'max:200'],
        ];
    }

    public function messages(): array
    {
        return [
            'batchId.required' => 'ID Batch, Brand, dan SKU wajib diisi.',
            'brand.required' => 'ID Batch, Brand, dan SKU wajib diisi.',
            'sku.required' => 'ID Batch, Brand, dan SKU wajib diisi.',
            'qty.required' => 'Jumlah tag per batch harus antara 1 hingga 25.000 tag.',
            'qty.integer' => 'Jumlah tag per batch harus antara 1 hingga 25.000 tag.',
            'qty.min' => 'Jumlah tag per batch harus antara 1 hingga 25.000 tag.',
            'qty.max' => 'Jumlah tag per batch harus antara 1 hingga 25.000 tag.',
        ];
    }
}
