<script lang="ts">
	import { onDestroy } from 'svelte';
	import type { Link } from '$lib/types';
	import Panel from '$lib/components/Panel.svelte';
	import SegmentedControl from '$lib/components/SegmentedControl.svelte';
	import { Alert, AlertDescription, AlertTitle } from '$lib/components/ui/alert';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import {
		ArrowDown,
		ArrowUp,
		ArrowUpDown,
		Check,
		Copy,
		Link2,
		Search,
		TriangleAlert
	} from '@lucide/svelte';
	import { isExpired, isScheduled, relativeDate } from '$lib/utils';

	// The shared management surface for both Personal and Team Links. The pages
	// own the data loading and the create flow; this component owns the
	// toolbar, filtering, sorting, dense table (and its stacked mobile view),
	// and the empty/loading/error states so the two surfaces cannot drift.
	let {
		links,
		loading,
		error = '',
		hrefPrefix,
		searchable = true,
		emptyHint = 'Shorten a Destination under one of the registered Base URLs with the Create Link button above.'
	}: {
		links: Link[];
		loading: boolean;
		error?: string;
		hrefPrefix: string;
		searchable?: boolean;
		emptyHint?: string;
	} = $props();

	let query = $state('');
	type StatusFilter = 'all' | 'active' | 'scheduled' | 'expired' | 'disabled';
	let statusFilter = $state<StatusFilter>('all');
	let copiedCode = $state('');
	let copyTimer: ReturnType<typeof setTimeout> | undefined;

	type SortKey = 'link' | 'destination' | 'status' | 'visits' | 'created';
	let sortKey = $state<SortKey>('created');
	let sortDir = $state<'asc' | 'desc'>('desc');

	onDestroy(() => {
		if (copyTimer) clearTimeout(copyTimer);
	});

	function statusOf(l: Link): Exclude<StatusFilter, 'all'> {
		if (l.disabled) return 'disabled';
		if (isExpired(l.expires_at)) return 'expired';
		if (isScheduled(l.starts_at)) return 'scheduled';
		return 'active';
	}

	const statusRank: Record<Exclude<StatusFilter, 'all'>, number> = {
		active: 0,
		scheduled: 1,
		expired: 2,
		disabled: 3
	};

	const counts = $derived.by(() => {
		const out: Record<StatusFilter, number> = {
			all: links.length,
			active: 0,
			scheduled: 0,
			expired: 0,
			disabled: 0
		};
		for (const l of links) out[statusOf(l)]++;
		return out;
	});

	const statusOptions = $derived([
		{ id: 'all', label: `All ${counts.all}` },
		{ id: 'active', label: `Active ${counts.active}` },
		{ id: 'scheduled', label: `Scheduled ${counts.scheduled}` },
		{ id: 'expired', label: `Expired ${counts.expired}` },
		{ id: 'disabled', label: `Disabled ${counts.disabled}` }
	]);

	const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

	const filtered = $derived.by(() => {
		let out = links;
		if (statusFilter !== 'all') {
			out = out.filter((l) => statusOf(l) === statusFilter);
		}
		const q = query.trim().toLowerCase();
		if (q !== '') {
			out = out.filter(
				(l) =>
					`${l.base_url}/${l.code}`.toLowerCase().includes(q) ||
					l.destination.toLowerCase().includes(q) ||
					l.remark.toLowerCase().includes(q)
			);
		}
		const rows = [...out];
		const factor = sortDir === 'asc' ? 1 : -1;
		rows.sort((a, b) => {
			switch (sortKey) {
				case 'link':
					return factor * collator.compare(`${a.base_url}/${a.code}`, `${b.base_url}/${b.code}`);
				case 'destination':
					return factor * collator.compare(a.destination, b.destination);
				case 'status':
					return factor * (statusRank[statusOf(a)] - statusRank[statusOf(b)]);
				case 'visits':
					return factor * ((a.visits ?? 0) - (b.visits ?? 0));
				case 'created':
					return factor * ((Date.parse(a.created_at) || 0) - (Date.parse(b.created_at) || 0));
			}
		});
		return rows;
	});

	const sortMessage = $derived(
		`Sorted by ${sortKey}, ${sortDir === 'asc' ? 'ascending' : 'descending'}, ${filtered.length} links`
	);

	function setSort(key: SortKey) {
		if (sortKey === key) {
			sortDir = sortDir === 'asc' ? 'desc' : 'asc';
		} else {
			sortKey = key;
			sortDir = key === 'visits' || key === 'created' ? 'desc' : 'asc';
		}
	}

	function ariaSort(key: SortKey): 'ascending' | 'descending' | undefined {
		if (sortKey !== key) return undefined;
		return sortDir === 'asc' ? 'ascending' : 'descending';
	}

	async function copyShortUrl(link: Link) {
		try {
			await navigator.clipboard.writeText(`${link.base_url}/${link.code}`);
			copiedCode = link.code;
			if (copyTimer) clearTimeout(copyTimer);
			copyTimer = setTimeout(() => (copiedCode = ''), 2000);
		} catch {
			/* clipboard unavailable */
		}
	}

	const fmt = $derived((n: number) => n.toLocaleString('en-US'));

	function clearFilters() {
		query = '';
		statusFilter = 'all';
	}
</script>

<div class="space-y-4">
	{#if error}
		<Alert variant="destructive">
			<TriangleAlert class="size-4" />
			<AlertTitle>Failed to load Links</AlertTitle>
			<AlertDescription>{error}</AlertDescription>
		</Alert>
	{/if}

	{#if loading}
		<Panel bodyClass="p-0">
			<div class="flex items-center gap-2 border-b border-border/70 px-4 py-3">
				<Skeleton class="h-9 w-56" />
				<Skeleton class="h-9 w-64" />
			</div>
			<div class="divide-y divide-border/70">
				{#each [0, 1, 2, 3, 4, 5] as i (i)}
					<div class="flex items-center gap-4 px-4 py-3.5">
						<Skeleton class="h-4 w-48" />
						<Skeleton class="h-4 flex-1" />
						<Skeleton class="h-4 w-14" />
						<Skeleton class="h-4 w-16" />
					</div>
				{/each}
			</div>
		</Panel>
	{:else if links.length === 0}
		<div class="rounded-xl border bg-card shadow-xs">
			<div class="flex flex-col items-center gap-2.5 px-4 py-14 text-center">
				<span class="flex size-11 items-center justify-center rounded-full bg-link/10 text-link">
					<Link2 class="size-5" />
				</span>
				<h2 class="text-lg font-semibold tracking-tight">No Links yet</h2>
				<p class="max-w-sm text-sm text-muted-foreground">{emptyHint}</p>
			</div>
		</div>
	{:else}
		<Panel bodyClass="p-0">
			<div class="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border/70 px-4 py-3">
				{#if searchable}
					<div class="relative w-full max-w-72">
						<Search
							class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
						/>
						<Input
							bind:value={query}
							type="search"
							placeholder="Search codes, URLs, remarks"
							class="pl-9"
							aria-label="Search links"
							name="search"
						/>
					</div>
				{/if}
				<SegmentedControl
					items={statusOptions}
					value={statusFilter}
					onchange={(id) => (statusFilter = id as StatusFilter)}
					label="Filter links by status"
				/>
				<p class="num ml-auto text-xs text-muted-foreground">
					{filtered.length} of {links.length} {links.length === 1 ? 'link' : 'links'} ·
					{counts.active} active
				</p>
			</div>

			{#if filtered.length === 0}
				<div class="flex flex-col items-center gap-2 px-4 py-14 text-center">
					<Search class="size-5 text-muted-foreground" />
					<p class="text-sm font-medium">
						{query.trim() === '' ? 'No Links with this status' : 'No Links match your search'}
					</p>
					<Button variant="ghost" size="sm" onclick={clearFilters}>Clear filters</Button>
				</div>
			{:else}
				<p role="status" class="sr-only">{sortMessage}</p>

				<!-- Desktop: dense semantic table with sortable headers. -->
				<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
				<div
					class="hidden overflow-x-auto md:block"
					role="region"
					aria-label="Links table"
					tabindex="0"
				>
					<table class="w-full min-w-[880px] table-fixed text-[13px]">
						<thead class="sticky top-0 z-10 bg-muted">
							<tr class="border-b border-border/70">
								<th scope="col" aria-sort={ariaSort('link')} class="group/th w-[280px] px-4">
									<button
										type="button"
										{...({ 'aria-description': 'Sortable' } as Record<string, string>)}
										class="flex h-10 w-full items-center gap-1 text-left text-xs font-medium text-muted-foreground hover:text-foreground"
										onclick={() => setSort('link')}
									>
										Short URL
										{#if sortKey === 'link'}
											{#if sortDir === 'asc'}
												<ArrowUp class="size-3" aria-hidden="true" />
											{:else}
												<ArrowDown class="size-3" aria-hidden="true" />
											{/if}
										{:else}
											<ArrowUpDown class="size-3 opacity-0 group-hover/th:opacity-50" aria-hidden="true" />
										{/if}
									</button>
								</th>
								<th scope="col" aria-sort={ariaSort('destination')} class="group/th px-4">
									<button
										type="button"
										{...({ 'aria-description': 'Sortable' } as Record<string, string>)}
										class="flex h-10 w-full items-center gap-1 text-left text-xs font-medium text-muted-foreground hover:text-foreground"
										onclick={() => setSort('destination')}
									>
										Destination
										{#if sortKey === 'destination'}
											{#if sortDir === 'asc'}
												<ArrowUp class="size-3" aria-hidden="true" />
											{:else}
												<ArrowDown class="size-3" aria-hidden="true" />
											{/if}
										{:else}
											<ArrowUpDown class="size-3 opacity-0 group-hover/th:opacity-50" aria-hidden="true" />
										{/if}
									</button>
								</th>
								<th scope="col" class="w-[150px] px-4 text-left text-xs font-medium text-muted-foreground">
									Remark
								</th>
								<th scope="col" aria-sort={ariaSort('status')} class="group/th w-[124px] px-4">
									<button
										type="button"
										{...({ 'aria-description': 'Sortable' } as Record<string, string>)}
										class="flex h-10 w-full items-center gap-1 text-left text-xs font-medium text-muted-foreground hover:text-foreground"
										onclick={() => setSort('status')}
									>
										Status
										{#if sortKey === 'status'}
											{#if sortDir === 'asc'}
												<ArrowUp class="size-3" aria-hidden="true" />
											{:else}
												<ArrowDown class="size-3" aria-hidden="true" />
											{/if}
										{:else}
											<ArrowUpDown class="size-3 opacity-0 group-hover/th:opacity-50" aria-hidden="true" />
										{/if}
									</button>
								</th>
								<th
									scope="col"
									aria-sort={ariaSort('visits')}
									class="group/th w-[84px] px-4 text-right"
								>
									<button
										type="button"
										{...({ 'aria-description': 'Sortable' } as Record<string, string>)}
										class="flex h-10 w-full items-center justify-end gap-1 text-right text-xs font-medium text-muted-foreground hover:text-foreground"
										onclick={() => setSort('visits')}
									>
										Visits
										{#if sortKey === 'visits'}
											{#if sortDir === 'asc'}
												<ArrowUp class="size-3" aria-hidden="true" />
											{:else}
												<ArrowDown class="size-3" aria-hidden="true" />
											{/if}
										{:else}
											<ArrowUpDown class="size-3 opacity-0 group-hover/th:opacity-50" aria-hidden="true" />
										{/if}
									</button>
								</th>
								<th
									scope="col"
									aria-sort={ariaSort('created')}
									class="group/th w-[120px] px-4 text-right"
								>
									<button
										type="button"
										{...({ 'aria-description': 'Sortable' } as Record<string, string>)}
										class="flex h-10 w-full items-center justify-end gap-1 text-right text-xs font-medium text-muted-foreground hover:text-foreground"
										onclick={() => setSort('created')}
									>
										Created
										{#if sortKey === 'created'}
											{#if sortDir === 'asc'}
												<ArrowUp class="size-3" aria-hidden="true" />
											{:else}
												<ArrowDown class="size-3" aria-hidden="true" />
											{/if}
										{:else}
											<ArrowUpDown class="size-3 opacity-0 group-hover/th:opacity-50" aria-hidden="true" />
										{/if}
									</button>
								</th>
								<th scope="col" class="w-[52px] px-4">
									<span class="sr-only">Actions</span>
								</th>
							</tr>
						</thead>
						<tbody>
							{#each filtered as link (link.code)}
								<tr class="border-b border-border/60 transition-colors last:border-0 hover:bg-muted/40">
									<td class="px-4 py-2.5">
										<a
											href={`${hrefPrefix}/${encodeURIComponent(link.code)}`}
											class="block truncate font-mono text-[13px] font-medium text-link hover:underline"
											title={`${link.base_url}/${link.code}`}
										>
											{link.base_url}/{link.code}
										</a>
									</td>
									<td class="px-4 py-2.5">
										<div class="truncate" title={link.destination}>{link.destination}</div>
									</td>
									<td class="px-4 py-2.5">
										{#if link.remark}
											<div class="truncate text-xs text-muted-foreground" title={link.remark}>
												{link.remark}
											</div>
										{:else}
											<span class="text-xs text-muted-foreground/60">—</span>
										{/if}
									</td>
									<td class="px-4 py-2.5">
										<span class="flex flex-wrap items-center gap-1">
											{#if link.disabled}
												<Badge variant="secondary">Disabled</Badge>
											{/if}
											{#if isExpired(link.expires_at)}
												<Badge variant="destructive">Expired</Badge>
											{/if}
											{#if isScheduled(link.starts_at)}
												<Badge variant="default">Scheduled</Badge>
											{/if}
											{#if !link.disabled && !isExpired(link.expires_at) && !isScheduled(link.starts_at)}
												<Badge variant="success">Active</Badge>
											{/if}
										</span>
									</td>
									<td class="num px-4 py-2.5 text-right" title="Visits over the link's lifetime">
										{fmt(link.visits ?? 0)}
									</td>
									<td
										class="num px-4 py-2.5 text-right text-xs text-muted-foreground"
										title={link.created_at.slice(0, 10)}
									>
										{relativeDate(link.created_at)}
									</td>
									<td class="px-4 py-2.5 text-right">
										<Button
											variant="ghost"
											size="icon-sm"
											onclick={() => copyShortUrl(link)}
											aria-label={copiedCode === link.code ? 'Copied' : 'Copy short URL'}
											title="Copy short URL"
										>
											{#if copiedCode === link.code}
												<Check class="size-3.5 text-success" />
											{:else}
												<Copy class="size-3.5" />
											{/if}
										</Button>
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>

				<!-- Mobile: stacked rows keep every field and action legible. -->
				<div class="divide-y divide-border/70 md:hidden">
					{#each filtered as link (link.code)}
						<div class="space-y-2 px-4 py-3.5">
							<div class="flex items-start justify-between gap-2">
								<a
									href={`${hrefPrefix}/${encodeURIComponent(link.code)}`}
									class="min-w-0 font-mono text-[13px] font-medium break-all text-link hover:underline"
								>
									{link.base_url}/{link.code}
								</a>
								<Button
									variant="ghost"
									size="icon-sm"
									class="-mr-1 -mt-1"
									onclick={() => copyShortUrl(link)}
									aria-label={copiedCode === link.code ? 'Copied' : 'Copy short URL'}
									title="Copy short URL"
								>
									{#if copiedCode === link.code}
										<Check class="size-3.5 text-success" />
									{:else}
										<Copy class="size-3.5" />
									{/if}
								</Button>
							</div>
							<p class="truncate text-xs text-muted-foreground">{link.destination}</p>
							{#if link.remark}
								<p class="truncate text-xs text-muted-foreground/80">{link.remark}</p>
							{/if}
							<div class="flex flex-wrap items-center gap-1.5">
								{#if link.disabled}
									<Badge variant="secondary">Disabled</Badge>
								{/if}
								{#if isExpired(link.expires_at)}
									<Badge variant="destructive">Expired</Badge>
								{/if}
								{#if isScheduled(link.starts_at)}
									<Badge variant="default">Scheduled</Badge>
								{/if}
								{#if !link.disabled && !isExpired(link.expires_at) && !isScheduled(link.starts_at)}
									<Badge variant="success">Active</Badge>
								{/if}
								<span class="num ml-auto text-xs text-muted-foreground" title={link.created_at.slice(0, 10)}>
									{fmt(link.visits ?? 0)} visits · {relativeDate(link.created_at)}
								</span>
							</div>
						</div>
					{/each}
				</div>
			{/if}
		</Panel>
	{/if}
</div>
