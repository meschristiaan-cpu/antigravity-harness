<?php

namespace App\Filament\Widgets;

use App\Contracts\RosterSchedulingContract;
use Carbon\CarbonImmutable;
use Filament\Widgets\StatsOverviewWidget;
use Filament\Widgets\StatsOverviewWidget\Stat;

class RosterStatsOverview extends StatsOverviewWidget
{
    protected static ?int $sort = 1;

    protected function getStats(): array
    {
        $summary = app(RosterSchedulingContract::class)->weeklySummary(CarbonImmutable::now());

        return [
            Stat::make('Weekly Paid Hours', number_format($summary->totalPaidHours, 1).' hrs')
                ->description(number_format($summary->totalScheduledHours, 1).'h work + '.number_format($summary->totalTravelHours, 1).'h travel')
                ->color('primary'),
            Stat::make('Active & Upcoming Shifts', (string) ($summary->scheduledShifts + $summary->inProgressShifts))
                ->description("{$summary->inProgressShifts} in progress · {$summary->scheduledShifts} scheduled")
                ->color('warning'),
            Stat::make('Sites Covered', (string) $summary->activeSitesCovered)
                ->description("{$summary->activeCleanersScheduled} cleaners rostered")
                ->color('info'),
            Stat::make('Completed Shifts', (string) $summary->completedShifts)
                ->description("{$summary->cancelledShifts} cancelled")
                ->color('success'),
        ];
    }
}
