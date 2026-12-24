<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		title,
		description = undefined,
		actions = undefined
	}: {
		title: string;
		description?: string;
		actions?: Snippet;
	} = $props();
</script>

<div class="mb-6 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
	<div class="min-w-0">
		<h1 class="truncate text-2xl font-semibold tracking-tight">{title}</h1>
		{#if description}
			<p class="mt-1 text-sm text-muted-foreground">{description}</p>
		{/if}
	</div>
	{#if actions}
		<div class="flex flex-wrap items-center gap-2">{@render actions()}</div>
	{/if}
</div>
