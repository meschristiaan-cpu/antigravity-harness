<?php

namespace App\Services\Roster;

readonly class WeeklySummary
{
    public function __construct(
        public int $totalShifts,
        public int $scheduledShifts,
        public int $inProgressShifts,
        public int $completedShifts,
        public int $cancelledShifts,
        public float $totalScheduledHours,
        public int $activeSitesCovered,
        public int $activeCleanersScheduled,
    ) {}
}
