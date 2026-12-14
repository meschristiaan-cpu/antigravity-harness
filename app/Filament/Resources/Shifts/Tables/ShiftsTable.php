<?php

namespace App\Filament\Resources\Shifts\Tables;

use App\Contracts\RosterSchedulingContract;
use App\Enums\ShiftStatus;
use App\Models\Shift;
use DomainException;
use Filament\Actions\Action;
use Filament\Actions\BulkActionGroup;
use Filament\Actions\DeleteBulkAction;
use Filament\Actions\EditAction;
use Filament\Notifications\Notification;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Table;

class ShiftsTable
{
    public static function configure(Table $table): Table
    {
        return $table
            ->defaultSort('starts_at', 'asc')
            ->columns([
                TextColumn::make('site.name')
                    ->label('Site')
                    ->searchable()
                    ->sortable(),
                TextColumn::make('cleaningObject.name')
                    ->label('Zone / Object')
                    ->placeholder('Entire site')
                    ->toggleable(),
                TextColumn::make('cleaner.name')
                    ->label('Cleaner')
                    ->searchable()
                    ->sortable(),
                TextColumn::make('starts_at')
                    ->dateTime('D, M j H:i')
                    ->sortable(),
                TextColumn::make('ends_at')
                    ->dateTime('H:i')
                    ->sortable(),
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
                    ->limit(35)
                    ->toggleable(),
            ])
            ->filters([
                SelectFilter::make('status')
                    ->options(ShiftStatus::class),
                SelectFilter::make('site_id')
                    ->label('Site')
                    ->relationship('site', 'name'),
            ])
            ->recordActions([
                Action::make('start')
                    ->label('Start')
                    ->color('warning')
                    ->visible(fn (Shift $record): bool => $record->status === ShiftStatus::Scheduled)
                    ->action(fn (Shift $record) => self::transition($record, ShiftStatus::InProgress)),
                Action::make('complete')
                    ->label('Complete')
                    ->color('success')
                    ->visible(fn (Shift $record): bool => $record->status === ShiftStatus::InProgress)
                    ->action(fn (Shift $record) => self::transition($record, ShiftStatus::Completed)),
                Action::make('cancel')
                    ->label('Cancel')
                    ->color('danger')
                    ->requiresConfirmation()
                    ->visible(fn (Shift $record): bool => in_array($record->status, [ShiftStatus::Scheduled, ShiftStatus::InProgress], true))
                    ->action(fn (Shift $record) => self::transition($record, ShiftStatus::Cancelled)),
                EditAction::make()
                    ->visible(fn (Shift $record): bool => ! in_array($record->status, [ShiftStatus::Completed, ShiftStatus::Cancelled], true)),
            ])
            ->toolbarActions([
                BulkActionGroup::make([
                    DeleteBulkAction::make(),
                ]),
            ]);
    }

    private static function transition(Shift $record, ShiftStatus $status): void
    {
        try {
            app(RosterSchedulingContract::class)->transitionStatus($record->id, $status);
            Notification::make()
                ->success()
                ->title("Shift marked {$status->label()}")
                ->send();
        } catch (DomainException $exception) {
            Notification::make()
                ->danger()
                ->title('Invalid Transition')
                ->body($exception->getMessage())
                ->send();
        }
    }
}
