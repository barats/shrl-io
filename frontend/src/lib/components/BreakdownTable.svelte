<script lang="ts">
	import Panel from '$lib/components/Panel.svelte';
	import SegmentedControl from '$lib/components/SegmentedControl.svelte';
	import VisitsEmptyState from '$lib/components/VisitsEmptyState.svelte';
	import type { DashboardBreakdownItem } from '$lib/types';
	import { ChevronRight } from '@lucide/svelte';

	// Dense breakdown table replacing the old bar-list card: a compact header
	// with tab toggles, semantic columns, inline share bars, and a "View all"
	// footer that opens the drill-down sheet.
	const visibleRows = 7;

	let {
		title,
		items,
		tabs = [],
		active,
		onTabChange,
		valueFormatter,
		hrefs = {},
		metric = 'visitors',
		showVisitors = true,
		showRank = false,
		onMore
	}: {
		title: string;
		items: DashboardBreakdownItem[];
		tabs?: Array<string | { id: string; label: string }>;
		active?: string;
		onTabChange?: (tab: string) => void;
		valueFormatter?: (value: string) => string;
		hrefs?: Record<string, string>;
		metric?: 'visits' | 'visitors';
		showVisitors?: boolean;
		showRank?: boolean;
		onMore?: () => void;
	} = $props();

	const display = $derived((v: string) => (valueFormatter ? valueFormatter(v) : v));
	const metricKey = $derived(metric === 'visits' ? 'visits' : 'unique_visitors');
	const maxMetric = $derived(Math.max(1, ...items.map((it) => it[metricKey])));
	const shown = $derived(items.slice(0, visibleRows));
	const fmt = $derived((n: number) => n.toLocaleString('en-US'));
</script>

<Panel {title} bodyClass="p-0" class="h-full w-full">
	{#snippet actions()}
		{#if tabs.length > 1}
			<SegmentedControl
				items={tabs}
				value={active}
				onchange={(id) => onTabChange?.(id)}
				label={title}
			/>
		{/if}
	{/snippet}

	{#if items.length === 0}
		<div class="p-4">
			<VisitsEmptyState compact />
		</div>
	{:else}
		<table class="w-full table-fixed text-[13px]">
			<thead>
				<tr class="border-b border-border/70 bg-muted/30">
					{#if showRank}
						<th class="w-8 px-4 py-2 text-left text-xs font-medium text-muted-foreground">
							#
						</th>
					{/if}
					<th class="px-4 py-2 text-left text-xs font-medium text-muted-foreground">
						Item
					</th>
					<th class="w-16 px-4 py-2 text-right text-xs font-medium text-muted-foreground">
						Visits
					</th>
					{#if showVisitors}
						<th class="w-20 px-4 py-2 text-right text-xs font-medium text-muted-foreground">
							Visitors
						</th>
					{/if}
				</tr>
			</thead>
			<tbody>
				{#each shown as item, i (item.value)}
					<tr class="border-b border-border/60 last:border-0 hover:bg-muted/40">
						{#if showRank}
							<td class="num px-4 py-2.5 text-xs text-muted-foreground">{i + 1}</td>
						{/if}
						<td class="min-w-0 px-4 py-2.5">
							<div class="flex min-w-0 flex-col gap-1.5">
								<span class="truncate font-medium">
									{#if hrefs[item.value]}
										<a
											href={hrefs[item.value]}
											class="text-link hover:underline {item.label ? 'font-mono text-[12px]' : ''}"
											title={item.label ? item.value : undefined}
										>
											{item.label ?? display(item.value)}
										</a>
									{:else}
										<span title={item.label ? item.value : undefined}>
											{item.label ?? display(item.value)}
										</span>
									{/if}
								</span>
								<div class="h-1.5 w-full overflow-hidden rounded-full bg-muted">
									<div
										class="h-full rounded-full bg-link/70"
										style="width: {(item[metricKey] / maxMetric) * 100}%"
									></div>
								</div>
							</div>
						</td>
						<td class="num px-4 py-2.5 text-right">{fmt(item.visits)}</td>
						{#if showVisitors}
							<td class="num px-4 py-2.5 text-right text-muted-foreground">
								{fmt(item.unique_visitors)}
							</td>
						{/if}
					</tr>
				{/each}
			</tbody>
		</table>
	{/if}

	{#if onMore}
		<button
			type="button"
			onclick={onMore}
			class="flex h-10 w-full items-center justify-center gap-1 border-t border-border/70 text-[13px] font-medium text-link transition-colors hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-ring/50"
		>
			View all <ChevronRight class="size-3.5" />
		</button>
	{/if}
</Panel>
