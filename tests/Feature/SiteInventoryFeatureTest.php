<?php

use App\Contracts\SiteInventoryContract;
use App\Enums\AssetCondition;
use App\Enums\CleaningFrequency;
use App\Exceptions\Roster\InvalidAssetTransitionException;
use App\Exceptions\Roster\ObjectSiteMismatchException;
use App\Filament\Resources\Assets\Pages\ListAssets;
use App\Filament\Resources\CleaningObjects\Pages\ListCleaningObjects;
use App\Filament\Resources\Shifts\Pages\CreateShift;
use App\Filament\Resources\Sites\Pages\EditSite;
use App\Models\Asset;
use App\Models\Cleaner;
use App\Models\CleaningObject;
use App\Models\Shift;
use App\Models\Site;
use App\Models\User;
use Carbon\CarbonImmutable;
use Database\Seeders\RosterDemoSeeder;

use function Pest\Laravel\actingAs;
use function Pest\Livewire\livewire;

it('enforces asset condition transitions and blocks retired reactivation', function () {
    $site = Site::query()->create(['name' => 'Apex', 'address' => 'Zuidas 10', 'client_name' => 'Apex BV', 'required_cleaners' => 1, 'is_active' => true]);
    $asset = Asset::query()->create([
        'site_id' => $site->id,
        'name' => 'Tennant T300',
        'serial_number' => 'SN-100',
        'category' => 'Scrubber',
        'condition_status' => AssetCondition::Operational,
    ]);

    $service = app(SiteInventoryContract::class);

    $asset = $service->transitionAssetCondition($asset->id, AssetCondition::MaintenanceRequired);
    expect($asset->condition_status)->toBe(AssetCondition::MaintenanceRequired);

    $asset = $service->transitionAssetCondition($asset->id, AssetCondition::Operational);
    expect($asset->condition_status)->toBe(AssetCondition::Operational);

    $asset = $service->transitionAssetCondition($asset->id, AssetCondition::Retired);
    expect($asset->condition_status)->toBe(AssetCondition::Retired);

    expect(fn () => $service->transitionAssetCondition($asset->id, AssetCondition::Operational))
        ->toThrow(InvalidAssetTransitionException::class);
});

it('validates cleaning object site ownership and active state', function () {
    $siteA = Site::query()->create(['name' => 'Site A', 'address' => 'Addr A', 'client_name' => 'A', 'required_cleaners' => 1, 'is_active' => true]);
    $siteB = Site::query()->create(['name' => 'Site B', 'address' => 'Addr B', 'client_name' => 'B', 'required_cleaners' => 1, 'is_active' => true]);

    $objA = CleaningObject::query()->create([
        'site_id' => $siteA->id,
        'name' => 'Lobby',
        'floor_or_zone' => 'GF',
        'surface_area_sqm' => 200,
        'cleaning_frequency' => CleaningFrequency::Daily,
        'is_active' => true,
    ]);

    $inactive = CleaningObject::query()->create([
        'site_id' => $siteA->id,
        'name' => 'Closed Wing',
        'floor_or_zone' => '2F',
        'surface_area_sqm' => 100,
        'cleaning_frequency' => CleaningFrequency::Weekly,
        'is_active' => false,
    ]);

    $service = app(SiteInventoryContract::class);
    $service->assertObjectBelongsToSite($objA->id, $siteA->id);

    expect(fn () => $service->assertObjectBelongsToSite($objA->id, $siteB->id))
        ->toThrow(ObjectSiteMismatchException::class);

    expect(fn () => $service->assertObjectBelongsToSite($inactive->id, $siteA->id))
        ->toThrow(ObjectSiteMismatchException::class);
});

it('renders CleaningObjects and Assets in Filament and links cleaning_object_id on Shift', function () {
    $this->seed(RosterDemoSeeder::class);
    $admin = User::query()->where('email', 'admin@cleanroster.test')->firstOrFail();
    $site = Site::query()->where('name', 'Apex Tower HQ')->firstOrFail();
    $object = CleaningObject::query()->where('site_id', $site->id)->firstOrFail();
    $cleaner = Cleaner::query()->where('is_active', true)->firstOrFail();

    actingAs($admin);

    livewire(ListCleaningObjects::class)->assertSuccessful();
    livewire(ListAssets::class)->assertSuccessful();

    $saturday = CarbonImmutable::now()->startOfWeek()->addDays(5);

    livewire(CreateShift::class)
        ->fillForm([
            'site_id' => $site->id,
            'cleaning_object_id' => $object->id,
            'cleaner_id' => $cleaner->id,
            'starts_at' => $saturday->setTime(8, 0)->format('Y-m-d H:i:s'),
            'ends_at' => $saturday->setTime(11, 0)->format('Y-m-d H:i:s'),
            'notes' => 'Object-scoped shift',
        ])
        ->call('create')
        ->assertHasNoFormErrors();

    $shift = Shift::query()->where('notes', 'Object-scoped shift')->firstOrFail();
    expect($shift->cleaning_object_id)->toBe($object->id);

    livewire(EditSite::class, ['record' => $site->id])
        ->assertSuccessful()
        ->assertSee('Cleaning Objects')
        ->assertSee('Assets');
});
