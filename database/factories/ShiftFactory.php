<?php

namespace Database\Factories;

use App\Models\Shift;
use App\Models\Site;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Shift> */
class ShiftFactory extends Factory
{
    public function definition(): array
    {
        $start = now()->addDay()->setTime(18, 0);

        return [
            'site_id' => Site::factory(),
            'cleaner_id' => null,
            'starts_at' => $start,
            'ends_at' => $start->copy()->addHours(4),
        ];
    }
}
