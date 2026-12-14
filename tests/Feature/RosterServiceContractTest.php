<?php

use App\Models\Cleaner;
use App\Models\Shift;
use App\Models\Site;
use App\Services\Roster\Exceptions\InactiveCleanerException;
use App\Services\Roster\Exceptions\InvalidShiftException;
use App\Services\Roster\Exceptions\RosterException;
use App\Services\Roster\Exceptions\ShiftConflictException;
use App\Services\Roster\Exceptions\WeeklyHoursExceededException;
use App\Services\Roster\RosterService;
use Closure;
use Illuminate\Support\Carbon;

// Monday 2030-01-07 is the start of the ISO week used throughout.
function monday(string $time = '08:00'): Carbon
{
    return Carbon::parse("2030-01-07 {$time}");
}

function shiftAt(Carbon $start, int $hours, ?Cleaner $cleaner = null, ?Site $site = null): Shift
{
    return Shift::factory()->create([
        'site_id' => ($site ?? Site::factory()->create())->id,
        'cleaner_id' => $cleaner?->id,
        'starts_at' => $start,
        'ends_at' => $start->copy()->addHours($hours),
    ]);
}

beforeEach(function () {
    $this->roster = new RosterService;
});

test('AC-1 creates an open shift for a site', function () {
    $site = Site::factory()->create();

    $shift = $this->roster->createShift($site, monday('18:00'), monday('18:00')->addHours(4));

    expect($shift->exists)->toBeTrue()
        ->and($shift->site_id)->toBe($site->id)
        ->and($shift->isOpen())->toBeTrue();
});

test('AC-2 rejects end before or equal to start, and over 12 hours, persisting nothing', function (Closure $make) {
    $site = Site::factory()->create();
    [$start, $end] = $make();

    expect(fn () => $this->roster->createShift($site, $start, $end))
        ->toThrow(InvalidShiftException::class);
    expect(Shift::count())->toBe(0);
})->with([
    'end equals start' => [fn () => [monday(), monday()]],
    'end before start' => [fn () => [monday(), monday()->subHour()]],
    'over twelve hours' => [fn () => [monday(), monday()->addHours(12)->addMinute()]],
]);

test('AC-2 accepts exactly twelve hours', function () {
    $shift = $this->roster->createShift(Site::factory()->create(), monday(), monday()->addHours(12));

    expect($shift->exists)->toBeTrue();
});

test('AC-3 assigns an active free cleaner and allows reassignment', function () {
    $shift = shiftAt(monday(), 4);
    $a = Cleaner::factory()->create();
    $b = Cleaner::factory()->create();

    expect($this->roster->assign($shift, $a)->cleaner_id)->toBe($a->id);
    expect($this->roster->assign($shift->fresh(), $b)->fresh()->cleaner_id)->toBe($b->id);
});

test('AC-4 rejects overlapping shifts but allows back-to-back', function () {
    $cleaner = Cleaner::factory()->create();
    shiftAt(monday('08:00'), 4, $cleaner);

    $overlap = shiftAt(monday('11:00'), 4);
    expect(fn () => $this->roster->assign($overlap, $cleaner))->toThrow(ShiftConflictException::class);
    expect($overlap->fresh()->isOpen())->toBeTrue();

    $adjacent = shiftAt(monday('12:00'), 4);
    expect($this->roster->assign($adjacent, $cleaner)->cleaner_id)->toBe($cleaner->id);
});

test('AC-5 rejects over 40 hours in the ISO week but allows exactly 40', function () {
    $cleaner = Cleaner::factory()->create();
    foreach (range(0, 3) as $day) {
        shiftAt(monday('08:00')->addDays($day), 10, $cleaner);
    }

    $extra = shiftAt(monday('08:00')->addDays(4), 1);
    expect(fn () => $this->roster->assign($extra, $cleaner))->toThrow(WeeklyHoursExceededException::class);
    expect($extra->fresh()->isOpen())->toBeTrue();
});

test('AC-5 exactly 40 hours is allowed', function () {
    $cleaner = Cleaner::factory()->create();
    foreach (range(0, 2) as $day) {
        shiftAt(monday('08:00')->addDays($day), 10, $cleaner);
    }
    $tenth = shiftAt(monday('08:00')->addDays(3), 10);

    expect($this->roster->assign($tenth, $cleaner)->cleaner_id)->toBe($cleaner->id);
    expect($this->roster->weeklyHours($cleaner, monday()))->toBe(40.0);
});

test('AC-5 hours in other weeks do not count', function () {
    $cleaner = Cleaner::factory()->create();
    foreach (range(0, 3) as $day) {
        shiftAt(monday('08:00')->subWeek()->addDays($day), 10, $cleaner);
    }
    $shift = shiftAt(monday('08:00'), 10);

    expect($this->roster->assign($shift, $cleaner)->cleaner_id)->toBe($cleaner->id);
});

test('AC-6 rejects inactive cleaners', function () {
    $shift = shiftAt(monday(), 4);
    $cleaner = Cleaner::factory()->inactive()->create();

    expect(fn () => $this->roster->assign($shift, $cleaner))->toThrow(InactiveCleanerException::class);
    expect($shift->fresh()->isOpen())->toBeTrue();
});

test('all rule violations share the RosterException base', function () {
    $shift = shiftAt(monday(), 4);

    expect(fn () => $this->roster->assign($shift, Cleaner::factory()->inactive()->create()))
        ->toThrow(RosterException::class);
});

test('AC-7 unassign reopens the shift', function () {
    $cleaner = Cleaner::factory()->create();
    $shift = shiftAt(monday(), 4, $cleaner);

    expect($this->roster->unassign($shift)->fresh()->isOpen())->toBeTrue();
});

test('AC-7 weeklyHours and weekRoster use the ISO week ordered by start', function () {
    $cleaner = Cleaner::factory()->create();
    $late = shiftAt(monday('14:00')->addDay(), 3, $cleaner);
    $early = shiftAt(monday('08:00'), 4, $cleaner);
    shiftAt(monday('08:00')->addWeek(), 5, $cleaner);
    $sundayNight = shiftAt(monday('22:00')->addDays(6), 2, $cleaner);

    expect($this->roster->weeklyHours($cleaner, monday('12:00')->addDays(2)))->toBe(9.0);

    $roster = $this->roster->weekRoster(monday('12:00')->addDays(2));
    expect($roster->pluck('id')->all())->toBe([$early->id, $late->id, $sundayNight->id]);
    expect($roster->first()->relationLoaded('site'))->toBeTrue()
        ->and($roster->first()->relationLoaded('cleaner'))->toBeTrue();
});
