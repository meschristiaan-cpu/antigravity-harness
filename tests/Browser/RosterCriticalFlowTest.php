<?php

use Database\Seeders\RosterDemoSeeder;

test('admin logs in and views commercial cleaning roster dashboard and resources', function () {
    $this->seed(RosterDemoSeeder::class);

    $page = visit('/admin/login');

    $page->fill('input[type="email"]', 'admin@cleanroster.test')
        ->fill('input[type="password"]', 'password')
        ->click('button[type="submit"]')
        ->assertSee('Weekly Paid Hours')
        ->assertPathIs('/admin')
        ->assertSee("This Week's Cleaning Roster")
        ->assertSee('Apex Tower HQ')
        ->assertSee('+30m')
        ->assertNoJavascriptErrors();

    $page->navigate('/admin/shifts')
        ->assertSee('Shifts')
        ->assertSee('Maria Santos')
        ->assertNoJavascriptErrors();

    $page->navigate('/admin/cleaners')
        ->assertSee('Cleaners')
        ->assertSee('Liam van Dijk')
        ->assertNoJavascriptErrors();

    $page->navigate('/admin/sites')
        ->assertSee('Sites')
        ->assertSee('Harbor Medical Plaza')
        ->assertNoJavascriptErrors();

    $page->navigate('/admin/cleaning-objects')
        ->assertSee('Cleaning Objects')
        ->assertSee('Executive Lobby & Atrium')
        ->assertNoJavascriptErrors();

    $page->navigate('/admin/assets')
        ->assertSee('Assets')
        ->assertSee('Tennant T300 Scrubber')
        ->assertNoJavascriptErrors();
})->group('browser');
