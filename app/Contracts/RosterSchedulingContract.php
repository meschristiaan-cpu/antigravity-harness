<?php

namespace App\Contracts;

use App\Enums\ShiftStatus;
use App\Models\Shift;
use App\Services\Roster\WeeklySummary;
use DateTimeInterface;

interface RosterSchedulingContract
{
    public function scheduleShift(
        int $siteId,
        int $cleanerId,
        DateTimeInterface $startsAt,
        DateTimeInterface $endsAt,
        ?string $notes = null,
    ): Shift;

    public function rescheduleShift(
        int $shiftId,
        int $siteId,
        int $cleanerId,
        DateTimeInterface $startsAt,
        DateTimeInterface $endsAt,
        ?string $notes = null,
    ): Shift;

    public function transitionStatus(int $shiftId, ShiftStatus $targetStatus): Shift;

    public function weeklySummary(DateTimeInterface $weekStart): WeeklySummary;
}
