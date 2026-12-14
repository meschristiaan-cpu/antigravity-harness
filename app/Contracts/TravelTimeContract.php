<?php

namespace App\Contracts;

interface TravelTimeContract
{
    public function requiredTravelMinutes(int $fromSiteId, int $toSiteId): int;
}
