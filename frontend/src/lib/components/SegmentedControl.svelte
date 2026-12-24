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

	const normalized = $derived(
		items.map((item) => (typeof item === 'string' ? { id: item, label: item } : item))
	);
</script>

<div
	class="scrollbar-none inline-flex max-w-full shrink-0 items-center gap-0.5 overflow-x-auto rounded-lg bg-muted p-0.5 {className}"
	role="group"
	aria-label={label}
>
	{#each normalized as item (item.id)}
		<button
			type="button"
			aria-pressed={value === item.id}
			class="h-7 shrink-0 rounded-md px-2.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-ring/50 {value ===
			item.id
				? 'bg-card text-foreground shadow-xs'
				: 'text-muted-foreground hover:text-foreground'}"
			onclick={() => onchange?.(item.id)}
		>
			{item.label}
		</button>
	{/each}
</div>
