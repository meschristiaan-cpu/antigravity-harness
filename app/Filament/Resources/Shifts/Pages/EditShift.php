<?php

namespace App\Filament\Resources\Shifts\Pages;

use App\Contracts\RosterSchedulingContract;
use App\Contracts\SiteInventoryContract;
use App\Filament\Resources\Shifts\ShiftResource;
use Carbon\CarbonImmutable;
use DomainException;
use Filament\Actions\DeleteAction;
use Filament\Notifications\Notification;
use Filament\Resources\Pages\EditRecord;
use Illuminate\Database\Eloquent\Model;

class EditShift extends EditRecord
{
    protected static string $resource = ShiftResource::class;

    protected function getHeaderActions(): array
    {
        return [
            DeleteAction::make(),
        ];
    }

    protected function handleRecordUpdate(Model $record, array $data): Model
    {
        try {
            $siteId = (int) $data['site_id'];
            $cleaningObjectId = ! empty($data['cleaning_object_id']) ? (int) $data['cleaning_object_id'] : null;

            if ($cleaningObjectId !== null) {
                app(SiteInventoryContract::class)->assertObjectBelongsToSite($cleaningObjectId, $siteId);
            }

            $shift = app(RosterSchedulingContract::class)->rescheduleShift(
                shiftId: (int) $record->getKey(),
                siteId: $siteId,
                cleanerId: (int) $data['cleaner_id'],
                startsAt: CarbonImmutable::parse($data['starts_at']),
                endsAt: CarbonImmutable::parse($data['ends_at']),
                notes: $data['notes'] ?? null,
            );

            $shift->update(['cleaning_object_id' => $cleaningObjectId]);

            return $shift->refresh();
        } catch (DomainException $exception) {
            Notification::make()
                ->danger()
                ->title('Cannot Reschedule Shift')
                ->body($exception->getMessage())
                ->send();

            $this->halt();
        }
    }
}
