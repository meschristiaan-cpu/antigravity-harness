<?php

namespace Database\Seeders;

use App\Enums\AssetCondition;
use App\Enums\CleaningFrequency;
use App\Enums\ShiftStatus;
use App\Models\Asset;
use App\Models\Cleaner;
use App\Models\CleaningObject;
use App\Models\Shift;
use App\Models\Site;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class RosterDemoSeeder extends Seeder
{
    public function run(): void
    {
        User::query()->firstOrCreate(
            ['email' => 'admin@cleanroster.test'],
            [
                'name' => 'Roster Operations Manager',
                'password' => Hash::make('password'),
            ]
        );

        $cleaners = collect([
            ['name' => 'Maria Santos', 'email' => 'maria@cleanroster.test', 'phone' => '+31 6 1001 2001', 'hourly_rate_cents' => 2600, 'is_active' => true],
            ['name' => 'Liam van Dijk', 'email' => 'liam@cleanroster.test', 'phone' => '+31 6 1001 2002', 'hourly_rate_cents' => 2800, 'is_active' => true],
            ['name' => 'Sofia Kowalski', 'email' => 'sofia@cleanroster.test', 'phone' => '+31 6 1001 2003', 'hourly_rate_cents' => 2550, 'is_active' => true],
            ['name' => 'Noah Vermeulen', 'email' => 'noah@cleanroster.test', 'phone' => '+31 6 1001 2004', 'hourly_rate_cents' => 2700, 'is_active' => true],
            ['name' => 'Elena Petrov', 'email' => 'elena@cleanroster.test', 'phone' => '+31 6 1001 2005', 'hourly_rate_cents' => 2450, 'is_active' => false],
        ])->map(fn (array $data) => Cleaner::query()->firstOrCreate(['email' => $data['email']], $data));

        $sites = collect([
            ['name' => 'Apex Tower HQ', 'address' => 'Zuidasplein 10, Amsterdam', 'client_name' => 'Apex Holdings BV', 'required_cleaners' => 2, 'is_active' => true],
            ['name' => 'Harbor Medical Plaza', 'address' => 'Maashaven 44, Rotterdam', 'client_name' => 'Harbor Health Group', 'required_cleaners' => 2, 'is_active' => true],
            ['name' => 'Northgate Logistics Hub', 'address' => 'Industrieweg 88, Utrecht', 'client_name' => 'Northgate Freight', 'required_cleaners' => 1, 'is_active' => true],
            ['name' => 'Metro Retail Center', 'address' => 'Kalverstraat 210, Amsterdam', 'client_name' => 'Metro Properties', 'required_cleaners' => 1, 'is_active' => true],
        ])->map(fn (array $data) => Site::query()->firstOrCreate(['name' => $data['name']], $data));

        if (Shift::query()->exists()) {
            return;
        }

        $monday = CarbonImmutable::now()->startOfWeek();

        $schedule = [
            [$sites[0]->id, $cleaners[0]->id, $monday->setTime(6, 0), $monday->setTime(10, 0), ShiftStatus::Completed, 0, 'Executive floors & glass lobby'],
            [$sites[1]->id, $cleaners[1]->id, $monday->setTime(18, 0), $monday->setTime(22, 0), ShiftStatus::Completed, 0, 'Sterile wing & reception'],
            [$sites[0]->id, $cleaners[0]->id, $monday->addDay()->setTime(6, 0), $monday->addDay()->setTime(10, 0), ShiftStatus::InProgress, 0, 'Morning office sanitize'],
            [$sites[1]->id, $cleaners[0]->id, $monday->addDay()->setTime(10, 30), $monday->addDay()->setTime(14, 0), ShiftStatus::Scheduled, 30, 'Midday medical wing (30m cross-site travel)'],
            [$sites[2]->id, $cleaners[2]->id, $monday->addDay()->setTime(14, 0), $monday->addDay()->setTime(18, 0), ShiftStatus::InProgress, 0, 'Loading bay & breakrooms'],
            [$sites[3]->id, $cleaners[3]->id, $monday->addDays(2)->setTime(7, 0), $monday->addDays(2)->setTime(11, 0), ShiftStatus::Scheduled, 0, 'Atrium floor polish'],
            [$sites[1]->id, $cleaners[1]->id, $monday->addDays(2)->setTime(18, 0), $monday->addDays(2)->setTime(22, 0), ShiftStatus::Scheduled, 0, 'Clinic exam rooms'],
            [$sites[0]->id, $cleaners[2]->id, $monday->addDays(3)->setTime(6, 0), $monday->addDays(3)->setTime(10, 0), ShiftStatus::Scheduled, 0, 'Conference suites'],
            [$sites[2]->id, $cleaners[3]->id, $monday->addDays(4)->setTime(15, 0), $monday->addDays(4)->setTime(19, 0), ShiftStatus::Scheduled, 0, 'Weekly deep clean'],
        ];

        foreach ($schedule as [$siteId, $cleanerId, $startsAt, $endsAt, $status, $paidTravelMinutes, $notes]) {
            Shift::query()->create([
                'site_id' => $siteId,
                'cleaner_id' => $cleanerId,
                'starts_at' => $startsAt,
                'ends_at' => $endsAt,
                'status' => $status,
                'paid_travel_minutes' => $paidTravelMinutes,
                'notes' => $notes,
            ]);
        }

        if (! CleaningObject::query()->exists()) {
            $objects = [
                [$sites[0]->id, 'Executive Lobby & Atrium', 'Ground Floor', 420, CleaningFrequency::Daily, true],
                [$sites[0]->id, 'Boardroom & Suites 4F', 'Floor 4', 310, CleaningFrequency::Daily, true],
                [$sites[1]->id, 'Sterile Clinic Wing A', 'Level 1', 550, CleaningFrequency::Daily, true],
                [$sites[2]->id, 'Loading Bay & Breakroom', 'East Wing', 680, CleaningFrequency::Weekly, true],
                [$sites[3]->id, 'Retail Concourse', 'Main Hall', 900, CleaningFrequency::Daily, true],
            ];
            foreach ($objects as [$siteId, $name, $zone, $sqm, $freq, $active]) {
                CleaningObject::query()->create([
                    'site_id' => $siteId,
                    'name' => $name,
                    'floor_or_zone' => $zone,
                    'surface_area_sqm' => $sqm,
                    'cleaning_frequency' => $freq,
                    'is_active' => $active,
                ]);
            }
        }

        if (! Asset::query()->exists()) {
            $assets = [
                [$sites[0]->id, 'Tennant T300 Scrubber', 'SN-APX-001', 'Floor Scrubber', AssetCondition::Operational],
                [$sites[1]->id, 'Nilfisk HEPA Vacuum', 'SN-HBR-002', 'Vacuum', AssetCondition::Operational],
                [$sites[2]->id, 'Karcher Ride-On Sweeper', 'SN-NGT-003', 'Sweeper', AssetCondition::MaintenanceRequired],
                [$sites[3]->id, 'Taski Swingobot 2000', 'SN-MTR-004', 'Autonomous Scrubber', AssetCondition::Operational],
            ];
            foreach ($assets as [$siteId, $name, $serial, $category, $condition]) {
                Asset::query()->create([
                    'site_id' => $siteId,
                    'name' => $name,
                    'serial_number' => $serial,
                    'category' => $category,
                    'condition_status' => $condition,
                    'last_inspected_at' => CarbonImmutable::now()->subDays(3),
                ]);
            }
        }
    }
}
