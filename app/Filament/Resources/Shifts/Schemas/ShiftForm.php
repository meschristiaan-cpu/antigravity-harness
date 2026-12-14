<?php

namespace App\Filament\Resources\Shifts\Schemas;

use App\Models\CleaningObject;
use Filament\Forms\Components\DateTimePicker;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\Textarea;
use Filament\Schemas\Components\Utilities\Get;
use Filament\Schemas\Components\Utilities\Set;
use Filament\Schemas\Schema;

class ShiftForm
{
    public static function configure(Schema $schema): Schema
    {
        return $schema
            ->components([
                Select::make('site_id')
                    ->relationship('site', 'name')
                    ->searchable()
                    ->preload()
                    ->live()
                    ->afterStateUpdated(fn (Set $set) => $set('cleaning_object_id', null))
                    ->required(),
                Select::make('cleaning_object_id')
                    ->label('Cleaning Object (Optional)')
                    ->options(fn (Get $get): array => $get('site_id')
                        ? CleaningObject::query()
                            ->where('site_id', $get('site_id'))
                            ->where('is_active', true)
                            ->pluck('name', 'id')
                            ->all()
                        : [])
                    ->searchable()
                    ->nullable(),
                Select::make('cleaner_id')
                    ->relationship('cleaner', 'name')
                    ->searchable()
                    ->preload()
                    ->required(),
                DateTimePicker::make('starts_at')
                    ->seconds(false)
                    ->required(),
                DateTimePicker::make('ends_at')
                    ->seconds(false)
                    ->required(),
                Textarea::make('notes')
                    ->columnSpanFull(),
            ]);
    }
}
