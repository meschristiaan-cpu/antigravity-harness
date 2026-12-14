<?php

namespace App\Services\Roster;

use App\Contracts\TravelTimeContract;
use BadMethodCallException;

class TravelTimeCalculator implements TravelTimeContract
{
    public function requiredTravelMinutes(int $fromSiteId, int $toSiteId): int
    {
        throw new BadMethodCallException('Not implemented yet.');
    }
}
