<?php

use App\Contracts\RosterSchedulingContract;
use App\Enums\ShiftStatus;
use App\Exceptions\Roster\InsufficientTravelTimeException;
use App\Exceptions\Roster\InvalidShiftTransitionException;
use App\Filament\Resources\Shifts\Pages\CreateShift;
use App\Models\Cleaner;
use App\Models\Shift;
use App\Models\Site;
use App\Models\User;
use Carbon\CarbonImmutable;

use function Pest\Laravel\actingAs;
use function Pest\Livewire\livewire;

it('records paid travel minutes for valid same-day cross-site shifts and zero for same-site', function () {
    $cleaner = Cleaner::query()->create(['name' => 'Maria', 'email' => 'maria.travel@example.test', 'is_active' => true]);
    $siteA = Site::query()->create(['name' => 'Apex Tower', 'address' => 'Zuidas 10', 'client_name' => 'Apex', 'required_cleaners' => 1, 'is_active' => true]);
    $siteB = Site::query()->create(['name' => 'Harbor Plaza', 'address' => 'Maashaven 44', 'client_name' => 'Harbor', 'required_cleaners' => 1, 'is_active' => true]);

    $service = app(RosterSchedulingContract::class);
    $monday = CarbonImmutable::now()->startOfWeek();

    $first = $service->scheduleShift($siteA->id, $cleaner->id, $monday->setTime(6, 0), $monday->setTime(9, 0));
    $sameSite = $service->scheduleShift($siteA->id, $cleaner->id, $monday->setTime(9, 0), $monday->setTime(11, 0));
    $crossSite = $service->scheduleShift($siteB->id, $cleaner->id, $monday->setTime(11, 30), $monday->setTime(14, 0));

    expect($first->paid_travel_minutes)->toBe(0)
        ->and($sameSite->paid_travel_minutes)->toBe(0)
        ->and($crossSite->paid_travel_minutes)->toBe(30);

    $summary = $service->weeklySummary($monday);
    expect($summary->totalScheduledHours)->toBe(7.5)
        ->and($summary->totalTravelHours)->toBe(0.5)
        ->and($summary->totalPaidHours)->toBe(8.0);
});

it('blocks impossible rosters with insufficient same-day travel time before or after a shift', function () {
    $cleaner = Cleaner::query()->create(['name' => 'Liam', 'email' => 'liam.travel@example.test', 'is_active' => true]);
    $siteA = Site::query()->create(['name' => 'Apex Tower', 'address' => 'Zuidas 10', 'client_name' => 'Apex', 'required_cleaners' => 1, 'is_active' => true]);
    $siteB = Site::query()->create(['name' => 'Harbor Plaza', 'address' => 'Maashaven 44', 'client_name' => 'Harbor', 'required_cleaners' => 1, 'is_active' => true]);

    $service = app(RosterSchedulingContract::class);
    $tuesday = CarbonImmutable::now()->startOfWeek()->addDay();

    $service->scheduleShift($siteA->id, $cleaner->id, $tuesday->setTime(10, 0), $tuesday->setTime(12, 0));

    expect(fn () => $service->scheduleShift($siteB->id, $cleaner->id, $tuesday->setTime(12, 15), $tuesday->setTime(14, 0)))
        ->toThrow(InsufficientTravelTimeException::class);

    expect(fn () => $service->scheduleShift($siteB->id, $cleaner->id, $tuesday->setTime(7, 0), $tuesday->setTime(9, 45)))
        ->toThrow(InsufficientTravelTimeException::class);

    expect(Shift::query()->count())->toBe(1);
});

it('never mutates completed or cancelled shifts when scheduling same-day travel', function () {
    $cleaner = Cleaner::query()->create(['name' => 'Sofia', 'email' => 'sofia.travel@example.test', 'is_active' => true]);
    $siteA = Site::query()->create(['name' => 'Apex Tower', 'address' => 'Zuidas 10', 'client_name' => 'Apex', 'required_cleaners' => 1, 'is_active' => true]);
    $siteB = Site::query()->create(['name' => 'Harbor Plaza', 'address' => 'Maashaven 44', 'client_name' => 'Harbor', 'required_cleaners' => 1, 'is_active' => true]);

    $service = app(RosterSchedulingContract::class);
    $wednesday = CarbonImmutable::now()->startOfWeek()->addDays(2);

    $completed = $service->scheduleShift($siteA->id, $cleaner->id, $wednesday->setTime(6, 0), $wednesday->setTime(9, 0));
    $service->transitionStatus($completed->id, ShiftStatus::InProgress);
    $completed = $service->transitionStatus($completed->id, ShiftStatus::Completed);

    expect(fn () => $service->rescheduleShift($completed->id, $siteB->id, $cleaner->id, $wednesday->setTime(6, 0), $wednesday->setTime(9, 0)))
        ->toThrow(InvalidShiftTransitionException::class);

    expect(fn () => $service->scheduleShift($siteB->id, $cleaner->id, $wednesday->setTime(9, 10), $wednesday->setTime(12, 0)))
        ->toThrow(InsufficientTravelTimeException::class);

    $later = $service->scheduleShift($siteB->id, $cleaner->id, $wednesday->setTime(9, 30), $wednesday->setTime(12, 30));

    $completed->refresh();
    expect($completed->status)->toBe(ShiftStatus::Completed)
        ->and($completed->paid_travel_minutes)->toBe(0)
        ->and($completed->site_id)->toBe($siteA->id)
        ->and($later->paid_travel_minutes)->toBe(30);
});

it('surfaces impossible travel time errors in Filament CreateShift', function () {
    $admin = User::factory()->create(['email' => 'admin@cleanroster.test']);
    $cleaner = Cleaner::query()->create(['name' => 'Noah', 'email' => 'noah.travel@example.test', 'is_active' => true]);
    $siteA = Site::query()->create(['name' => 'Apex Tower', 'address' => 'Zuidas 10', 'client_name' => 'Apex', 'required_cleaners' => 1, 'is_active' => true]);
    $siteB = Site::query()->create(['name' => 'Harbor Plaza', 'address' => 'Maashaven 44', 'client_name' => 'Harbor', 'required_cleaners' => 1, 'is_active' => true]);

    $thursday = CarbonImmutable::now()->startOfWeek()->addDays(3);
    app(RosterSchedulingContract::class)->scheduleShift($siteA->id, $cleaner->id, $thursday->setTime(8, 0), $thursday->setTime(10, 0));

    actingAs($admin);

    livewire(CreateShift::class)
        ->fillForm([
            'site_id' => $siteB->id,
            'cleaner_id' => $cleaner->id,
            'starts_at' => $thursday->setTime(10, 10)->format('Y-m-d H:i:s'),
            'ends_at' => $thursday->setTime(12, 0)->format('Y-m-d H:i:s'),
            'notes' => 'Too tight travel',
        ])
        ->call('create')
        ->assertNotified('Cannot Schedule Shift');

    expect(Shift::query()->where('notes', 'Too tight travel')->exists())->toBeFalse();
});
