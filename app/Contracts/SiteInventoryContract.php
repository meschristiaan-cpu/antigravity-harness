<?php

namespace App\Contracts;

use App\Enums\AssetCondition;
use App\Models\Asset;

interface SiteInventoryContract
{
    public function transitionAssetCondition(int $assetId, AssetCondition $target): Asset;

    public function assertObjectBelongsToSite(int $cleaningObjectId, int $siteId): void;
}
