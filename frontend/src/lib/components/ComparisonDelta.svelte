<script lang="ts">
	import { comparisonDelta } from '$lib/dashboard';

	// Percentage delta against the previous period, rendered under a metric
	// card. "new" when the previous value was zero, "—" when both are zero.
	let { current, previous }: { current: number; previous: number } = $props();

	const delta = $derived(comparisonDelta(current, previous));
	const tone = $derived(
		delta.trend === 'up'
			? 'text-success'
			: delta.trend === 'down'
				? 'text-destructive'
				: 'text-muted-foreground'
	);
</script>

<span
	class="text-xs tabular-nums {tone}"
	title={`Previous period: ${previous}`}
>
	{delta.text} <span class="text-muted-foreground">vs prev period</span>
</span>
