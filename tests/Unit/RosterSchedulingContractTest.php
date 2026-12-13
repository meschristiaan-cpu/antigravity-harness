<?php

use App\Contracts\RosterSchedulingContract;
use App\Enums\ShiftStatus;
use App\Exceptions\Roster\InvalidShiftWindowException;
use App\Services\Roster\RosterSchedulingService;
use App\Services\Roster\WeeklySummary;

it('implements the RosterSchedulingContract interface', function () {
    $service = new RosterSchedulingService;

    expect($service)->toBeInstanceOf(RosterSchedulingContract::class);
});

it('defines all required shift lifecycle statuses', function () {
    expect(array_column(ShiftStatus::cases(), 'value'))->toBe([
        'scheduled',
        'in_progress',
        'completed',
        'cancelled',
    ]);
});

it('rejects a shift when ends_at is not strictly after starts_at', function () {
    $service = new RosterSchedulingService;
    $start = new DateTimeImmutable('2026-12-14 08:00:00');

    expect(fn () => $service->scheduleShift(1, 1, $start, $start))
        ->toThrow(InvalidShiftWindowException::class);
});

it('returns a WeeklySummary value object for a given week', function () {
    $service = new RosterSchedulingService;
    $summary = $service->weeklySummary(new DateTimeImmutable('2026-12-14'));

    expect($summary)->toBeInstanceOf(WeeklySummary::class);
});
