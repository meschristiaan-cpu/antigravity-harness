<?php

namespace App\Services\Roster;

use App\Contracts\RosterSchedulingContract;
use App\Enums\ShiftStatus;
use App\Models\Shift;
use BadMethodCallException;
use DateTimeInterface;

class RosterSchedulingService implements RosterSchedulingContract
{
    public function scheduleShift(
        int $siteId,
        int $cleanerId,
        DateTimeInterface $startsAt,
        DateTimeInterface $endsAt,
        ?string $notes = null,
    ): Shift {
        throw new BadMethodCallException('Not implemented yet.');
    }

    public function rescheduleShift(
        int $shiftId,
        int $siteId,
        int $cleanerId,
        DateTimeInterface $startsAt,
        DateTimeInterface $endsAt,
        ?string $notes = null,
    ): Shift {
        throw new BadMethodCallException('Not implemented yet.');
    }

    public function transitionStatus(int $shiftId, ShiftStatus $targetStatus): Shift
    {
        throw new BadMethodCallException('Not implemented yet.');
    }

    public function weeklySummary(DateTimeInterface $weekStart): WeeklySummary
    {
        throw new BadMethodCallException('Not implemented yet.');
    }
}
