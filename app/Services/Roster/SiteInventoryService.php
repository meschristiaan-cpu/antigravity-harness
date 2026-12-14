<?php

namespace App\Services\Roster;

use App\Contracts\SiteInventoryContract;
use App\Enums\AssetCondition;
use App\Models\Asset;
use BadMethodCallException;

class SiteInventoryService implements SiteInventoryContract
{
    public function transitionAssetCondition(int $assetId, AssetCondition $target): Asset
    {
        throw new BadMethodCallException('Not implemented yet.');
    }

    public function assertObjectBelongsToSite(int $cleaningObjectId, int $siteId): void
    {
        throw new BadMethodCallException('Not implemented yet.');
    }
}
