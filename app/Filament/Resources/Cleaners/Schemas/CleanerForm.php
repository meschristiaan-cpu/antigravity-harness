<?php

namespace App\Filament\Resources\Cleaners\Schemas;

use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Schemas\Schema;

class CleanerForm
{
    public static function configure(Schema $schema): Schema
    {
        return $schema
            ->components([
                TextInput::make('name')
                    ->required(),
                TextInput::make('email')
                    ->label('Email address')
                    ->email()
                    ->required(),
                TextInput::make('phone')
                    ->tel(),
                TextInput::make('hourly_rate_cents')
                    ->required()
                    ->numeric()
                    ->default(2500),
                Toggle::make('is_active')
                    ->required(),
            ]);
    }
}
