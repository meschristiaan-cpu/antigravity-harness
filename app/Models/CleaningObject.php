<?php

namespace App\Models;

use App\Enums\CleaningFrequency;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CleaningObject extends Model
{
    use HasFactory;

    protected $fillable = [
        'site_id',
        'name',
        'floor_or_zone',
        'surface_area_sqm',
        'cleaning_frequency',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'surface_area_sqm' => 'integer',
            'cleaning_frequency' => CleaningFrequency::class,
            'is_active' => 'boolean',
        ];
    }

    public function site(): BelongsTo
    {
        return $this->belongsTo(Site::class);
    }

    public function shifts(): HasMany
    {
        return $this->hasMany(Shift::class);
    }
}
