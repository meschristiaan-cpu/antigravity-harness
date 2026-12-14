<?php

namespace App\Filament\Widgets;

use App\Enums\ShiftStatus;
use App\Models\Shift;
use Carbon\CarbonImmutable;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Filament\Widgets\TableWidget;

class WeeklyRosterWidget extends TableWidget
{
    protected static ?int $sort = 2;

    protected int|string|array $columnSpan = 'full';

    protected static ?string $heading = 'This Week\'s Cleaning Roster';

    public function table(Table $table): Table
    {
        $start = CarbonImmutable::now()->startOfWeek();
        $end = $start->endOfWeek();

        return $table
            ->query(
                Shift::query()
                    ->with(['site', 'cleaner'])
                    ->whereBetween('starts_at', [$start, $end])
                    ->orderBy('starts_at')
            )
            ->columns([
                TextColumn::make('starts_at')
                    ->label('Day & Start')
                    ->dateTime('D, M j · H:i'),
                TextColumn::make('ends_at')
                    ->label('End')
                    ->dateTime('H:i'),
                TextColumn::make('site.name')
                    ->label('Client Site')
                    ->weight('bold'),
                TextColumn::make('cleaner.name')
                    ->label('Assigned Cleaner'),
                TextColumn::make('status')
                    ->badge()
                    ->formatStateUsing(fn (ShiftStatus $state): string => $state->label())
                    ->color(fn (ShiftStatus $state): string => $state->color()),
                TextColumn::make('paid_travel_minutes')
                    ->label('Paid Travel')
                    ->badge()
                    ->formatStateUsing(fn (int $state): string => $state > 0 ? "+{$state}m" : '—')
                    ->color(fn (int $state): string => $state > 0 ? 'warning' : 'gray'),
                TextColumn::make('notes')
                    ->limit(40),
            ]);
    }
}
