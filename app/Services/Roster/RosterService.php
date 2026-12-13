<?php

namespace App\Services\Roster;

use App\Models\Cleaner;
use App\Models\Shift;
use App\Models\Site;
use App\Services\Roster\Exceptions\InactiveCleanerException;
use App\Services\Roster\Exceptions\InvalidShiftException;
use App\Services\Roster\Exceptions\ShiftConflictException;
use App\Services\Roster\Exceptions\WeeklyHoursExceededException;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Plain PHP service owning every roster business rule (no Filament/HTTP imports).
 */
class RosterService
{
    public const MAX_SHIFT_HOURS = 12;

    public const MAX_WEEKLY_HOURS = 40;

    public function createShift(Site $site, CarbonInterface $start, CarbonInterface $end): Shift
    {
        if ($end->lessThanOrEqualTo($start)) {
            throw new InvalidShiftException('A shift must end after it starts.');
        }

        if ($this->hours($start, $end) > self::MAX_SHIFT_HOURS) {
            throw new InvalidShiftException('A shift cannot be longer than '.self::MAX_SHIFT_HOURS.' hours.');
        }

        return Shift::create([
            'site_id' => $site->id,
            'cleaner_id' => null,
            'starts_at' => $start,
            'ends_at' => $end,
        ]);
    }

    public function assign(Shift $shift, Cleaner $cleaner): Shift
    {
        return DB::transaction(function () use ($shift, $cleaner) {
            if (! $cleaner->active) {
                throw new InactiveCleanerException("{$cleaner->name} is inactive and cannot be rostered.");
            }

            $conflict = Shift::query()
                ->where('cleaner_id', $cleaner->id)
                ->whereKeyNot($shift->getKey())
                ->where('starts_at', '<', $shift->ends_at)
                ->where('ends_at', '>', $shift->starts_at)
                ->exists();

            if ($conflict) {
                throw new ShiftConflictException("{$cleaner->name} already has an overlapping shift.");
            }

            $total = $this->weeklyHours($cleaner, $shift->starts_at, excluding: $shift)
                + $this->hours($shift->starts_at, $shift->ends_at);

            if ($total > self::MAX_WEEKLY_HOURS) {
                throw new WeeklyHoursExceededException(
                    "{$cleaner->name} would work {$total}h this week (max ".self::MAX_WEEKLY_HOURS.'h).'
                );
            }

            $shift->update(['cleaner_id' => $cleaner->id]);

            return $shift;
        });
    }

    public function unassign(Shift $shift): Shift
    {
        $shift->update(['cleaner_id' => null]);

        return $shift;
    }

    public function weeklyHours(Cleaner $cleaner, CarbonInterface $date, ?Shift $excluding = null): float
    {
        return $this->weekShifts($date)
            ->where('cleaner_id', $cleaner->id)
            ->when($excluding, fn ($q) => $q->whereKeyNot($excluding->getKey()))
            ->get()
            ->sum(fn (Shift $s) => $this->hours($s->starts_at, $s->ends_at));
    }

    /** @return Collection<int, Shift> */
    public function weekRoster(CarbonInterface $date): Collection
    {
        return $this->weekShifts($date)
            ->with(['site', 'cleaner'])
            ->orderBy('starts_at')
            ->get();
    }

    private function weekShifts(CarbonInterface $date): Builder
    {
        $start = $date->copy()->startOfWeek();
        $end = $date->copy()->endOfWeek();

        return Shift::query()->whereBetween('starts_at', [$start, $end]);
    }

    private function hours(CarbonInterface $start, CarbonInterface $end): float
    {
        return $start->diffInMinutes($end, true) / 60;
    }
}
