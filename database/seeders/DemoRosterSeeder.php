<?php

namespace Database\Seeders;

use App\Models\Cleaner;
use App\Models\Site;
use App\Models\User;
use App\Services\Roster\Exceptions\RosterException;
use App\Services\Roster\RosterService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DemoRosterSeeder extends Seeder
{
    public function run(RosterService $roster): void
    {
        User::query()->updateOrCreate(
            ['email' => 'admin@example.com'],
            ['name' => 'Roster Admin', 'password' => Hash::make('password')],
        );

        $sites = collect([
            ['Harbourview Tower', '1 Harbour St, Level 1–12 offices'],
            ['Northgate Medical Centre', '48 North Rd, clinic floors and waiting areas'],
            ['Pinecrest Shopping Centre', '210 Pine Ave, common areas and food court'],
            ['Summit Logistics Depot', '9 Freight Way, offices and amenities'],
        ])->map(fn ($s) => Site::query()->firstOrCreate(['name' => $s[0]], ['address' => $s[1]]));

        $cleaners = collect([
            ['Amara Nwosu', 'amara@example.com', true],
            ['Ben Carter', 'ben@example.com', true],
            ['Chloe Tran', 'chloe@example.com', true],
            ['Dmitri Petrov', 'dmitri@example.com', true],
            ['Elena Garcia', 'elena@example.com', true],
            ['Farid Haddad', 'farid@example.com', false],
        ])->map(fn ($c) => Cleaner::query()->firstOrCreate(
            ['email' => $c[1]],
            ['name' => $c[0], 'phone' => '04'.fake()->numerify('## ### ###'), 'active' => $c[2]],
        ));

        $monday = now()->startOfWeek();
        $active = $cleaners->where('active', true)->values();

        // Evening office cleans Mon–Fri at the first two sites, plus a morning medical clean.
        foreach (range(0, 4) as $day) {
            $date = $monday->copy()->addDays($day);

            $plan = [
                [$sites[0], 18, 4, $active[$day % 5]],
                [$sites[1], 6, 3, $active[($day + 1) % 5]],
                [$sites[2], 20, 5, $day < 3 ? $active[($day + 2) % 5] : null],
            ];

            foreach ($plan as [$site, $hour, $length, $cleaner]) {
                $shift = $roster->createShift($site, $date->copy()->setTime($hour, 0), $date->copy()->setTime($hour, 0)->addHours($length));

                if ($cleaner) {
                    try {
                        $roster->assign($shift, $cleaner);
                    } catch (RosterException) {
                        // leave open if a rule blocks it
                    }
                }
            }
        }

        // Weekend deep clean left open.
        $saturday = $monday->copy()->addDays(5)->setTime(8, 0);
        $roster->createShift($sites[3], $saturday, $saturday->copy()->addHours(6));
    }
}
