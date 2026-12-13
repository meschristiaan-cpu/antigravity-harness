<?php

namespace App\Models;

use Database\Factories\CleanerFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Cleaner extends Model
{
    /** @use HasFactory<CleanerFactory> */
    use HasFactory;

    protected $fillable = ['name', 'email', 'phone', 'active'];

    protected function casts(): array
    {
        return ['active' => 'boolean'];
    }

    public function shifts(): HasMany
    {
        return $this->hasMany(Shift::class);
    }
}
