<script lang="ts">
	import type { Snippet } from 'svelte';

	// Soft, elevated card surface used across analytics, settings, and lists.
	// The header is a single comfortable row with optional right-hand controls.
	let {
		title = undefined,
		description = undefined,
		actions = undefined,
		children,
		class: className = '',
		bodyClass = 'p-5'
	}: {
		title?: string;
		description?: string;
		actions?: Snippet;
		children: Snippet;
		class?: string;
		bodyClass?: string;
	} = $props();
</script>

<section class="flex min-w-0 flex-col rounded-xl border bg-card shadow-xs {className}">
	{#if title || actions}
		<header
			class="flex min-h-12 shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-border/70 px-5 py-3"
		>
			<div class="min-w-0">
				{#if title}
					<h2 class="truncate text-sm font-semibold tracking-tight">{title}</h2>
				{/if}
				{#if description}
					<p class="mt-0.5 text-xs text-muted-foreground">{description}</p>
				{/if}
			</div>
			{#if actions}
				<div class="flex max-w-full min-w-0 shrink-0 items-center gap-2">{@render actions()}</div>
			{/if}
		</header>
	{/if}
	<div class="min-h-0 min-w-0 flex-1 {bodyClass}">
		{@render children()}
	</div>
</section>
