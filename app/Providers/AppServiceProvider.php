<?php

namespace App\Providers;

use App\Contracts\RosterSchedulingContract;
use App\Services\Roster\RosterSchedulingService;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->bind(RosterSchedulingContract::class, RosterSchedulingService::class);
    }

    public function boot(): void
    {
        //
    }
}
