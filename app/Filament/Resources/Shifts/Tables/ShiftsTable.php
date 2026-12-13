<?php

namespace App\Filament\Resources\Shifts\Tables;

use App\Models\Cleaner;
use App\Models\Shift;
use App\Services\Roster\Exceptions\RosterException;
use App\Services\Roster\RosterService;
use Filament\Actions\Action;
use Filament\Actions\BulkActionGroup;
use Filament\Actions\DeleteAction;
use Filament\Actions\DeleteBulkAction;
use Filament\Forms\Components\Select;
use Filament\Notifications\Notification;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Filters\TernaryFilter;
use Filament\Tables\Table;

class ShiftsTable
{
    public static function configure(Table $table): Table
    {
        return $table
            ->defaultSort('starts_at')
            ->columns([
                TextColumn::make('site.name')
                    ->searchable(),
                TextColumn::make('starts_at')
                    ->dateTime('D j M, H:i')
                    ->sortable(),
                TextColumn::make('ends_at')
                    ->dateTime('H:i')
                    ->label('Ends'),
                TextColumn::make('cleaner.name')
                    ->placeholder('Open')
                    ->badge()
                    ->color(fn (Shift $record): string => $record->isOpen() ? 'warning' : 'success')
                    ->searchable(),
            ])
            ->filters([
                TernaryFilter::make('open')
                    ->label('Open shifts')
                    ->queries(
                        true: fn ($query) => $query->whereNull('cleaner_id'),
                        false: fn ($query) => $query->whereNotNull('cleaner_id'),
                    ),
            ])
            ->recordActions([
                Action::make('assign')
                    ->label('Assign')
                    ->icon('heroicon-o-user-plus')
                    ->schema([
                        Select::make('cleaner_id')
                            ->label('Cleaner')
                            ->options(fn () => Cleaner::query()->where('active', true)->orderBy('name')->pluck('name', 'id'))
                            ->searchable()
                            ->required(),
                    ])
                    ->action(function (Shift $record, array $data): void {
                        try {
                            app(RosterService::class)->assign($record, Cleaner::findOrFail($data['cleaner_id']));
                        } catch (RosterException $e) {
                            Notification::make()->danger()->title('Cannot assign')->body($e->getMessage())->send();

                            return;
                        }

                        Notification::make()->success()->title('Cleaner assigned')->send();
                    }),
                Action::make('unassign')
                    ->label('Unassign')
                    ->icon('heroicon-o-user-minus')
                    ->color('gray')
                    ->requiresConfirmation()
                    ->visible(fn (Shift $record): bool => ! $record->isOpen())
                    ->action(function (Shift $record): void {
                        app(RosterService::class)->unassign($record);

                        Notification::make()->success()->title('Shift is now open')->send();
                    }),
                DeleteAction::make(),
            ])
            ->toolbarActions([
                BulkActionGroup::make([
                    DeleteBulkAction::make(),
                ]),
            ]);
    }
}
