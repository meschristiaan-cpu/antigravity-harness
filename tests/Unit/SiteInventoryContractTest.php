<?php

use App\Contracts\SiteInventoryContract;
use App\Enums\AssetCondition;
use App\Enums\CleaningFrequency;
use App\Exceptions\Roster\ObjectSiteMismatchException;
use App\Services\Roster\SiteInventoryService;

it('implements the SiteInventoryContract interface', function () {
    $service = new SiteInventoryService;

    expect($service)->toBeInstanceOf(SiteInventoryContract::class);
});

it('defines all required asset condition and cleaning frequency cases', function () {
    expect(array_column(AssetCondition::cases(), 'value'))->toBe([
        'operational',
        'maintenance_required',
        'retired',
    ])->and(array_column(CleaningFrequency::cases(), 'value'))->toBe([
        'daily',
        'weekly',
        'biweekly',
        'monthly',
    ]);
});

it('validates whether a cleaning object belongs to a site', function () {
    $service = new SiteInventoryService;

    expect(fn () => $service->assertObjectBelongsToSite(999, 1))
        ->toThrow(ObjectSiteMismatchException::class);
});
