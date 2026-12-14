<?php

namespace App\Services\Roster;

use App\Contracts\SiteInventoryContract;
use App\Enums\AssetCondition;
use App\Exceptions\Roster\InvalidAssetTransitionException;
use App\Exceptions\Roster\ObjectSiteMismatchException;
use App\Models\Asset;
use App\Models\CleaningObject;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Facade;
use Illuminate\Support\Facades\Schema;

class SiteInventoryService implements SiteInventoryContract
{
    public function transitionAssetCondition(int $assetId, AssetCondition $target): Asset
    {
        $asset = Asset::query()->findOrFail($assetId);
        $current = $asset->condition_status instanceof AssetCondition
            ? $asset->condition_status
            : AssetCondition::from((string) $asset->condition_status);

        if ($current === AssetCondition::Retired) {
            throw new InvalidAssetTransitionException(
                "Retired asset '{$asset->name}' cannot transition to '{$target->value}'."
            );
        }

        $asset->update([
            'condition_status' => $target,
            'last_inspected_at' => CarbonImmutable::now(),
        ]);

        return $asset->refresh();
    }

    public function assertObjectBelongsToSite(int $cleaningObjectId, int $siteId): void
    {
        if (Facade::getFacadeApplication() === null || ! class_exists(CleaningObject::class) || ! Schema::hasTable('cleaning_objects')) {
            throw new ObjectSiteMismatchException("Cleaning object #{$cleaningObjectId} does not belong to site #{$siteId}.");
        }

        $belongs = CleaningObject::query()
            ->where('id', $cleaningObjectId)
            ->where('site_id', $siteId)
            ->where('is_active', true)
            ->exists();

        if (! $belongs) {
            throw new ObjectSiteMismatchException(
                "Cleaning object #{$cleaningObjectId} is inactive or does not belong to site #{$siteId}."
            );
        }
    }
}
