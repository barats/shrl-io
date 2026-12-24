<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { api } from '$lib/api';
	import {
		friendlyDate,
		friendlyDateTime,
		isExpired,
		isScheduled,
		localInputToUTC,
		utcToLocalInput
	} from '$lib/utils';
	import BreakdownDialog, {
		type BreakdownSection
	} from '$lib/components/BreakdownDialog.svelte';
	import BreakdownTable from '$lib/components/BreakdownTable.svelte';
	import ConfirmDialog, { type ConfirmRequest } from '$lib/components/ConfirmDialog.svelte';
	import MetricsStrip, { type Metric } from '$lib/components/MetricsStrip.svelte';
	import Panel from '$lib/components/Panel.svelte';
	import RangeSelect from '$lib/components/RangeSelect.svelte';
	import Sheet from '$lib/components/Sheet.svelte';
	import StatsChart from '$lib/components/StatsChart.svelte';
	import VisitsEmptyState from '$lib/components/VisitsEmptyState.svelte';
	import WorldMap from '$lib/components/WorldMap.svelte';
	import { countryLabel } from '$lib/countries';
	import { downloadCsv } from '$lib/csv';
	import { downloadDataUrl, qrDataUrl } from '$lib/qr';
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
	import type {
		AnalyticsResponse,
		CompareLink,
		DashboardBreakdownItem,
		Link,
		TeamDetail,
		TimeseriesRow,
		User
	} from '$lib/types';
	import { Alert, AlertDescription, AlertTitle } from '$lib/components/ui/alert';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { Checkbox } from '$lib/components/ui/checkbox';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import {
		Select,
		SelectContent,
		SelectItem,
		SelectTrigger
	} from '$lib/components/ui/select';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import {
		ChevronLeft,
		Copy,
		Download,
		ExternalLink,
		Pencil,
		Power,
		PowerOff,
		QrCode,
		Save,
		Trash2,
		TriangleAlert
	} from '@lucide/svelte';

	const RANGE_KEY = 'shrl:range:preset';

	let { code, teamId }: { code: string; teamId?: string } = $props();

	let link = $state<Link | null>(null);
	let team = $state<TeamDetail | null>(null);
	let me = $state<User | null>(null);
	let loading = $state(true);
	let error = $state('');

	let editDestination = $state('');
	let editRemark = $state('');
	let editForwardUTM = $state(false);
	let editExpiresAt = $state('');
	let editStartsAt = $state('');
	let editOpen = $state(false);
	let saving = $state(false);
	let saveError = $state('');
	let saved = $state(false);

	let analytics = $state<AnalyticsResponse | null>(null);
	let timeseries = $state<TimeseriesRow[]>([]);
	let prevAnalytics = $state<AnalyticsResponse | null>(null);
	let prevTimeseries = $state<TimeseriesRow[]>([]);
	let analyticsLoading = $state(true);
	let analyticsError = $state('');

	let sourceTab = $state('referrer');
	let envTab = $state('browser');
	let locTab = $state('country');
	let campaignTab = $state('utm_source');
	let sourceItems = $state<DashboardBreakdownItem[]>([]);
	let envItems = $state<DashboardBreakdownItem[]>([]);
	let locItems = $state<DashboardBreakdownItem[]>([]);
	let campaignItems = $state<DashboardBreakdownItem[]>([]);

	let dialogOpen = $state(false);
	let dialogInitial = $state('sources');
	let confirmRequest = $state<ConfirmRequest | null>(null);

	// Two-Link comparison: the picked Code, its fetched series, and the
	// candidate list; re-fetched whenever the range changes.
	let comparePick = $state('');
	let compareList = $state<Link[]>([]);
	let compareData = $state<CompareLink | null>(null);
	let compareLoading = $state(false);
	let compareError = $state('');
	let compareSeq = 0;

	let copied = $state(false);

	// Per-card fetch guards so a slow response for a previous tab can't
	// overwrite the tab the user has since switched to.
	let srcSeq = 0;
	let envSeq = 0;
	let locSeq = 0;
	let campSeq = 0;

	const baseURL = $derived(link?.base_url ?? '');
	const shortUrl = $derived(link ? `${baseURL}/${code}` : '');
	const backHref = $derived(teamId ? `/teams/${teamId}` : '/links');
	const backLabel = $derived(team ? team.name : 'All links');

	// The QR code for the short URL, generated in the browser once the Link
	// loads; shown in the card header and downloadable from the action row.
	// Per-session customization: colors, size, and margin, resettable.
	let qr = $state('');
	let qrError = $state('');
	const QR_DEFAULTS = { dark: '#000000', light: '#ffffff', width: 1024, margin: 2 };
	let qrDark = $state(QR_DEFAULTS.dark);
	let qrLight = $state(QR_DEFAULTS.light);
	// Select values are strings; convert at use time.
	let qrWidth = $state(String(QR_DEFAULTS.width));
	let qrMargin = $state(String(QR_DEFAULTS.margin));
	let qrOpen = $state(false);

	$effect(() => {
		if (!link) return;
		qr = '';
		qrError = '';
		// Depend on every option so any change regenerates the code.
		const opts = { dark: qrDark, light: qrLight, width: Number(qrWidth), margin: Number(qrMargin) };
		qrDataUrl(`${link.base_url}/${code}`, opts)
			.then((d) => (qr = d))
			.catch((e) => {
				qrError = (e as Error).message;
				// An unscannable color pair falls back to the defaults rather
				// than rendering a broken code.
				if (qrDark !== QR_DEFAULTS.dark || qrLight !== QR_DEFAULTS.light) {
					qrDark = QR_DEFAULTS.dark;
					qrLight = QR_DEFAULTS.light;
				}
			});
	});

	function resetQrOptions() {
		qrDark = QR_DEFAULTS.dark;
		qrLight = QR_DEFAULTS.light;
		qrWidth = String(QR_DEFAULTS.width);
		qrMargin = String(QR_DEFAULTS.margin);
	}

	function downloadQrPng() {
		if (!qr) return;
		const safe = baseURL.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '');
		downloadDataUrl(qr, `${safe}-${code}.png`);
	}

	const canManage = $derived(
		!!link &&
			(teamId
				? link.created_by === me?.username ||
					team?.members.find((m) => m.username === me?.username)?.role === 'owner'
				: true)
	);

	// Clear stale save feedback as soon as the user edits any field again.
	$effect(() => {
		editDestination;
		editRemark;
		editForwardUTM;
		editExpiresAt;
		editStartsAt;
		saved = false;
		saveError = '';
	});

	// Closing the edit sheet discards unsaved edits and re-reads the saved Link.
	$effect(() => {
		if (editOpen) return;
		editDestination = link?.destination ?? '';
		editRemark = link?.remark ?? '';
		editForwardUTM = link?.forward_utm ?? false;
		editExpiresAt = utcToLocalInput(link?.expires_at);
		editStartsAt = utcToLocalInput(link?.starts_at);
		saved = false;
		saveError = '';
	});

	// The URL query is the single source of truth for the range; the effect
	// rebuilds the range and refetches analytics on mount, on selection, and
	// on back/forward navigation (same pattern as the dashboard).
	let range = $state<DateRange>(rangeForPreset('7d'));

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
		loadAnalytics(next);
	});

	onMount(async () => {
		try {
			let l: Link;
			if (teamId) {
				const [ll, t, u] = await Promise.all([
					api.getLink(code),
					api.getTeam(teamId),
					api.me()
				]);
				l = ll;
				team = t;
				me = u;
			} else {
				l = await api.getLink(code);
			}
			link = l;
			editDestination = l.destination;
			editRemark = l.remark ?? '';
			editForwardUTM = l.forward_utm;
			editExpiresAt = utcToLocalInput(l.expires_at);
			editStartsAt = utcToLocalInput(l.starts_at);
			// Comparison candidates: every Link in scope except this one; a
			// failure just hides the picker.
			try {
				const all = teamId ? await api.listTeamLinks(teamId) : await api.listLinks();
				compareList = all.filter((l) => l.code !== code);
			} catch {
				compareList = [];
			}
		} catch (e) {
			error = (e as Error).message;
			loading = false;
			return;
		}
		loading = false;
	});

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

	async function loadDimension(
		dimension: string,
		from: string,
		to: string,
		limit?: number
	): Promise<DashboardBreakdownItem[]> {
		const b = await api.getBreakdowns(code, dimension, from, to, limit);
		const items: DashboardBreakdownItem[] = b.items.map((item) => {
			const e = Object.entries(item)[0];
			return { value: e?.[0] ?? 'unknown', visits: e?.[1] ?? 0, unique_visitors: 0 };
		});
		if (b.other > 0) {
			items.push({ value: 'Other', visits: b.other, unique_visitors: 0 });
		}
		return items;
	}

	async function loadAnalytics(r: DateRange) {
		analyticsLoading = true;
		analyticsError = '';
		// Invalidate any in-flight per-tab fetches; the refetch owns all four
		// breakdown lists for the current tabs.
		srcSeq++;
		envSeq++;
		locSeq++;
		campSeq++;
		const pr = previousRange(r);
		const prevReq = pr
			? Promise.all([
					api.getAnalytics(code, pr.from, pr.to),
					api.getTimeseries(code, pr.from, pr.to)
				]).catch(() => null)
			: Promise.resolve(null);
		try {
			const [a, ts, src, env, loc, camp, prev] = await Promise.all([
				api.getAnalytics(code, r.from, r.to),
				api.getTimeseries(code, r.from, r.to),
				loadDimension('referrer', r.from, r.to),
				loadDimension(envTab, r.from, r.to),
				loadDimension(locTab, r.from, r.to),
				loadDimension(campaignTab, r.from, r.to),
				prevReq
			]);
			analytics = a;
			timeseries = ts;
			sourceItems = src;
			envItems = env;
			locItems = loc;
			campaignItems = camp;
			prevAnalytics = prev?.[0] ?? null;
			prevTimeseries = prev?.[1] ?? [];
		} catch (e) {
			analyticsError = (e as Error).message;
		} finally {
			analyticsLoading = false;
		}
	}

	async function changeSourceTab(t: string) {
		sourceTab = t;
		const s = ++srcSeq;
		const items = await loadDimension(t, range.from, range.to);
		if (s === srcSeq) sourceItems = items;
	}

	async function changeEnvTab(t: string) {
		envTab = t;
		const s = ++envSeq;
		const items = await loadDimension(t, range.from, range.to);
		if (s === envSeq) envItems = items;
	}

	async function changeLocTab(t: string) {
		locTab = t;
		const s = ++locSeq;
		const items = await loadDimension(t, range.from, range.to);
		if (s === locSeq) locItems = items;
	}

	async function changeCampaignTab(t: string) {
		campaignTab = t;
		const s = ++campSeq;
		const items = await loadDimension(t, range.from, range.to);
		if (s === campSeq) campaignItems = items;
	}

	// Dialog sections fetch with limit 0 so every row (not just the top 10) is
	// available to the table and its CSV export.
	const sections: BreakdownSection[] = [
		{
			id: 'sources',
			label: 'Sources',
			fetcher: async () => ({ items: await loadDimension('referrer', range.from, range.to, 0) }),
			metric: () => 'visits'
		},
		{
			id: 'environment',
			label: 'Environment',
			children: [
				{ id: 'browser', label: 'Browser' },
				{ id: 'os', label: 'OS' },
				{ id: 'device', label: 'Device' }
			],
			fetcher: async (sub) => ({
				items: await loadDimension(sub ?? 'browser', range.from, range.to, 0)
			}),
			metric: () => 'visits'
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
			fetcher: async (sub) => ({
				items: await loadDimension(sub ?? 'country', range.from, range.to, 0)
			}),
			metric: () => 'visits'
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
			fetcher: async (sub) => ({
				items: await loadDimension(sub ?? 'utm_source', range.from, range.to, 0)
			}),
			metric: () => 'visits'
		}
	];

	const dialogConfig = $derived(
		dialogOpen ? { sections, initial: dialogInitial } : null
	);

	function openDialog(id: string) {
		dialogInitial = id;
		dialogOpen = true;
	}

	async function copyShortUrl() {
		if (!link) return;
		try {
			await navigator.clipboard.writeText(shortUrl);
			copied = true;
			setTimeout(() => (copied = false), 2000);
		} catch {
			/* clipboard unavailable */
		}
	}

	async function saveSettings() {
		saving = true;
		saveError = '';
		saved = false;
		try {
			// An empty input clears any existing expiry (explicit null); the API
			// treats omitted as keep and null as clear.
			const expiresAt = editExpiresAt ? (localInputToUTC(editExpiresAt) ?? null) : null;
			const startsAt = editStartsAt ? (localInputToUTC(editStartsAt) ?? null) : null;
			link = await api.updateLink(code, editDestination, editRemark, editForwardUTM, expiresAt, startsAt);
			editExpiresAt = utcToLocalInput(link.expires_at);
			editStartsAt = utcToLocalInput(link.starts_at);
			saved = true;
		} catch (e) {
			saveError = (e as Error).message;
		} finally {
			saving = false;
		}
	}

	async function enable() {
		if (!link) return;
		try {
			link = await api.setDisabled(code, false);
		} catch (e) {
			error = (e as Error).message;
		}
	}

	// The Disable and Delete actions confirm via an in-app dialog first.
	function confirmDisable() {
		confirmRequest = {
			title: 'Disable this Link?',
			description: `${baseURL}/${code} will stop redirecting and return 404 from the redirector. You can enable it again later.`,
			confirmLabel: 'Disable',
			action: async () => {
				if (!link) return;
				try {
					link = await api.setDisabled(code, true);
				} catch (e) {
					error = (e as Error).message;
				}
			}
		};
	}

	function confirmDelete() {
		confirmRequest = {
			title: 'Delete this Link?',
			description: `Permanently removes ${baseURL}/${code}. Its Code is never reused. This cannot be undone.`,
			confirmLabel: 'Delete',
			destructive: true,
			action: remove
		};
	}

	async function remove() {
		if (!link) return;
		try {
			await api.deleteLink(code);
			await goto(backHref);
		} catch (e) {
			error = (e as Error).message;
		}
	}

	const expired = $derived(isExpired(link?.expires_at));
	const scheduled = $derived(isScheduled(link?.starts_at));

	function exportTimeseries() {
		const rows = fillDailySeries(timeseries, range.from, range.to);
		downloadCsv(
			`shrl-visits-${range.from}_${range.to}.csv`,
			['day', 'visits', 'unique_visitors'],
			rows.map((r) => [r.day, r.visits, r.unique_visitors])
		);
	}

	const totalVisits = $derived(analytics?.window.visits ?? 0);
	const totalUniques = $derived(analytics?.window.unique_visitors ?? 0);
	const lifetimeVisits = $derived(analytics?.lifetime.visits ?? 0);
	const spanDays = $derived(
		Math.max(1, Math.round((Date.parse(range.to) - Date.parse(range.from)) / 86_400_000) + 1)
	);
	const visitsPerDay = $derived(Math.round((totalVisits / spanDays) * 10) / 10);
	const prevVisitsPerDay = $derived(
		prevAnalytics ? Math.round((prevAnalytics.window.visits / spanDays) * 10) / 10 : 0
	);
	const chartRows = $derived(bucketTimeseries(timeseries, range.from, range.to));
	const comparisonRows = $derived.by(() => {
		const pr = previousRange(range);
		if (!pr || !prevAnalytics || chartRows.length === 0) return undefined;
		return bucketTimeseries(prevTimeseries, pr.from, pr.to, chartRows.length);
	});
	const compareRows = $derived.by(() => {
		// The compare endpoint zero-fills every day in the range, so this
		// buckets the compared Link's own rows; same range, same day buckets,
		// therefore index-aligned with chartRows.
		if (!compareData) return undefined;
		return bucketTimeseries(compareData.timeseries, range.from, range.to);
	});
	const compareSeries = $derived.by(() => {
		if (!compareData || !compareRows) return undefined;
		return { code: compareData.code, rows: compareRows };
	});

	const chartDescription = $derived(
		range.preset === 'custom' ? `${range.from} → ${range.to}` : presetLabel(range.preset)
	);

	const metrics = $derived<Metric[]>([
		{
			label: 'Lifetime visits',
			value: analyticsLoading && !analytics ? '…' : lifetimeVisits,
			hint: 'Never pruned'
		},
		{
			label: 'Visits',
			value: analyticsLoading && !analytics ? '…' : totalVisits,
			hint: presetLabel(range.preset),
			delta:
				range.preset !== 'all' && prevAnalytics
					? { current: totalVisits, previous: prevAnalytics.window.visits }
					: undefined
		},
		{
			label: 'Unique visitors',
			value: analyticsLoading && !analytics ? '…' : totalUniques,
			hint: presetLabel(range.preset),
			delta:
				range.preset !== 'all' && prevAnalytics
					? { current: totalUniques, previous: prevAnalytics.window.unique_visitors }
					: undefined
		},
		{
			label: 'Visits per day',
			value: analyticsLoading && !analytics ? '…' : visitsPerDay,
			hint: 'Average in range',
			delta:
				range.preset !== 'all' && prevAnalytics
					? { current: visitsPerDay, previous: prevVisitsPerDay }
					: undefined
		}
	]);

	// Fetch the compared Link's series whenever the pick or range changes;
	// hidden for All time (no bounded window to align on).
	$effect(() => {
		if (range.preset === 'all' || !comparePick) {
			compareData = null;
			return;
		}
		const seq = ++compareSeq;
		compareLoading = true;
		compareError = '';
		api.compareLinks(code, comparePick, range.from, range.to)
			.then((res) => {
				if (seq === compareSeq) {
					compareData = res.find((r) => r.code === comparePick) ?? null;
				}
			})
			.catch((e) => {
				if (seq === compareSeq) {
					compareData = null;
					compareError = (e as Error).message;
				}
			})
			.finally(() => {
				if (seq === compareSeq) compareLoading = false;
			});
	});
</script>

<svelte:head>
	<title>{baseURL ? `${baseURL}/${code}` : 'Link'} - shrl.io</title>
</svelte:head>

{#if loading}
	<div class="space-y-4">
		<Skeleton class="h-4 w-24" />
		<Skeleton class="h-32 w-full rounded-xl" />
		<div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
			{#each [0, 1, 2, 3] as i (i)}
				<div class="h-28 animate-pulse rounded-xl border bg-card"></div>
			{/each}
		</div>
		<div class="grid grid-cols-12 gap-4">
			<div class="col-span-12 h-80 animate-pulse rounded-xl border bg-card xl:col-span-8"></div>
			<div class="col-span-12 h-80 animate-pulse rounded-xl border bg-card xl:col-span-4"></div>
		</div>
	</div>
{:else if error}
	<Alert variant="destructive">
		<TriangleAlert class="size-4" />
		<AlertTitle>Failed to load Link</AlertTitle>
		<AlertDescription>{error}</AlertDescription>
	</Alert>
{:else if link}
	<div class="space-y-4">
		<div>
			<a
				href={backHref}
				class="mb-3 inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground"
			>
				<ChevronLeft class="size-4" /> {backLabel}
			</a>
			<div class="rounded-xl border bg-card shadow-xs">
				<div class="flex flex-wrap items-start justify-between gap-4 p-5">
					<div class="min-w-0 flex-1">
						<div class="flex flex-wrap items-center gap-2">
							<h1 class="min-w-0 font-mono text-[18px] font-semibold break-all tracking-tight">
								{baseURL}/{code}
							</h1>
							{#if link.disabled}
								<Badge variant="secondary">Disabled</Badge>
							{/if}
							{#if expired}
								<Badge variant="destructive">Expired</Badge>
							{/if}
							{#if scheduled}
								<Badge variant="default">Scheduled</Badge>
							{/if}
							{#if !link.disabled && !expired && !scheduled}
								<Badge variant="success">Active</Badge>
							{/if}
						</div>
						<div class="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
							<a
								href={link.destination}
								target="_blank"
								rel="noopener"
								class="max-w-full truncate text-link hover:underline sm:max-w-[640px]"
								title={link.destination}
							>
								{link.destination}
							</a>
						</div>
						<p class="mt-2 text-xs text-muted-foreground">
							Created {friendlyDate(link.created_at)} · Updated {friendlyDate(link.updated_at)}
							{#if link.starts_at}
								· {scheduled ? 'Starts' : 'Started'} {friendlyDateTime(link.starts_at)}
							{/if}
							{#if link.expires_at}
								· {expired ? 'Expired' : 'Expires'} {friendlyDateTime(link.expires_at)}
							{/if}
						</p>
						{#if link.remark}
							<p class="mt-2 text-[13px] text-foreground/90">{link.remark}</p>
						{/if}
						{#if teamId && !canManage}
							<p class="mt-2 text-xs text-muted-foreground">
								Read-only, managed by its Creator or a Team Owner.
							</p>
						{/if}
					</div>

					<button
						type="button"
						class="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-white p-1.5 transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-ring/50"
						title="Open QR code"
						aria-label="Open QR code"
						onclick={() => (qrOpen = true)}
					>
						{#if qr}
							<img src={qr} alt={`QR code for ${shortUrl}`} class="size-full object-contain" />
						{:else if qrError}
							<span class="text-center text-[10px] text-muted-foreground">QR unavailable</span>
						{:else}
							<span class="size-full animate-pulse rounded-md bg-muted"></span>
						{/if}
					</button>
				</div>

				<div class="flex flex-wrap items-center gap-2 border-t border-border/70 px-5 py-3">
					<Button class="gap-1.5" onclick={copyShortUrl}>
						<Copy class="size-4" /> {copied ? 'Copied!' : 'Copy short URL'}
					</Button>
					<Button
						variant="outline"
						class="gap-1.5"
						href={link.destination}
						target="_blank"
						rel="noopener"
					>
						<ExternalLink class="size-4" /> Open destination
					</Button>
					<Button variant="outline" class="gap-1.5" onclick={() => (qrOpen = true)}>
						<QrCode class="size-4" /> QR code
					</Button>
					{#if canManage}
						<Button
							variant="outline"
							class="gap-1.5"
							onclick={() => (editOpen = true)}
						>
							<Pencil class="size-4" /> Edit
						</Button>
					{/if}
				</div>
			</div>
		</div>

		<div>
			<div class="mb-4 flex flex-wrap items-center justify-between gap-2">
				<div>
					<h2 class="text-xl font-semibold tracking-tight">Analytics</h2>
					<p class="mt-0.5 text-sm text-muted-foreground">{chartDescription}</p>
				</div>
				<RangeSelect value={range} onchange={applyRange} />
			</div>

			{#if analyticsError}
				<Alert variant="destructive" class="mb-4">
					<TriangleAlert class="size-4" />
					<AlertDescription>{analyticsError}</AlertDescription>
				</Alert>
			{/if}

			<div class="space-y-4">
				<MetricsStrip {metrics} />

				<div class="grid grid-cols-12 gap-4">
					<Panel
						title="Visits & Visitors"
						description={chartDescription}
						class="col-span-12 xl:col-span-8"
					>
						{#snippet actions()}
							{#if range.preset !== 'all' && compareList.length > 0}
								<Select type="single" bind:value={comparePick}>
									<SelectTrigger size="sm" class="w-44" aria-label="Compare with another Link">
										<span data-slot="select-value">
											{comparePick ? `vs ${comparePick}` : 'Compare…'}
										</span>
									</SelectTrigger>
									<SelectContent>
										{#each compareList as l (l.code)}
											<SelectItem
												value={l.code}
												label={l.remark ? `${l.code} — ${l.remark}` : l.code}
											/>
										{/each}
									</SelectContent>
								</Select>
							{/if}
							<Button
								variant="outline"
								size="sm"
								class="gap-1.5"
								disabled={!analytics}
								onclick={exportTimeseries}
							>
								<Download class="size-3.5" /> Export CSV
							</Button>
						{/snippet}

						{#if compareError}
							<Alert variant="destructive" class="mb-4">
								<TriangleAlert class="size-4" />
								<AlertDescription>{compareError}</AlertDescription>
							</Alert>
						{/if}
						{#if analyticsLoading && !analytics}
							<Skeleton class="h-60 w-full" />
						{:else if totalVisits === 0 && !compareData}
							<VisitsEmptyState scope="link" />
						{:else}
							{#if compareLoading}
								<p class="mb-2 text-xs text-muted-foreground">Loading comparison…</p>
							{/if}
							<StatsChart rows={chartRows} comparison={comparisonRows} compare={compareSeries} />
						{/if}
					</Panel>

					<div class="col-span-12 flex xl:col-span-4">
						<BreakdownTable
							title="Sources"
							items={sourceItems}
							metric="visits"
							showVisitors={false}
							onMore={() => openDialog('sources')}
						/>
					</div>
				</div>

				<div class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
					<BreakdownTable
						title="Environment"
						items={envItems}
						tabs={['browser', 'os', 'device']}
						active={envTab}
						onTabChange={changeEnvTab}
						metric="visits"
						showVisitors={false}
						onMore={() => openDialog('environment')}
					/>
					<BreakdownTable
						title="Location"
						items={locItems}
						tabs={['country', 'region', 'city']}
						active={locTab}
						onTabChange={changeLocTab}
						metric="visits"
						showVisitors={false}
						valueFormatter={(v) => (locTab === 'country' ? countryLabel(v) : v)}
						onMore={() => openDialog('location')}
					/>
					<BreakdownTable
						title="Campaigns"
						items={campaignItems}
						tabs={[
							{ id: 'utm_source', label: 'source' },
							{ id: 'utm_medium', label: 'medium' },
							{ id: 'utm_campaign', label: 'campaign' },
							{ id: 'utm_term', label: 'term' },
							{ id: 'utm_content', label: 'content' },
							{ id: 'utm_id', label: 'id' }
						]}
						active={campaignTab}
						onTabChange={changeCampaignTab}
						metric="visits"
						showVisitors={false}
						onMore={() => openDialog('campaigns')}
					/>
				</div>

				<WorldMap from={range.from} to={range.to} {code} />
			</div>
		</div>
	</div>

	<Sheet bind:open={qrOpen} title="QR code" description={shortUrl} widthClass="sm:max-w-md">
		<div class="space-y-5 p-5">
			<div class="flex items-center justify-center rounded-xl border bg-muted/30 p-5">
				{#if qr}
					<img
						src={qr}
						alt={`QR code for ${shortUrl}`}
						class="size-56 rounded-lg border bg-white p-2 object-contain"
					/>
				{:else if qrError}
					<p class="py-10 text-center text-xs text-destructive">{qrError}</p>
				{:else}
					<div class="size-56 animate-pulse rounded-lg bg-muted"></div>
				{/if}
			</div>

			<div class="grid grid-cols-2 gap-4">
				<div class="space-y-1.5">
					<Label for="qr-dark">Foreground</Label>
					<input
						id="qr-dark"
						type="color"
						bind:value={qrDark}
						class="h-9 w-full cursor-pointer rounded-lg border bg-card p-1"
					/>
				</div>
				<div class="space-y-1.5">
					<Label for="qr-light">Background</Label>
					<input
						id="qr-light"
						type="color"
						bind:value={qrLight}
						class="h-7 w-full cursor-pointer rounded-md border bg-card p-0.5"
					/>
				</div>
				<div class="space-y-1.5">
					<Label for="qr-width">PNG size</Label>
					<Select type="single" bind:value={qrWidth}>
						<SelectTrigger id="qr-width" class="w-full">
							<span data-slot="select-value">{qrWidth} px</span>
						</SelectTrigger>
						<SelectContent>
							<SelectItem value="256" label="256 px" />
							<SelectItem value="512" label="512 px" />
							<SelectItem value="1024" label="1024 px" />
						</SelectContent>
					</Select>
				</div>
				<div class="space-y-1.5">
					<Label for="qr-margin">Margin</Label>
					<Select type="single" bind:value={qrMargin}>
						<SelectTrigger id="qr-margin" class="w-full">
							<span data-slot="select-value">{qrMargin} modules</span>
						</SelectTrigger>
						<SelectContent>
							<SelectItem value="0" label="0 modules" />
							<SelectItem value="1" label="1 module" />
							<SelectItem value="2" label="2 modules" />
							<SelectItem value="4" label="4 modules" />
						</SelectContent>
					</Select>
				</div>
			</div>

			<div class="flex items-center justify-between gap-2 border-t pt-4">
				<Button variant="ghost" onclick={resetQrOptions}>Reset defaults</Button>
				<Button class="gap-1.5" disabled={!qr} onclick={downloadQrPng}>
					<Download class="size-4" /> Download PNG
				</Button>
			</div>
		</div>
	</Sheet>

	<Sheet
		bind:open={editOpen}
		title="Edit Link"
		description={`${baseURL}/${code}`}
		widthClass="sm:max-w-lg"
	>
		<form
			onsubmit={(e) => {
				e.preventDefault();
				saveSettings();
			}}
			class="flex flex-col gap-5 p-5"
		>
			{#if saveError}
				<Alert variant="destructive">
					<TriangleAlert class="size-4" />
					<AlertDescription>{saveError}</AlertDescription>
				</Alert>
			{/if}

			<div class="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
				<div class="space-y-1.5 sm:col-span-2">
					<Label for="destination">Destination URL</Label>
					<Input
						id="destination"
						bind:value={editDestination}
						class="w-full"
						required
						disabled={!canManage}
					/>
				</div>
				<div class="space-y-1.5 sm:col-span-2">
					<Label for="remark">Remark (optional)</Label>
					<Input
						id="remark"
						bind:value={editRemark}
						placeholder="What this Link is for"
						disabled={!canManage}
					/>
				</div>
				<div class="space-y-1.5">
					<Label for="expires-at">Expires at (optional, local time)</Label>
					<div class="flex gap-2">
						<Input
							id="expires-at"
							type="datetime-local"
							bind:value={editExpiresAt}
							class="w-full"
							disabled={!canManage}
						/>
						{#if editExpiresAt && canManage}
							<Button type="button" variant="outline" size="sm" onclick={() => (editExpiresAt = '')}>
								Clear
							</Button>
						{/if}
					</div>
					<p class="text-xs text-muted-foreground">
						Leave empty for no expiry. Expired Links return 404 and preserve their data.
					</p>
				</div>
				<div class="space-y-1.5">
					<Label for="starts-at">Starts at (optional, local time)</Label>
					<div class="flex gap-2">
						<Input
							id="starts-at"
							type="datetime-local"
							bind:value={editStartsAt}
							class="w-full"
							disabled={!canManage}
						/>
						{#if editStartsAt && canManage}
							<Button type="button" variant="outline" size="sm" onclick={() => (editStartsAt = '')}>
								Clear
							</Button>
						{/if}
					</div>
					<p class="text-xs text-muted-foreground">
						Leave empty to go live now. Scheduled Links return 404 until their start time.
					</p>
				</div>
				<div class="flex items-start gap-2 sm:col-span-2">
					<Checkbox
						id="forward-utm"
						bind:checked={editForwardUTM}
						disabled={!canManage}
						class="mt-0.5"
					/>
					<Label for="forward-utm" class="font-normal leading-snug text-[13px] text-muted-foreground">
						Forward UTM parameters from the short URL to the Destination
					</Label>
				</div>
			</div>

			<div class="rounded-xl border bg-muted/30 p-4">
				<p class="text-sm font-semibold">
					{link.disabled
						? 'Currently Disabled'
						: expired
							? 'Currently Expired'
							: scheduled
								? 'Currently Scheduled'
								: 'Currently Active'}
				</p>
				<p class="mt-1 text-xs text-muted-foreground">
					{link.disabled
						? 'This Link returns 404 from the redirector. Enable it to restore redirects.'
						: expired
							? 'This Link has expired and returns 404. Extend or clear its expiry to restore redirects.'
							: scheduled
								? 'This Link returns 404 until its start time, then goes live automatically.'
								: 'This Link redirects visitors to its Destination.'}
				</p>
				{#if canManage}
					<div class="mt-3">
						{#if link.disabled}
							<Button size="sm" onclick={enable}>
								<Power class="size-3.5" /> Enable
							</Button>
						{:else}
							<Button variant="secondary" size="sm" onclick={confirmDisable}>
								<PowerOff class="size-3.5" /> Disable
							</Button>
						{/if}
					</div>
				{/if}
			</div>

			{#if canManage}
				<div class="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
					<Button variant="destructive" type="button" onclick={confirmDelete}>
						<Trash2 class="size-4" /> Delete
					</Button>
					<div class="flex items-center gap-2">
						{#if saved}
							<p class="text-xs text-success">Link saved.</p>
						{/if}
						<Button type="submit" disabled={saving}>
							<Save class="size-4" /> {saving ? 'Saving…' : 'Save'}
						</Button>
					</div>
				</div>
			{/if}
		</form>
	</Sheet>
{/if}

<BreakdownDialog
	open={dialogOpen}
	config={dialogConfig}
	showVisitors={false}
	exportRange={{ from: range.from, to: range.to }}
	onclose={() => (dialogOpen = false)}
/>

<ConfirmDialog request={confirmRequest} onclose={() => (confirmRequest = null)} />
