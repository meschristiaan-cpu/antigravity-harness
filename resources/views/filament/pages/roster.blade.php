<x-filament-panels::page>
    <div class="flex items-center justify-between gap-4">
        <h2 class="text-lg font-semibold" data-testid="week-label">
            Week of {{ $this->weekStart()->format('j M Y') }}
        </h2>
        <div class="flex gap-2">
            <x-filament::button color="gray" wire:click="previousWeek" icon="heroicon-m-chevron-left">Previous</x-filament::button>
            <x-filament::button color="gray" wire:click="thisWeek">This week</x-filament::button>
            <x-filament::button color="gray" wire:click="nextWeek" icon-position="after" icon="heroicon-m-chevron-right">Next</x-filament::button>
        </div>
    </div>

    <div class="grid grid-cols-1 gap-3 md:grid-cols-7">
        @foreach ($this->days() as $date => $shifts)
            @php $day = \Illuminate\Support\Carbon::parse($date); @endphp
            <section class="rounded-xl bg-white p-3 shadow-sm ring-1 ring-gray-950/5 dark:bg-gray-900 dark:ring-white/10">
                <header class="mb-2 border-b border-gray-200 pb-2 dark:border-white/10">
                    <div class="text-xs uppercase tracking-wide text-gray-500">{{ $day->format('D') }}</div>
                    <div class="text-sm font-semibold">{{ $day->format('j M') }}</div>
                </header>

                <div class="space-y-2">
                    @forelse ($shifts as $shift)
                        <article
                            class="rounded-lg p-2 text-xs ring-1 {{ $shift->isOpen() ? 'bg-amber-50 ring-amber-300 text-amber-900' : 'bg-emerald-50 ring-emerald-300 text-emerald-900' }}"
                            data-testid="roster-shift"
                        >
                            <div class="font-semibold">{{ $shift->site->name }}</div>
                            <div>{{ $shift->starts_at->format('H:i') }}–{{ $shift->ends_at->format('H:i') }}</div>
                            <div class="mt-1 font-medium">{{ $shift->cleaner?->name ?? 'Open — needs a cleaner' }}</div>
                        </article>
                    @empty
                        <p class="text-xs text-gray-400">No shifts</p>
                    @endforelse
                </div>
            </section>
        @endforeach
    </div>
</x-filament-panels::page>
