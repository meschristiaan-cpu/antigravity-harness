<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Site extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'address',
        'client_name',
        'required_cleaners',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'required_cleaners' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    public function shifts(): HasMany
    {
        return $this->hasMany(Shift::class);
    }

    public function cleaningObjects(): HasMany
    {
        return $this->hasMany(CleaningObject::class);
    }

    public function assets(): HasMany
    {
        return $this->hasMany(Asset::class);
    }
}
