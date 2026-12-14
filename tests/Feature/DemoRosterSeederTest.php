<?php

use App\Models\Cleaner;
use App\Models\Shift;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;

test('demo seeder creates an admin, sites, cleaners and a mix of open and assigned shifts', function () {
    $this->seed(DatabaseSeeder::class);

    expect(User::where('email', 'admin@example.com')->exists())->toBeTrue()
        ->and(Cleaner::where('active', false)->count())->toBe(1)
        ->and(Shift::whereNull('cleaner_id')->count())->toBeGreaterThan(0)
        ->and(Shift::whereNotNull('cleaner_id')->count())->toBeGreaterThan(0);
});

test('demo seeder is idempotent for admin, sites and cleaners', function () {
    $this->seed(DatabaseSeeder::class);
    $this->seed(DatabaseSeeder::class);

    expect(User::where('email', 'admin@example.com')->count())->toBe(1)
        ->and(Cleaner::count())->toBe(6);
});
