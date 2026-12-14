<?php

use App\Models\Cleaner;
use App\Models\Shift;
use App\Models\Site;
use App\Models\User;

test('an admin signs in through the login form and lands on the dashboard', function () {
    User::factory()->create(['email' => 'admin@example.com', 'password' => 'password']);

    visit('/admin/login')
        ->type('[type=email]', 'admin@example.com')
        ->type('[type=password]', 'password')
        ->submit()
        ->wait(2)
        ->assertPathIs('/admin')
        ->assertSee('Cleaning Roster')
        ->assertNoJavaScriptErrors();
});

test('the weekly roster shows assigned and open shifts', function () {
    $monday = now()->startOfWeek();
    $site = Site::factory()->create(['name' => 'Harbourview Tower']);
    $cleaner = Cleaner::factory()->create(['name' => 'Amara Nwosu']);
    Shift::factory()->create(['site_id' => $site->id, 'cleaner_id' => $cleaner->id, 'starts_at' => $monday->copy()->setTime(18, 0), 'ends_at' => $monday->copy()->setTime(22, 0)]);
    Shift::factory()->create(['site_id' => $site->id, 'starts_at' => $monday->copy()->addDay()->setTime(18, 0), 'ends_at' => $monday->copy()->addDay()->setTime(22, 0)]);

    $this->actingAs(User::factory()->create());

    visit('/admin/roster')
        ->assertSee('Harbourview Tower')
        ->assertSee('Amara Nwosu')
        ->assertSee('Open — needs a cleaner')
        ->assertNoJavaScriptErrors();
});

test('an admin assigns a cleaner to an open shift from the shifts table', function () {
    $shift = Shift::factory()->create();
    Cleaner::factory()->create(['name' => 'Ben Carter']);
    $this->actingAs(User::factory()->create());

    visit('/admin/shifts')
        ->assertSee('Open')
        ->click('Assign')
        ->assertSee('Cleaner')
        ->click('.fi-select-input-btn')
        ->click('Ben Carter')
        ->press('Submit')
        ->assertSee('Cleaner assigned')
        ->assertNoJavaScriptErrors();

    expect($shift->fresh()->cleaner_id)->toBe(Cleaner::first()->id);
});
