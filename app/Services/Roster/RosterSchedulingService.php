<?php

namespace App\Services\Roster;

use App\Contracts\RosterSchedulingContract;
use App\Contracts\TravelTimeContract;
use App\Enums\ShiftStatus;
use App\Exceptions\Roster\CleanerInactiveException;
use App\Exceptions\Roster\InsufficientTravelTimeException;
use App\Exceptions\Roster\InvalidShiftTransitionException;
use App\Exceptions\Roster\InvalidShiftWindowException;
use App\Exceptions\Roster\ShiftConflictException;
use App\Models\Cleaner;
use App\Models\Shift;
use App\Models\Site;
use Carbon\CarbonImmutable;
use DateTimeInterface;
use Illuminate\Support\Facades\Facade;
use Illuminate\Support\Facades\Schema;

class RosterSchedulingService implements RosterSchedulingContract
{
    public function __construct(
        private readonly TravelTimeContract $travelTime = new TravelTimeCalculator,
    ) {}

    public function scheduleShift(
        int $siteId,
        int $cleanerId,
        DateTimeInterface $startsAt,
        DateTimeInterface $endsAt,
        ?string $notes = null,
    ): Shift {
        $start = CarbonImmutable::instance($startsAt);
        $end = CarbonImmutable::instance($endsAt);

        $this->assertValidWindow($start, $end);

        $cleaner = Cleaner::query()->findOrFail($cleanerId);
        if (! $cleaner->is_active) {
            throw new CleanerInactiveException("Cleaner '{$cleaner->name}' is inactive and cannot be scheduled.");
        }

        Site::query()->findOrFail($siteId);

        $this->assertNoOverlap($cleanerId, $start, $end);
        $paidTravelMinutes = $this->validateSameDayTravelAndComputeMinutes($cleanerId, $siteId, $start, $end);

        return Shift::query()->create([
            'site_id' => $siteId,
            'cleaner_id' => $cleanerId,
            'starts_at' => $start,
            'ends_at' => $end,
            'status' => ShiftStatus::Scheduled,
            'paid_travel_minutes' => $paidTravelMinutes,
            'notes' => $notes,
        ]);
    }

    public function rescheduleShift(
        int $shiftId,
        int $siteId,
        int $cleanerId,
        DateTimeInterface $startsAt,
        DateTimeInterface $endsAt,
        ?string $notes = null,
    ): Shift {
        $shift = Shift::query()->findOrFail($shiftId);
        $current = $shift->status instanceof ShiftStatus
            ? $shift->status
            : ShiftStatus::from((string) $shift->status);

        if (in_array($current, [ShiftStatus::Completed, ShiftStatus::Cancelled], true)) {
            throw new InvalidShiftTransitionException(
                "Cannot modify a {$current->value} shift."
            );
        }

        $start = CarbonImmutable::instance($startsAt);
        $end = CarbonImmutable::instance($endsAt);

        $this->assertValidWindow($start, $end);

        $cleaner = Cleaner::query()->findOrFail($cleanerId);
        if (! $cleaner->is_active) {
            throw new CleanerInactiveException("Cleaner '{$cleaner->name}' is inactive and cannot be scheduled.");
        }

        Site::query()->findOrFail($siteId);

        $this->assertNoOverlap($cleanerId, $start, $end, ignoreShiftId: $shift->id);
        $paidTravelMinutes = $this->validateSameDayTravelAndComputeMinutes(
            $cleanerId,
            $siteId,
            $start,
            $end,
            ignoreShiftId: $shift->id,
        );

        $shift->update([
            'site_id' => $siteId,
            'cleaner_id' => $cleanerId,
            'starts_at' => $start,
            'ends_at' => $end,
            'paid_travel_minutes' => $paidTravelMinutes,
            'notes' => $notes,
        ]);

        return $shift->refresh();
    }

    public function transitionStatus(int $shiftId, ShiftStatus $targetStatus): Shift
    {
        $shift = Shift::query()->findOrFail($shiftId);
        $current = $shift->status instanceof ShiftStatus
            ? $shift->status
            : ShiftStatus::from((string) $shift->status);

        $allowed = match ($current) {
            ShiftStatus::Scheduled => [ShiftStatus::InProgress, ShiftStatus::Cancelled],
            ShiftStatus::InProgress => [ShiftStatus::Completed, ShiftStatus::Cancelled],
            ShiftStatus::Completed, ShiftStatus::Cancelled => [],
        };

        if (! in_array($targetStatus, $allowed, true)) {
            throw new InvalidShiftTransitionException(
                "Cannot transition shift from '{$current->value}' to '{$targetStatus->value}'."
            );
        }

        $shift->update(['status' => $targetStatus]);

        return $shift->refresh();
    }

    public function weeklySummary(DateTimeInterface $weekStart): WeeklySummary
    {
        $start = CarbonImmutable::instance($weekStart)->startOfWeek();
        $end = $start->endOfWeek();

        if (Facade::getFacadeApplication() === null || ! class_exists(Shift::class) || ! Schema::hasTable('shifts')) {
            return new WeeklySummary(0, 0, 0, 0, 0, 0.0, 0, 0, 0.0, 0.0);
        }

        $shifts = Shift::query()
            ->whereBetween('starts_at', [$start, $end])
            ->get();

        $scheduled = $shifts->where('status', ShiftStatus::Scheduled)->count();
        $inProgress = $shifts->where('status', ShiftStatus::InProgress)->count();
        $completed = $shifts->where('status', ShiftStatus::Completed)->count();
        $cancelled = $shifts->where('status', ShiftStatus::Cancelled)->count();

        $activeShifts = $shifts->where('status', '!=', ShiftStatus::Cancelled);

        $totalMinutes = $activeShifts->sum(function (Shift $shift): int {
            return (int) $shift->starts_at->diffInMinutes($shift->ends_at);
        });

        $totalTravelMinutes = $activeShifts->sum(function (Shift $shift): int {
            return (int) ($shift->paid_travel_minutes ?? 0);
        });

        $totalScheduledHours = round($totalMinutes / 60, 2);
        $totalTravelHours = round($totalTravelMinutes / 60, 2);
        $totalPaidHours = round($totalScheduledHours + $totalTravelHours, 2);

        return new WeeklySummary(
            totalShifts: $shifts->count(),
            scheduledShifts: $scheduled,
            inProgressShifts: $inProgress,
            completedShifts: $completed,
            cancelledShifts: $cancelled,
            totalScheduledHours: $totalScheduledHours,
            activeSitesCovered: $activeShifts->pluck('site_id')->unique()->count(),
            activeCleanersScheduled: $activeShifts->pluck('cleaner_id')->unique()->count(),
            totalTravelHours: $totalTravelHours,
            totalPaidHours: $totalPaidHours,
        );
    }

    private function assertValidWindow(CarbonImmutable $start, CarbonImmutable $end): void
    {
        if ($end->lessThanOrEqualTo($start)) {
            throw new InvalidShiftWindowException('Shift end time must be strictly after start time.');
        }
    }

    private function assertNoOverlap(
        int $cleanerId,
        CarbonImmutable $start,
        CarbonImmutable $end,
        ?int $ignoreShiftId = null,
    ): void {
        $conflict = Shift::query()
            ->where('cleaner_id', $cleanerId)
            ->where('status', '!=', ShiftStatus::Cancelled->value)
            ->when($ignoreShiftId !== null, fn ($q) => $q->where('id', '!=', $ignoreShiftId))
            ->where('starts_at', '<', $end)
            ->where('ends_at', '>', $start)
            ->exists();

        if ($conflict) {
            throw new ShiftConflictException('Cleaner already has an overlapping shift during this time window.');
        }
    }

    private function validateSameDayTravelAndComputeMinutes(
        int $cleanerId,
        int $siteId,
        CarbonImmutable $start,
        CarbonImmutable $end,
        ?int $ignoreShiftId = null,
    ): int {
        $dayStart = $start->startOfDay();
        $dayEnd = $start->endOfDay();

        $sameDayShifts = Shift::query()
            ->with('site')
            ->where('cleaner_id', $cleanerId)
            ->where('status', '!=', ShiftStatus::Cancelled->value)
            ->when($ignoreShiftId !== null, fn ($q) => $q->where('id', '!=', $ignoreShiftId))
            ->whereBetween('starts_at', [$dayStart, $dayEnd])
            ->orderBy('starts_at')
            ->get();

        $previous = $sameDayShifts->filter(fn (Shift $s): bool => $s->ends_at->lessThanOrEqualTo($start))->last();
        $next = $sameDayShifts->first(fn (Shift $s): bool => $s->starts_at->greaterThanOrEqualTo($end));

        $paidTravelMinutes = 0;

        if ($previous instanceof Shift) {
            $requiredBefore = $this->travelTime->requiredTravelMinutes((int) $previous->site_id, $siteId);
            $gapBefore = (int) $previous->ends_at->diffInMinutes($start);

            if ($gapBefore < $requiredBefore) {
                $fromSite = $previous->site?->name ?? "Site #{$previous->site_id}";
                throw new InsufficientTravelTimeException(
                    "Impossible roster: {$requiredBefore}m travel required from '{$fromSite}' (only {$gapBefore}m gap)."
                );
            }

            $paidTravelMinutes = $requiredBefore;
        }

        if ($next instanceof Shift) {
            $requiredAfter = $this->travelTime->requiredTravelMinutes($siteId, (int) $next->site_id);
            $gapAfter = (int) $end->diffInMinutes($next->starts_at);

            if ($gapAfter < $requiredAfter) {
                $toSite = $next->site?->name ?? "Site #{$next->site_id}";
                throw new InsufficientTravelTimeException(
                    "Impossible roster: {$requiredAfter}m travel required to '{$toSite}' (only {$gapAfter}m gap)."
                );
            }
        }

        return $paidTravelMinutes;
    }
}
