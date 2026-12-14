<?php

namespace App\Services\Roster;

use App\Contracts\TravelTimeContract;

class TravelTimeCalculator implements TravelTimeContract
{
    public const int DEFAULT_CROSS_SITE_MINUTES = 30;

    public function requiredTravelMinutes(int $fromSiteId, int $toSiteId): int
    {
        if ($fromSiteId === $toSiteId) {
            return 0;
        }

        return self::DEFAULT_CROSS_SITE_MINUTES;
    }
}
