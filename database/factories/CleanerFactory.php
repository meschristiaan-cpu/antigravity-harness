<?php

namespace Database\Factories;

use App\Models\Cleaner;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Cleaner> */
class CleanerFactory extends Factory
{
    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'phone' => fake()->phoneNumber(),
            'active' => true,
        ];
    }

    public function inactive(): static
    {
        return $this->state(['active' => false]);
    }
}
