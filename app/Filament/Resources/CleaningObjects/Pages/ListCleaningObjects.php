<?php

namespace App\Filament\Resources\CleaningObjects\Pages;

use App\Filament\Resources\CleaningObjects\CleaningObjectResource;
use Filament\Actions\CreateAction;
use Filament\Resources\Pages\ListRecords;

class ListCleaningObjects extends ListRecords
{
    protected static string $resource = CleaningObjectResource::class;

    protected function getHeaderActions(): array
    {
        return [
            CreateAction::make(),
        ];
    }
}
