<?php

use App\Contracts\RosterSchedulingContract;
use App\Enums\ShiftStatus;
use App\Exceptions\Roster\CleanerInactiveException;
use App\Exceptions\Roster\InvalidShiftTransitionException;
use App\Exceptions\Roster\ShiftConflictException;
use App\Filament\Resources\Shifts\Pages\CreateShift;
use App\Filament\Resources\Shifts\Pages\ListShifts;
use App\Models\Cleaner;
use App\Models\Shift;
use App\Models\Site;
use App\Models\User;
use Carbon\CarbonImmutable;
use Database\Seeders\RosterDemoSeeder;
use Filament\Facades\Filament;
use Filament\Models\Contracts\FilamentUser;

use function Pest\Laravel\actingAs;
use function Pest\Livewire\livewire;

it('schedules a valid shift and calculates weekly summary', function () {
    $cleaner = Cleaner::query()->create([
        'name' => 'Maria Santos',
        'email' => 'maria@example.test',
        'is_active' => true,
    ]);
    $site = Site::query()->create([
        'name' => 'Apex Tower',
        'address' => 'Zuidas 10',
        'client_name' => 'Apex BV',
        'required_cleaners' => 2,
        'is_active' => true,
    ]);

    $service = app(RosterSchedulingContract::class);
    $monday = CarbonImmutable::now()->startOfWeek();

    $shift = $service->scheduleShift(
        siteId: $site->id,
        cleanerId: $cleaner->id,
        startsAt: $monday->setTime(6, 0),
        endsAt: $monday->setTime(10, 0),
        notes: 'Lobby sanitize',
    );

    expect($shift->status)->toBe(ShiftStatus::Scheduled);

    $summary = $service->weeklySummary($monday);
    expect($summary->totalShifts)->toBe(1)
        ->and($summary->scheduledShifts)->toBe(1)
        ->and($summary->totalScheduledHours)->toBe(4.0)
        ->and($summary->activeSitesCovered)->toBe(1)
        ->and($summary->activeCleanersScheduled)->toBe(1);
});

it('rejects overlapping shifts for the same cleaner and allows back-to-back or cancelled slots', function () {
    $cleaner = Cleaner::query()->create([
        'name' => 'Liam van Dijk',
        'email' => 'liam@example.test',
        'is_active' => true,
    ]);
    $site = Site::query()->create([
        'name' => 'Harbor Plaza',
        'address' => 'Maashaven 44',
        'client_name' => 'Harbor Group',
        'required_cleaners' => 1,
        'is_active' => true,
    ]);

    $service = app(RosterSchedulingContract::class);
    $monday = CarbonImmutable::now()->startOfWeek();

    $first = $service->scheduleShift($site->id, $cleaner->id, $monday->setTime(8, 0), $monday->setTime(12, 0));

    expect(fn () => $service->scheduleShift($site->id, $cleaner->id, $monday->setTime(11, 0), $monday->setTime(14, 0)))
        ->toThrow(ShiftConflictException::class);

    $second = $service->scheduleShift($site->id, $cleaner->id, $monday->setTime(12, 0), $monday->setTime(16, 0));
    expect($second->id)->not->toBe($first->id);

    $service->transitionStatus($first->id, ShiftStatus::Cancelled);
    $rebooked = $service->scheduleShift($site->id, $cleaner->id, $monday->setTime(9, 0), $monday->setTime(11, 0));
    expect($rebooked->status)->toBe(ShiftStatus::Scheduled);
});

it('rejects scheduling an inactive cleaner', function () {
    $cleaner = Cleaner::query()->create([
        'name' => 'Elena Petrov',
        'email' => 'elena@example.test',
        'is_active' => false,
    ]);
    $site = Site::query()->create([
        'name' => 'Northgate Hub',
        'address' => 'Industrieweg 88',
        'client_name' => 'Northgate',
        'required_cleaners' => 1,
        'is_active' => true,
    ]);

    $service = app(RosterSchedulingContract::class);
    $monday = CarbonImmutable::now()->startOfWeek();

    expect(fn () => $service->scheduleShift($site->id, $cleaner->id, $monday->setTime(8, 0), $monday->setTime(12, 0)))
        ->toThrow(CleanerInactiveException::class);
});

it('enforces valid shift lifecycle state transitions', function () {
    $cleaner = Cleaner::query()->create(['name' => 'Noah', 'email' => 'noah@example.test', 'is_active' => true]);
    $site = Site::query()->create(['name' => 'Metro', 'address' => 'Kalverstraat 1', 'client_name' => 'Metro', 'required_cleaners' => 1, 'is_active' => true]);

    $service = app(RosterSchedulingContract::class);
    $monday = CarbonImmutable::now()->startOfWeek();

    $shift = $service->scheduleShift($site->id, $cleaner->id, $monday->setTime(8, 0), $monday->setTime(10, 0));
    $shift = $service->transitionStatus($shift->id, ShiftStatus::InProgress);
    expect($shift->status)->toBe(ShiftStatus::InProgress);

    $shift = $service->transitionStatus($shift->id, ShiftStatus::Completed);
    expect($shift->status)->toBe(ShiftStatus::Completed);

    expect(fn () => $service->transitionStatus($shift->id, ShiftStatus::InProgress))
        ->toThrow(InvalidShiftTransitionException::class);
});

it('creates shifts via Filament CreateShift page and surfaces overlap conflicts', function () {
    $this->seed(RosterDemoSeeder::class);
    $admin = User::query()->where('email', 'admin@cleanroster.test')->firstOrFail();
    $cleaner = Cleaner::query()->where('is_active', true)->firstOrFail();
    $site = Site::query()->firstOrFail();

    actingAs($admin);

    livewire(ListShifts::class)->assertSuccessful();

    $saturday = CarbonImmutable::now()->startOfWeek()->addDays(5);

    livewire(CreateShift::class)
        ->fillForm([
            'site_id' => $site->id,
            'cleaner_id' => $cleaner->id,
            'starts_at' => $saturday->setTime(9, 0)->format('Y-m-d H:i:s'),
            'ends_at' => $saturday->setTime(13, 0)->format('Y-m-d H:i:s'),
            'notes' => 'Weekend deep clean',
        ])
        ->call('create')
        ->assertHasNoFormErrors();

    expect(Shift::query()->where('notes', 'Weekend deep clean')->exists())->toBeTrue();

    livewire(CreateShift::class)
        ->fillForm([
            'site_id' => $site->id,
            'cleaner_id' => $cleaner->id,
            'starts_at' => $saturday->setTime(10, 0)->format('Y-m-d H:i:s'),
            'ends_at' => $saturday->setTime(12, 0)->format('Y-m-d H:i:s'),
            'notes' => 'Conflicting weekend clean',
        ])
        ->call('create')
        ->assertNotified('Cannot Schedule Shift');

    expect(Shift::query()->where('notes', 'Conflicting weekend clean')->exists())->toBeFalse();
});

it('grants Filament panel access to cleanroster.test admins via FilamentUser contract', function () {
    $admin = User::factory()->make(['email' => 'admin@cleanroster.test']);
    $panel = Filament::getPanel('admin');

    expect($admin)->toBeInstanceOf(FilamentUser::class)
        ->and($admin->canAccessPanel($panel))->toBeTrue();
});
