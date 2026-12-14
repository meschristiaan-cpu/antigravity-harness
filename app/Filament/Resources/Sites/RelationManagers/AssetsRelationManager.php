<?php

namespace App\Filament\Resources\Sites\RelationManagers;

use App\Enums\AssetCondition;
use Filament\Actions\BulkActionGroup;
use Filament\Actions\CreateAction;
use Filament\Actions\DeleteAction;
use Filament\Actions\DeleteBulkAction;
use Filament\Actions\EditAction;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\TextInput;
use Filament\Resources\RelationManagers\RelationManager;
use Filament\Schemas\Schema;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;

class AssetsRelationManager extends RelationManager
{
    protected static string $relationship = 'assets';

    public function form(Schema $schema): Schema
    {
        return $schema
            ->components([
                TextInput::make('name')->required()->maxLength(255),
                TextInput::make('serial_number')->required()->unique(ignoreRecord: true)->maxLength(255),
                TextInput::make('category')->required()->maxLength(255),
                Select::make('condition_status')->options(AssetCondition::class)->default('operational')->required(),
            ]);
    }

    public function table(Table $table): Table
    {
        return $table
            ->recordTitleAttribute('name')
            ->columns([
                TextColumn::make('name')->searchable(),
                TextColumn::make('serial_number')->label('Serial #'),
                TextColumn::make('category'),
                TextColumn::make('condition_status')
                    ->label('Condition')
                    ->badge()
                    ->formatStateUsing(fn (AssetCondition $state): string => $state->label())
                    ->color(fn (AssetCondition $state): string => $state->color()),
            ])
            ->headerActions([
                CreateAction::make(),
            ])
            ->recordActions([
                EditAction::make(),
                DeleteAction::make(),
            ])
            ->toolbarActions([
                BulkActionGroup::make([
                    DeleteBulkAction::make(),
                ]),
            ]);
    }
}
