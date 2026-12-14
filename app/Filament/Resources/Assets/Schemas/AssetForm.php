<?php

namespace App\Filament\Resources\Assets\Schemas;

use App\Enums\AssetCondition;
use Filament\Forms\Components\DateTimePicker;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\TextInput;
use Filament\Schemas\Schema;

class AssetForm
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
                TextInput::make('serial_number')
                    ->required(),
                TextInput::make('category')
                    ->required(),
                Select::make('condition_status')
                    ->options(AssetCondition::class)
                    ->default('operational')
                    ->required(),
                DateTimePicker::make('last_inspected_at'),
            ]);
    }
}
