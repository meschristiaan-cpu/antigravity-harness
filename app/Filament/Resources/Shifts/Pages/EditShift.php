<?php

namespace App\Filament\Resources\Shifts\Pages;

use App\Contracts\RosterSchedulingContract;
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
            return app(RosterSchedulingContract::class)->rescheduleShift(
                shiftId: (int) $record->getKey(),
                siteId: (int) $data['site_id'],
                cleanerId: (int) $data['cleaner_id'],
                startsAt: CarbonImmutable::parse($data['starts_at']),
                endsAt: CarbonImmutable::parse($data['ends_at']),
                notes: $data['notes'] ?? null,
            );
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
