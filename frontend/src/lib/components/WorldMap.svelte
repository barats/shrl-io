<script lang="ts">
	import { geoNaturalEarth1, geoPath } from 'd3-geo';
	import type { Feature, FeatureCollection, Geometry } from 'geojson';
	import { feature as topoFeature } from 'topojson-client';
	import worldTopo from 'world-atlas/countries-110m.json';
	import { Alert, AlertDescription, AlertTitle } from '$lib/components/ui/alert';
	import Panel from '$lib/components/Panel.svelte';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { api } from '$lib/api';
	import { countryLabel } from '$lib/countries';
	import type { DashboardBreakdownItem } from '$lib/types';
	import { themeState } from '$lib/theme.svelte';
	import { ISO2_TO_CCN3 } from '$lib/world';
	import { TriangleAlert } from '@lucide/svelte';

	let {
		from,
		to,
		teamId,
		// When set, the map is scoped to a single link's country breakdown.
		code
	}: { from: string; to: string; teamId?: string; code?: string } = $props();

	// world-atlas countries-110m is a known Topology; decode to GeoJSON once.
	// Paths are stable, so only the fill color reacts to the fetched data.
	const topo = worldTopo as unknown as { objects: { countries: unknown } };
	const world = topoFeature(
		topo as never,
		topo.objects.countries as never
	) as unknown as FeatureCollection;

	const path = geoPath(geoNaturalEarth1().fitSize([960, 480], { type: 'Sphere' }));
	// world-atlas includes unnumbered territories (no id); skip them so every
	// shape key is unique and mappable to the alpha-2 analytics data.
	const shapes = world.features
		.filter((f) => f.id != null && String(f.id) !== '')
		.map((f) => ({
			id: String(f.id ?? ''),
			name: ((f.properties as { name?: string } | null)?.name ?? String(f.id ?? '')) as string,
			d: path(f as unknown as Feature<Geometry>) ?? ''
		}));
	const byId = new Map(shapes.map((s) => [s.id, s]));

	function themeColor(name: string, alpha: number): string {
		if (typeof document === 'undefined') return `rgba(128, 128, 128, ${alpha})`;
		const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
		if (!raw) return `rgba(128, 128, 128, ${alpha})`;
		if (raw.endsWith(')')) {
			return `${raw.slice(0, -1)} / ${alpha})`;
		}
		return raw;
	}

	let counts = $state<Map<string, { visits: number; unique_visitors: number }>>(new Map());
	let countryItems = $state<DashboardBreakdownItem[]>([]);
	let maxVisitors = $state(0);
	let unknownVisits = $state(0);
	let loading = $state(true);
	let error = $state('');
	let hover = $state<{
		name: string;
		visits: number;
		visitors: number;
		x: number;
		y: number;
	} | null>(null);

	$effect(() => {
		loading = true;
		error = '';
		// Per-link mode has visit counts only; the aggregate modes also carry
		// unique visitors. uniques are set to the count so the fill scale and
		// ranking stay correct in per-link mode.
		const fetchCountries = code
			? () =>
					api.getBreakdowns(code, 'country', from, to).then((b) => {
						const items: DashboardBreakdownItem[] = b.items.map((item) => {
							const e = Object.entries(item)[0];
							return {
								value: e?.[0] ?? 'unknown',
								visits: e?.[1] ?? 0,
								unique_visitors: e?.[1] ?? 0
							};
						});
						if (b.other > 0) {
							items.push({ value: 'unknown', visits: b.other, unique_visitors: b.other });
						}
						return items;
					})
			: teamId
				? () => api.getTeamStatsBreakdowns(teamId, 'country', from, to, 0).then((b) => b.items)
				: () => api.getStatsBreakdowns('country', from, to, 0).then((b) => b.items);
		fetchCountries()
			.then((items) => {
				countryItems = items;
				const m = new Map<string, { visits: number; unique_visitors: number }>();
				let mx = 0;
				let unknown = 0;
				for (const it of items) {
					if (it.value === 'unknown') {
						unknown += it.visits;
						continue;
					}
					const ccn3 = ISO2_TO_CCN3[it.value];
					if (!ccn3) continue;
					m.set(ccn3, { visits: it.visits, unique_visitors: it.unique_visitors });
					mx = Math.max(mx, it.unique_visitors);
				}
				counts = m;
				maxVisitors = mx;
				unknownVisits = unknown;
			})
			.catch((e) => {
				error = (e as Error).message;
			})
			.finally(() => {
				loading = false;
			});
	});

	function fill(id: string): string {
		const c = counts.get(id);
		if (!c || c.unique_visitors <= 0 || maxVisitors <= 0) return themeColor('--muted', 0.55);
		const step = Math.min(4, Math.floor((c.unique_visitors / maxVisitors) * 5));
		return themeColor('--chart-1', 0.18 + step * 0.18);
	}

	// Recompute the country fills and the legend gradient when the data or the
	// active theme changes, so the map stays in sync with light/dark mode.
	const themed = $derived.by(() => {
		void themeState.effectiveDark;
		return {
			fill: new Map(shapes.map((s) => [s.id, fill(s.id)])),
			legend: `linear-gradient(to right, ${themeColor('--chart-1', 0.18)}, ${themeColor('--chart-1', 0.9)})`
		};
	});

	// Compact companion list: top countries, matching the map's color scale.
	// `unknown` has no map shape but belongs in the ranking.
	const perLink = $derived(!!code);
	const topCountries = $derived(
		[...countryItems]
			.sort((a, b) => (perLink ? b.visits - a.visits : b.unique_visitors - a.unique_visitors))
			.slice(0, 10)
	);
	const hasCountryData = $derived(countryItems.length > 0);
	const labelOf = $derived((v: string) => (v === 'unknown' ? 'Unknown' : countryLabel(v)));
	const fmt = $derived((n: number) => n.toLocaleString('en-US'));
</script>

<Panel title="World Map" description={perLink ? 'Visits by country' : 'Visitors by country'}>
	{#if loading && counts.size === 0}
		<Skeleton class="h-64 w-full" />
	{:else if error}
		<Alert variant="destructive">
			<TriangleAlert class="size-4" />
			<AlertTitle>Failed to load map</AlertTitle>
			<AlertDescription>{error}</AlertDescription>
		</Alert>
	{:else}
		<div class="grid items-start gap-3 {hasCountryData ? 'lg:grid-cols-[minmax(0,1fr)_18rem]' : ''}">
			<div class="relative min-w-0">
				<svg
					viewBox="0 0 960 480"
					class="mx-auto h-auto w-full max-w-[720px]"
					role="img"
					aria-label="World map of visitor origins by country"
					onmousemove={(e) => {
						const id = (e.target as SVGElement | null)?.getAttribute('data-id');
						if (!id) return;
						const s = byId.get(id);
						if (!s) return;
						const c = counts.get(id);
						hover = {
							name: s.name,
							visits: c?.visits ?? 0,
							visitors: c?.unique_visitors ?? 0,
							x: e.clientX + 12,
							y: e.clientY + 12
						};
					}}
					onmouseleave={() => (hover = null)}
				>
					{#each shapes as s (s.id)}
						<path
							d={s.d}
							fill={themed.fill.get(s.id)}
							data-id={s.id}
							class="cursor-pointer transition-opacity hover:opacity-80"
						></path>
					{/each}
				</svg>
				{#if hover}
					<div
						class="pointer-events-none fixed z-50 rounded-lg border bg-popover px-2.5 py-1.5 text-xs text-foreground shadow-lg"
						style="left: {hover.x}px; top: {hover.y}px"
					>
						<span class="font-medium">{hover.name}</span>
						<span class="text-muted-foreground">
							{#if perLink}
								· {hover.visits} visits
							{:else}
								· {hover.visitors} visitors · {hover.visits} visits
							{/if}
						</span>
					</div>
				{/if}
			</div>
			{#if hasCountryData}
				<div class="min-w-0">
					<table class="w-full table-fixed text-xs">
						<thead>
							<tr class="border-b border-border/70">
								<th class="px-1.5 py-2 text-left text-xs font-medium text-muted-foreground">
									Country
								</th>
								<th class="w-14 px-1.5 py-2 text-right text-xs font-medium text-muted-foreground">
									Visits
								</th>
								{#if !perLink}
									<th class="w-16 px-1.5 py-2 text-right text-xs font-medium text-muted-foreground">
										Visitors
									</th>
								{/if}
							</tr>
						</thead>
						<tbody>
							{#each topCountries as it (it.value)}
								<tr class="border-b border-border/60 last:border-0 hover:bg-muted/40">
									<td class="truncate px-1.5 py-2 font-medium">{labelOf(it.value)}</td>
									<td class="num px-1.5 py-2 text-right text-muted-foreground">
										{fmt(it.visits)}
									</td>
									{#if !perLink}
										<td class="num px-1.5 py-2 text-right">{fmt(it.unique_visitors)}</td>
									{/if}
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{/if}
		</div>
		<div class="mt-4 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
			<span>Fewer</span>
			<div class="h-1.5 w-32 rounded-full" style="background: {themed.legend}"></div>
			<span>More</span>
			<span class="ml-1 inline-flex items-center gap-1.5">
				<span class="size-2 rounded-sm bg-muted"></span>
				No data
			</span>
			{#if unknownVisits > 0}
				<span>· {unknownVisits} visits could not be attributed to a country</span>
			{/if}
		</div>
	{/if}
</Panel>
