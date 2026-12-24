<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { api } from '$lib/api';
	import BreakdownDialog, { type BreakdownSection } from '$lib/components/BreakdownDialog.svelte';
	import BreakdownTable from '$lib/components/BreakdownTable.svelte';
	import MetricsStrip, { type Metric } from '$lib/components/MetricsStrip.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import Panel from '$lib/components/Panel.svelte';
	import RangeSelect from '$lib/components/RangeSelect.svelte';
	import StatsChart from '$lib/components/StatsChart.svelte';
	import VisitsEmptyState from '$lib/components/VisitsEmptyState.svelte';
	import WorldMap from '$lib/components/WorldMap.svelte';
	import { Alert, AlertDescription, AlertTitle } from '$lib/components/ui/alert';
	import { Button } from '$lib/components/ui/button';
	import { countryLabel } from '$lib/countries';
	import { downloadCsv } from '$lib/csv';
	import {
		bucketTimeseries,
		fillDailySeries,
		isRangePreset,
		presetLabel,
		previousRange,
		rangeForPreset,
		type DateRange,
		type RangePreset
	} from '$lib/dashboard';
	import type { DashboardBreakdownItem, DashboardStats, DashboardTopLink } from '$lib/types';
	import { Download, Link2, Plus, TriangleAlert } from '@lucide/svelte';

	// The shared analytics surface for both the Personal dashboard and a Team
	// overview. One layout and one fetch pattern, scoped by `teamId`.
	let {
		teamId = undefined,
		title = 'Dashboard',
		description = 'Visits and traffic across your Links.'
	}: {
		teamId?: string;
		title?: string;
		description?: string;
	} = $props();

	const RANGE_KEY = 'shrl:range:preset';
	const isTeam = $derived(teamId !== undefined);

	let data = $state<DashboardStats | null>(null);
	let previous = $state<DashboardStats | null>(null);
	let range = $state<DateRange>(rangeForPreset('7d'));
	let loading = $state(true);
	let error = $state('');
	let envTab = $state('browser');
	let locTab = $state('country');
	let topTab = $state<'visits' | 'visitors'>('visits');
	let dialogOpen = $state(false);
	let dialogInitial = $state<string>('links');

	// The URL query is the single source of truth for the range; the effect
	// rebuilds the range and refetches on mount, on selection, and on
	// back/forward navigation.
	$effect(() => {
		const sp = page.url.searchParams;
		const preset = sp.get('preset');
		const from = sp.get('from');
		const to = sp.get('to');
		let next: DateRange;
		if (from && to) {
			next = { preset: 'custom', from, to };
		} else if (preset && isRangePreset(preset)) {
			next = rangeForPreset(preset as RangePreset);
		} else {
			const saved = localStorage.getItem(RANGE_KEY);
			const p = saved && isRangePreset(saved) ? (saved as RangePreset) : '7d';
			next = rangeForPreset(p);
		}
		range = next;
		load(next);
	});

	async function load(r: DateRange) {
		error = '';
		const pr = previousRange(r);
		try {
			if (pr) {
				const [current, prev] = await Promise.all([
					isTeam ? api.getTeamDashboard(teamId!, r.from, r.to) : api.getDashboard(r.from, r.to),
					// A failed previous-period fetch hides comparison only.
					(isTeam
						? api.getTeamDashboard(teamId!, pr.from, pr.to)
						: api.getDashboard(pr.from, pr.to)
					).catch(() => null)
				]);
				data = current;
				previous = prev;
			} else {
				data = isTeam
					? await api.getTeamDashboard(teamId!, r.from, r.to)
					: await api.getDashboard(r.from, r.to);
				previous = null;
			}
		} catch (e) {
			error = (e as Error).message;
		} finally {
			loading = false;
		}
	}

	function applyRange(r: DateRange) {
		const url = new URL(page.url.href);
		if (r.preset === 'custom') {
			url.searchParams.set('from', r.from);
			url.searchParams.set('to', r.to);
			url.searchParams.delete('preset');
		} else {
			url.searchParams.set('preset', r.preset);
			url.searchParams.delete('from');
			url.searchParams.delete('to');
			localStorage.setItem(RANGE_KEY, r.preset);
		}
		goto(url.pathname + url.search, { reset: false });
	}

	function exportTimeseries() {
		const rows = fillDailySeries(data?.timeseries ?? [], range.from, range.to);
		downloadCsv(
			`shrl-visits-${range.from}_${range.to}.csv`,
			['day', 'visits', 'unique_visitors'],
			rows.map((r) => [r.day, r.visits, r.unique_visitors])
		);
	}

	const visitsCard = $derived(
		range.preset === 'all' ? (data?.lifetime_visits ?? 0) : (data?.window_visits ?? 0)
	);

	const metrics = $derived<Metric[]>(
		data
			? [
					{
						label: 'Visits',
						value: visitsCard,
						hint: presetLabel(range.preset),
						delta:
							range.preset !== 'all' && previous
								? { current: data.window_visits, previous: previous.window_visits }
								: undefined,
						sparklineRows: data.timeseries
					},
					{
						label: 'Visitors',
						value: data.window_uniques,
						hint: presetLabel(range.preset),
						delta:
							range.preset !== 'all' && previous
								? { current: data.window_uniques, previous: previous.window_uniques }
								: undefined
					},
					{ label: 'Total Links', value: data.total_links, hint: isTeam ? 'In this Team' : 'In scope' },
					{ label: 'Active', value: data.active_links },
					{ label: 'Disabled', value: data.disabled_links }
				]
			: []
	);

	const chartRows = $derived(bucketTimeseries(data?.timeseries ?? [], range.from, range.to));
	const comparisonRows = $derived.by(() => {
		const pr = previousRange(range);
		if (!pr || !previous || chartRows.length === 0) return undefined;
		return bucketTimeseries(previous.timeseries, pr.from, pr.to, chartRows.length);
	});

	const chartDescription = $derived(
		range.preset === 'custom'
			? `${range.from} → ${range.to}`
			: presetLabel(range.preset)
	);

	function topItems(links: DashboardTopLink[]): DashboardBreakdownItem[] {
		return links.map((l) => ({
			value: `${l.base_url}/${l.code}`,
			label: l.code,
			visits: l.visits,
			unique_visitors: l.unique_visitors
		}));
	}

	function topHrefs(links: DashboardTopLink[]): Record<string, string> {
		const out: Record<string, string> = {};
		for (const l of links) {
			out[`${l.base_url}/${l.code}`] = isTeam
				? `/teams/${teamId}/links/${encodeURIComponent(l.code)}`
				: `/links/${encodeURIComponent(l.code)}`;
		}
		return out;
	}

	async function fetchDimension(dimension: string): Promise<DashboardBreakdownItem[]> {
		if (isTeam) {
			return (await api.getTeamStatsBreakdowns(teamId!, dimension, range.from, range.to, 0)).items;
		}
		return (await api.getStatsBreakdowns(dimension, range.from, range.to, 0)).items;
	}

	// The combined breakdown dialog's nav, config-driven so future dimensions
	// (e.g. utm_*) can be added without touching the dialog itself. The
	// fetchers close over the live `range`, so a dialog opened after a range
	// change reads the current window.
	const breakdownSections: BreakdownSection[] = [
		{
			id: 'links',
			label: 'Top Links',
			children: [
				{ id: 'visits', label: 'Visits' },
				{ id: 'visitors', label: 'Visitors' }
			],
			metric: (sub) => (sub === 'visitors' ? 'visitors' : 'visits'),
			fetcher: async (sub) => {
				const m = sub === 'visitors' ? 'visitors' : 'visits';
				const links = isTeam
					? await api.getTeamTopLinks(teamId!, range.from, range.to, m, 0)
					: await api.getTopLinks(range.from, range.to, m, 0);
				return { items: topItems(links), hrefs: topHrefs(links) };
			}
		},
		{
			id: 'sources',
			label: 'Sources',
			fetcher: async () => ({ items: await fetchDimension('referrer') })
		},
		{
			id: 'environment',
			label: 'Environment',
			children: [
				{ id: 'browser', label: 'Browser' },
				{ id: 'os', label: 'OS' },
				{ id: 'device', label: 'Device' }
			],
			fetcher: async (sub) => ({ items: await fetchDimension(sub ?? 'browser') })
		},
		{
			id: 'location',
			label: 'Location',
			children: [
				{ id: 'country', label: 'Country' },
				{ id: 'region', label: 'Region' },
				{ id: 'city', label: 'City' }
			],
			valueFormatter: (v, sub) => (sub === 'country' ? countryLabel(v) : v),
			fetcher: async (sub) => ({ items: await fetchDimension(sub ?? 'country') })
		},
		{
			id: 'campaigns',
			label: 'Campaigns',
			children: [
				{ id: 'utm_source', label: 'UTM source' },
				{ id: 'utm_medium', label: 'UTM medium' },
				{ id: 'utm_campaign', label: 'UTM campaign' },
				{ id: 'utm_term', label: 'UTM term' },
				{ id: 'utm_content', label: 'UTM content' },
				{ id: 'utm_id', label: 'UTM id' }
			],
			fetcher: async (sub) => ({ items: await fetchDimension(sub ?? 'utm_source') })
		}
	];

	const dialogConfig = $derived(
		dialogOpen ? { sections: breakdownSections, initial: dialogInitial } : null
	);

	function openDialog(id: string) {
		dialogInitial = id;
		dialogOpen = true;
	}
</script>

<PageHeader {title} {description}>
	{#snippet actions()}
		<RangeSelect value={range} onchange={applyRange} />
		<Button variant="outline" size="sm" class="gap-1.5" disabled={!data} onclick={exportTimeseries}>
			<Download class="size-3.5" /> Export CSV
		</Button>
	{/snippet}
</PageHeader>

{#if error}
	<Alert variant="destructive" class="mb-4">
		<TriangleAlert class="size-4" />
		<AlertTitle>Failed to load dashboard</AlertTitle>
		<AlertDescription>{error}</AlertDescription>
	</Alert>
{/if}

{#if loading && !data}
	<div class="space-y-4">
		<div class="grid grid-cols-2 gap-3 lg:grid-cols-5">
			{#each [0, 1, 2, 3, 4] as i (i)}
				<div class="h-28 animate-pulse rounded-xl border bg-card"></div>
			{/each}
		</div>
		<div class="grid grid-cols-12 gap-4">
			<div class="col-span-12 h-80 animate-pulse rounded-xl border bg-card xl:col-span-8"></div>
			<div class="col-span-12 h-80 animate-pulse rounded-xl border bg-card xl:col-span-4"></div>
		</div>
		<div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
			{#each [0, 1, 2] as i (i)}
				<div class="h-72 animate-pulse rounded-xl border bg-card"></div>
			{/each}
		</div>
	</div>
{:else if data && data.total_links === 0}
	<div class="mx-auto mt-10 max-w-md rounded-xl border bg-card p-8 text-center shadow-xs">
		<div class="flex flex-col items-center gap-2.5">
			<span class="flex size-11 items-center justify-center rounded-full bg-link/10 text-link">
				<Link2 class="size-5" />
			</span>
			<h2 class="text-lg font-semibold tracking-tight">
				{isTeam ? 'No links in this team yet' : 'Welcome to shrl.io'}
			</h2>
			<p class="max-w-xs text-sm text-muted-foreground">
				{isTeam
					? 'Create the first link to start seeing analytics here.'
					: 'Create your first link to start seeing analytics here.'}
			</p>
			<Button href={isTeam ? `/teams/${teamId}/links` : '/links'} class="mt-2">
				<Plus class="size-4" /> Create Link
			</Button>
		</div>
	</div>
{:else if data}
	<div class="space-y-4">
		<MetricsStrip {metrics} />

		<div class="grid grid-cols-12 gap-4">
			<Panel
				title="Visits & Visitors"
				description={chartDescription}
				class="col-span-12 xl:col-span-8"
			>
				{#if chartRows.length === 0}
					<VisitsEmptyState />
				{:else}
					<StatsChart rows={chartRows} comparison={comparisonRows} />
				{/if}
			</Panel>

			<div class="col-span-12 flex xl:col-span-4">
				<BreakdownTable
					title="Top Links"
					items={topItems(topTab === 'visits' ? data.top_by_visits : data.top_by_visitors)}
					hrefs={topHrefs(topTab === 'visits' ? data.top_by_visits : data.top_by_visitors)}
					tabs={[
						{ id: 'visits', label: 'Visits' },
						{ id: 'visitors', label: 'Visitors' }
					]}
					active={topTab}
					onTabChange={(t) => (topTab = t as 'visits' | 'visitors')}
					metric={topTab}
					showRank
					onMore={() => openDialog('links')}
				/>
			</div>
		</div>

		<div class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
			<BreakdownTable
				title="Sources"
				items={data.sources ?? []}
				metric="visitors"
				onMore={() => openDialog('sources')}
			/>
			<BreakdownTable
				title="Environment"
				items={data.environment[envTab] ?? []}
				tabs={['browser', 'os', 'device']}
				active={envTab}
				onTabChange={(t) => (envTab = t)}
				metric="visitors"
				onMore={() => openDialog('environment')}
			/>
			<BreakdownTable
				title="Location"
				items={data.location[locTab] ?? []}
				tabs={['country', 'region', 'city']}
				active={locTab}
				onTabChange={(t) => (locTab = t)}
				metric="visitors"
				valueFormatter={(v) => (locTab === 'country' ? countryLabel(v) : v)}
				onMore={() => openDialog('location')}
			/>
		</div>

		<WorldMap from={range.from} to={range.to} {teamId} />
	</div>
{/if}

<BreakdownDialog
	open={dialogOpen}
	config={dialogConfig}
	exportRange={{ from: range.from, to: range.to }}
	onclose={() => (dialogOpen = false)}
/>
