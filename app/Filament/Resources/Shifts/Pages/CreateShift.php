<?php

namespace App\Filament\Resources\Shifts\Pages;

use App\Filament\Resources\Shifts\ShiftResource;
use App\Models\Site;
use App\Services\Roster\Exceptions\RosterException;
use App\Services\Roster\RosterService;
use Filament\Notifications\Notification;
use Filament\Resources\Pages\CreateRecord;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

class CreateShift extends CreateRecord
{
    protected static string $resource = ShiftResource::class;

    protected function handleRecordCreation(array $data): Model
    {
        try {
            return app(RosterService::class)->createShift(
                Site::findOrFail($data['site_id']),
                Carbon::parse($data['starts_at']),
                Carbon::parse($data['ends_at']),
            );
        } catch (RosterException $e) {
            Notification::make()->danger()->title('Shift not created')->body($e->getMessage())->send();

            $this->halt();
        }
    }
}
