<?php

namespace App\Services\Roster;

use App\Models\Cleaner;
use App\Models\Shift;
use App\Models\Site;
use Carbon\CarbonInterface;
use Illuminate\Support\Collection;
use LogicException;

/**
 * Plain PHP service owning every roster business rule (no Filament/HTTP imports).
 */
class RosterService
{
    public const MAX_SHIFT_HOURS = 12;

    public const MAX_WEEKLY_HOURS = 40;

    public function createShift(Site $site, CarbonInterface $start, CarbonInterface $end): Shift
    {
        throw new LogicException('Not implemented (T2).');
    }

    public function assign(Shift $shift, Cleaner $cleaner): Shift
    {
        throw new LogicException('Not implemented (T2).');
    }

    public function unassign(Shift $shift): Shift
    {
        throw new LogicException('Not implemented (T2).');
    }

    public function weeklyHours(Cleaner $cleaner, CarbonInterface $date): float
    {
        throw new LogicException('Not implemented (T2).');
    }

    /** @return Collection<int, Shift> */
    public function weekRoster(CarbonInterface $date): Collection
    {
        throw new LogicException('Not implemented (T2).');
    }
}
