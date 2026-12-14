<?php

namespace App\Filament\Resources\Shifts\Pages;

use App\Contracts\RosterSchedulingContract;
use App\Contracts\SiteInventoryContract;
use App\Filament\Resources\Shifts\ShiftResource;
use Carbon\CarbonImmutable;
use DomainException;
use Filament\Notifications\Notification;
use Filament\Resources\Pages\CreateRecord;
use Illuminate\Database\Eloquent\Model;

class CreateShift extends CreateRecord
{
    protected static string $resource = ShiftResource::class;

    protected function handleRecordCreation(array $data): Model
    {
        try {
            $siteId = (int) $data['site_id'];
            $cleaningObjectId = ! empty($data['cleaning_object_id']) ? (int) $data['cleaning_object_id'] : null;

            if ($cleaningObjectId !== null) {
                app(SiteInventoryContract::class)->assertObjectBelongsToSite($cleaningObjectId, $siteId);
            }

            $shift = app(RosterSchedulingContract::class)->scheduleShift(
                siteId: $siteId,
                cleanerId: (int) $data['cleaner_id'],
                startsAt: CarbonImmutable::parse($data['starts_at']),
                endsAt: CarbonImmutable::parse($data['ends_at']),
                notes: $data['notes'] ?? null,
            );

            if ($cleaningObjectId !== null) {
                $shift->update(['cleaning_object_id' => $cleaningObjectId]);
            }

            return $shift;
        } catch (DomainException $exception) {
            Notification::make()
                ->danger()
                ->title('Cannot Schedule Shift')
                ->body($exception->getMessage())
                ->send();

            $this->halt();
        }
    }
}
