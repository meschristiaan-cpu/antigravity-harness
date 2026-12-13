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
                    ->unique(ignoreRecord: true)
                    ->required(),
                TextInput::make('phone')
                    ->tel(),
                Toggle::make('active')
                    ->helperText('Inactive cleaners cannot be assigned to shifts.')
                    ->default(true),
            ]);
    }
}
