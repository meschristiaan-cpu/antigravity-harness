<?php

namespace App\Enums;

enum AssetCondition: string
{
    case Operational = 'operational';
    case MaintenanceRequired = 'maintenance_required';
    case Retired = 'retired';

    public function label(): string
    {
        return match ($this) {
            self::Operational => 'Operational',
            self::MaintenanceRequired => 'Maintenance Required',
            self::Retired => 'Retired',
        };
    }

    public function color(): string
    {
        return match ($this) {
            self::Operational => 'success',
            self::MaintenanceRequired => 'warning',
            self::Retired => 'danger',
        };
    }
}
