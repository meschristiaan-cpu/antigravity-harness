<?php

namespace App\Filament\Resources\Assets\Tables;

use App\Contracts\SiteInventoryContract;
use App\Enums\AssetCondition;
use App\Models\Asset;
use DomainException;
use Filament\Actions\Action;
use Filament\Actions\BulkActionGroup;
use Filament\Actions\DeleteBulkAction;
use Filament\Actions\EditAction;
use Filament\Notifications\Notification;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Table;

class AssetsTable
{
    public static function configure(Table $table): Table
    {
        return $table
            ->columns([
                TextColumn::make('site.name')
                    ->label('Site')
                    ->searchable()
                    ->sortable(),
                TextColumn::make('name')
                    ->searchable()
                    ->sortable(),
                TextColumn::make('serial_number')
                    ->label('Serial #')
                    ->searchable(),
                TextColumn::make('category')
                    ->searchable(),
                TextColumn::make('condition_status')
                    ->label('Condition')
                    ->badge()
                    ->formatStateUsing(fn (AssetCondition $state): string => $state->label())
                    ->color(fn (AssetCondition $state): string => $state->color()),
                TextColumn::make('last_inspected_at')
                    ->dateTime('M j, Y')
                    ->sortable(),
            ])
            ->filters([
                SelectFilter::make('condition_status')
                    ->options(AssetCondition::class),
                SelectFilter::make('site_id')
                    ->label('Site')
                    ->relationship('site', 'name'),
            ])
            ->recordActions([
                Action::make('flagMaintenance')
                    ->label('Flag Maintenance')
                    ->color('warning')
                    ->visible(fn (Asset $record): bool => $record->condition_status === AssetCondition::Operational)
                    ->action(fn (Asset $record) => self::transition($record, AssetCondition::MaintenanceRequired)),
                Action::make('markOperational')
                    ->label('Mark Operational')
                    ->color('success')
                    ->visible(fn (Asset $record): bool => $record->condition_status === AssetCondition::MaintenanceRequired)
                    ->action(fn (Asset $record) => self::transition($record, AssetCondition::Operational)),
                Action::make('retire')
                    ->label('Retire')
                    ->color('danger')
                    ->requiresConfirmation()
                    ->visible(fn (Asset $record): bool => $record->condition_status !== AssetCondition::Retired)
                    ->action(fn (Asset $record) => self::transition($record, AssetCondition::Retired)),
                EditAction::make(),
            ])
            ->toolbarActions([
                BulkActionGroup::make([
                    DeleteBulkAction::make(),
                ]),
            ]);
    }

    private static function transition(Asset $record, AssetCondition $condition): void
    {
        try {
            app(SiteInventoryContract::class)->transitionAssetCondition($record->id, $condition);
            Notification::make()
                ->success()
                ->title("Asset marked {$condition->label()}")
                ->send();
        } catch (DomainException $exception) {
            Notification::make()
                ->danger()
                ->title('Cannot Update Asset')
                ->body($exception->getMessage())
                ->send();
        }
    }
}
