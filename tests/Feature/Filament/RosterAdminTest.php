<?php

use App\Filament\Pages\Roster;
use App\Filament\Resources\Shifts\Pages\CreateShift;
use App\Filament\Resources\Shifts\Pages\ListShifts;
use App\Models\Cleaner;
use App\Models\Shift;
use App\Models\Site;
use App\Models\User;
use Illuminate\Support\Carbon;
use Livewire\Livewire;

use function Pest\Laravel\actingAs;
use function Pest\Laravel\get;

beforeEach(function () {
    actingAs(User::factory()->create());
});

test('guests are redirected to login', function () {
    auth()->logout();

    get('/admin/roster')->assertRedirect('/admin/login');
});

test('admin pages render for an admin', function () {
    foreach (['/admin', '/admin/roster', '/admin/shifts', '/admin/sites', '/admin/cleaners'] as $url) {
        get($url)->assertOk();
    }
});

test('the roster page shows this week with open and assigned shifts', function () {
    $monday = now()->startOfWeek();
    $site = Site::factory()->create(['name' => 'Acme HQ']);
    $cleaner = Cleaner::factory()->create(['name' => 'Zed Cleaner']);
    Shift::factory()->create(['site_id' => $site->id, 'cleaner_id' => $cleaner->id, 'starts_at' => $monday->copy()->setTime(9, 0), 'ends_at' => $monday->copy()->setTime(13, 0)]);
    Shift::factory()->create(['site_id' => $site->id, 'starts_at' => $monday->copy()->addDay()->setTime(9, 0), 'ends_at' => $monday->copy()->addDay()->setTime(11, 0)]);

    Livewire::test(Roster::class)
        ->assertSee('Acme HQ')
        ->assertSee('Zed Cleaner')
        ->assertSee('Open — needs a cleaner');
});

test('the roster page navigates between weeks', function () {
    Livewire::test(Roster::class)
        ->call('nextWeek')
        ->assertSet('week', now()->startOfWeek()->addWeek()->toDateString())
        ->call('thisWeek')
        ->assertSet('week', now()->startOfWeek()->toDateString());
});

test('creating a shift goes through the service rules', function () {
    $site = Site::factory()->create();
    $start = Carbon::parse('2030-01-07 08:00');

    Livewire::test(CreateShift::class)
        ->fillForm(['site_id' => $site->id, 'starts_at' => $start, 'ends_at' => $start->copy()->addHours(4)])
        ->call('create')
        ->assertHasNoFormErrors();
    expect(Shift::count())->toBe(1);

    Livewire::test(CreateShift::class)
        ->fillForm(['site_id' => $site->id, 'starts_at' => $start, 'ends_at' => $start->copy()->addHours(13)])
        ->call('create');
    expect(Shift::count())->toBe(1);
});

test('assign and unassign actions delegate to the service', function () {
    $shift = Shift::factory()->create();
    $cleaner = Cleaner::factory()->create();

    Livewire::test(ListShifts::class)
        ->callTableAction('assign', $shift, ['cleaner_id' => $cleaner->id])
        ->assertNotified('Cleaner assigned');
    expect($shift->fresh()->cleaner_id)->toBe($cleaner->id);

    Livewire::test(ListShifts::class)
        ->callTableAction('unassign', $shift)
        ->assertNotified('Shift is now open');
    expect($shift->fresh()->isOpen())->toBeTrue();
});

test('a rule violation is shown as a notification and changes nothing', function () {
    $cleaner = Cleaner::factory()->create();
    $start = Carbon::parse('2030-01-07 08:00');
    Shift::factory()->create(['cleaner_id' => $cleaner->id, 'starts_at' => $start, 'ends_at' => $start->copy()->addHours(4)]);
    $clash = Shift::factory()->create(['starts_at' => $start->copy()->addHour(), 'ends_at' => $start->copy()->addHours(3)]);

    Livewire::test(ListShifts::class)
        ->callTableAction('assign', $clash, ['cleaner_id' => $cleaner->id])
        ->assertNotified('Cannot assign');
    expect($clash->fresh()->isOpen())->toBeTrue();
});

test('domain rules are not implemented inside Filament classes', function () {
    expect('App\Services')->not->toUse('Filament');
});
