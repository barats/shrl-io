<script lang="ts">
	import { comparisonDelta } from '$lib/dashboard';
	import { ArrowDownRight, ArrowUpRight } from '@lucide/svelte';

	// Percentage delta against the previous period. "new" when the previous
	// value was zero, "—" when both are zero. `compact` drops the explanatory
	// suffix for dense metric strips.
	let {
		current,
		previous,
		compact = false
	}: { current: number; previous: number; compact?: boolean } = $props();

	const delta = $derived(comparisonDelta(current, previous));
	const tone = $derived(
		delta.trend === 'up'
			? 'bg-success/10 text-success'
			: delta.trend === 'down'
				? 'bg-destructive/10 text-destructive'
				: 'bg-muted text-muted-foreground'
	);
</script>

<span
	class="inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-medium tabular-nums {tone}"
	title={`Previous period: ${previous}`}
>
	{#if delta.trend === 'up'}
		<ArrowUpRight class="size-3" />
	{:else if delta.trend === 'down'}
		<ArrowDownRight class="size-3" />
	{/if}
	{delta.text}{#if !compact} <span class="font-normal opacity-80">vs prev period</span>{/if}
</span>
