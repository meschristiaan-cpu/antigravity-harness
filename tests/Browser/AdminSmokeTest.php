<?php

test('filament admin login page renders', function () {
    $page = visit('/admin/login');

    $page->assertSee('Sign in')
        ->assertNoJavascriptErrors();
})->group('browser');
