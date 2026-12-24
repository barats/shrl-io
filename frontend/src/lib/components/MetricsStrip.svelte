<script lang="ts">
	import ComparisonDelta from '$lib/components/ComparisonDelta.svelte';
	import Sparkline from '$lib/components/Sparkline.svelte';
	import type { TimeseriesRow } from '$lib/types';

	export type Metric = {
		label: string;
		value: string | number;
		hint?: string;
		delta?: { current: number; previous: number };
		sparklineRows?: TimeseriesRow[];
	};

	let { metrics }: { metrics: Metric[] } = $props();
</script>

<div
	class="grid grid-cols-2 gap-3 lg:grid-cols-[repeat(var(--cols),minmax(0,1fr))]"
	style="--cols: {metrics.length}"
>
	{#each metrics as metric (metric.label)}
		<div class="flex min-w-0 flex-col rounded-xl border bg-card p-4 shadow-xs">
			<p class="text-[13px] font-medium text-muted-foreground">{metric.label}</p>
			<div class="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
				<p class="num text-[28px] leading-none font-semibold tracking-tight">
					{metric.value}
				</p>
				{#if metric.delta}
					<ComparisonDelta
						current={metric.delta.current}
						previous={metric.delta.previous}
						compact
					/>
				{/if}
			</div>
			{#if metric.hint}
				<p class="mt-1.5 text-xs text-muted-foreground">{metric.hint}</p>
			{/if}
			{#if metric.sparklineRows && metric.sparklineRows.length > 1}
				<Sparkline
					rows={metric.sparklineRows}
					class="mt-3 h-6 w-full text-chart-1"
				/>
			{/if}
		</div>
	{/each}
</div>
