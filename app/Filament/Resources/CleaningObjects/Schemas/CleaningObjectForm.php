<?php

namespace App\Filament\Resources\CleaningObjects\Schemas;

use App\Enums\CleaningFrequency;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Schemas\Schema;

class CleaningObjectForm
{
    public static function configure(Schema $schema): Schema
    {
        return $schema
            ->components([
                Select::make('site_id')
                    ->relationship('site', 'name')
                    ->required(),
                TextInput::make('name')
                    ->required(),
                TextInput::make('floor_or_zone')
                    ->required(),
                TextInput::make('surface_area_sqm')
                    ->required()
                    ->numeric()
                    ->default(0),
                Select::make('cleaning_frequency')
                    ->options(CleaningFrequency::class)
                    ->default('daily')
                    ->required(),
                Toggle::make('is_active')
                    ->required(),
            ]);
    }
}
