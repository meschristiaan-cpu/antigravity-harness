<?php

namespace App\Filament\Resources\CleaningObjects;

use App\Filament\Resources\CleaningObjects\Pages\CreateCleaningObject;
use App\Filament\Resources\CleaningObjects\Pages\EditCleaningObject;
use App\Filament\Resources\CleaningObjects\Pages\ListCleaningObjects;
use App\Filament\Resources\CleaningObjects\Schemas\CleaningObjectForm;
use App\Filament\Resources\CleaningObjects\Tables\CleaningObjectsTable;
use App\Models\CleaningObject;
use BackedEnum;
use Filament\Resources\Resource;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;
use Filament\Tables\Table;

class CleaningObjectResource extends Resource
{
    protected static ?string $model = CleaningObject::class;

    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedRectangleStack;

    public static function form(Schema $schema): Schema
    {
        return CleaningObjectForm::configure($schema);
    }

    public static function table(Table $table): Table
    {
        return CleaningObjectsTable::configure($table);
    }

    public static function getRelations(): array
    {
        return [
            //
        ];
    }

    public static function getPages(): array
    {
        return [
            'index' => ListCleaningObjects::route('/'),
            'create' => CreateCleaningObject::route('/create'),
            'edit' => EditCleaningObject::route('/{record}/edit'),
        ];
    }
}
