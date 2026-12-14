<?php

namespace App\Providers;

use App\Contracts\RosterSchedulingContract;
use App\Contracts\TravelTimeContract;
use App\Services\Roster\RosterSchedulingService;
use App\Services\Roster\TravelTimeCalculator;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->bind(TravelTimeContract::class, TravelTimeCalculator::class);
        $this->app->bind(RosterSchedulingContract::class, RosterSchedulingService::class);
    }

    public function boot(): void
    {
        //
    }
}
