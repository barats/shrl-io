<script lang="ts">
	let {
		items,
		value,
		onchange,
		label = undefined,
		class: className = ''
	}: {
		items: Array<string | { id: string; label: string }>;
		value: string | undefined;
		onchange?: (id: string) => void;
		label?: string;
		class?: string;
	} = $props();
</script>

<div
	class="scrollbar-none inline-flex max-w-full shrink-0 items-center gap-0.5 overflow-x-auto rounded-lg bg-muted p-0.5 {className}"
	role="group"
	aria-label={label}
>
	{#each items as item (typeof item === 'string' ? item : item.id)}
		{@const id = typeof item === 'string' ? item : item.id}
		{@const text = typeof item === 'string' ? item : item.label}
		<button
			type="button"
			aria-pressed={value === id}
			class="h-7 shrink-0 rounded-md px-2.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-ring/50 {value ===
			id
				? 'bg-card text-foreground shadow-xs'
				: 'text-muted-foreground hover:text-foreground'}"
			onclick={() => onchange?.(id)}
		>
			{text}
		</button>
	{/each}
</div>
