<?php

namespace App\Models;

use App\Enums\AssetCondition;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Asset extends Model
{
    use HasFactory;

    protected $fillable = [
        'site_id',
        'name',
        'serial_number',
        'category',
        'condition_status',
        'last_inspected_at',
    ];

    protected function casts(): array
    {
        return [
            'condition_status' => AssetCondition::class,
            'last_inspected_at' => 'immutable_datetime',
        ];
    }

    public function site(): BelongsTo
    {
        return $this->belongsTo(Site::class);
    }
}
