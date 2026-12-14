<?php

namespace App\Filament\Resources\Sites\RelationManagers;

use App\Enums\CleaningFrequency;
use Filament\Actions\BulkActionGroup;
use Filament\Actions\CreateAction;
use Filament\Actions\DeleteAction;
use Filament\Actions\DeleteBulkAction;
use Filament\Actions\EditAction;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Resources\RelationManagers\RelationManager;
use Filament\Schemas\Schema;
use Filament\Tables\Columns\IconColumn;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;

class CleaningObjectsRelationManager extends RelationManager
{
    protected static string $relationship = 'cleaningObjects';

    public function form(Schema $schema): Schema
    {
        return $schema
            ->components([
                TextInput::make('name')->required()->maxLength(255),
                TextInput::make('floor_or_zone')->required()->maxLength(255),
                TextInput::make('surface_area_sqm')->numeric()->default(0)->required(),
                Select::make('cleaning_frequency')->options(CleaningFrequency::class)->default('daily')->required(),
                Toggle::make('is_active')->default(true)->required(),
            ]);
    }

    public function table(Table $table): Table
    {
        return $table
            ->recordTitleAttribute('name')
            ->columns([
                TextColumn::make('name')->searchable(),
                TextColumn::make('floor_or_zone')->label('Zone'),
                TextColumn::make('surface_area_sqm')->label('Area (sqm)'),
                TextColumn::make('cleaning_frequency')->badge(),
                IconColumn::make('is_active')->boolean(),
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
