<?php

namespace App\Filament\Resources\CleaningObjects\Pages;

use App\Filament\Resources\CleaningObjects\CleaningObjectResource;
use Filament\Actions\DeleteAction;
use Filament\Resources\Pages\EditRecord;

class EditCleaningObject extends EditRecord
{
    protected static string $resource = CleaningObjectResource::class;

    protected function getHeaderActions(): array
    {
        return [
            DeleteAction::make(),
        ];
    }
}
