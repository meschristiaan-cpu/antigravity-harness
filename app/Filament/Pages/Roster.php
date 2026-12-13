<?php

namespace App\Filament\Pages;

use App\Models\Shift;
use App\Services\Roster\RosterService;
use BackedEnum;
use Filament\Pages\Page;
use Filament\Support\Icons\Heroicon;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

class Roster extends Page
{
    protected string $view = 'filament.pages.roster';

    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedCalendarDays;

    protected static ?int $navigationSort = -1;

    public string $week = '';

    public function mount(): void
    {
        $this->week = now()->startOfWeek()->toDateString();
    }

    public function previousWeek(): void
    {
        $this->week = $this->weekStart()->subWeek()->toDateString();
    }

    public function nextWeek(): void
    {
        $this->week = $this->weekStart()->addWeek()->toDateString();
    }

    public function thisWeek(): void
    {
        $this->mount();
    }

    public function weekStart(): Carbon
    {
        return Carbon::parse($this->week)->startOfWeek();
    }

    /** @return Collection<string, Collection<int, Shift>> keyed by Y-m-d for each day of the week */
    public function days(): Collection
    {
        $byDay = app(RosterService::class)->weekRoster($this->weekStart())
            ->groupBy(fn (Shift $s) => $s->starts_at->toDateString());

        return collect(range(0, 6))->mapWithKeys(function (int $i) use ($byDay) {
            $date = $this->weekStart()->addDays($i)->toDateString();

            return [$date => $byDay->get($date, collect())];
        });
    }
}
