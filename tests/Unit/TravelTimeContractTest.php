<?php

use App\Contracts\TravelTimeContract;
use App\Services\Roster\TravelTimeCalculator;
use App\Services\Roster\WeeklySummary;

it('implements the TravelTimeContract interface', function () {
    $calculator = new TravelTimeCalculator;

    expect($calculator)->toBeInstanceOf(TravelTimeContract::class);
});

it('returns zero travel minutes for the same site', function () {
    $calculator = new TravelTimeCalculator;

    expect($calculator->requiredTravelMinutes(1, 1))->toBe(0);
});

it('returns default 30 travel minutes between different sites', function () {
    $calculator = new TravelTimeCalculator;

    expect($calculator->requiredTravelMinutes(1, 2))->toBe(30);
});

it('exposes totalTravelHours and totalPaidHours on WeeklySummary', function () {
    $summary = new WeeklySummary(
        totalShifts: 2,
        scheduledShifts: 2,
        inProgressShifts: 0,
        completedShifts: 0,
        cancelledShifts: 0,
        totalScheduledHours: 8.0,
        activeSitesCovered: 2,
        activeCleanersScheduled: 1,
        totalTravelHours: 0.5,
        totalPaidHours: 8.5,
    );

    expect($summary->totalTravelHours)->toBe(0.5)
        ->and($summary->totalPaidHours)->toBe(8.5);
});
