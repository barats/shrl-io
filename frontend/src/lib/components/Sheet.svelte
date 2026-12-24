<script lang="ts">
	import type { Snippet } from 'svelte';
	import * as Dialog from '$lib/components/ui/dialog';
	import { Button } from '$lib/components/ui/button';
	import { X } from '@lucide/svelte';

	// Right-hand side sheet built on the accessible Dialog primitive: full
	// height on desktop, full screen on mobile. Used for drill-downs and
	// secondary editing so the page underneath stays in context.
	let {
		open = $bindable(false),
		title,
		description = undefined,
		children,
		widthClass = 'sm:max-w-xl'
	}: {
		open?: boolean;
		title: string;
		description?: string;
		children: Snippet;
		widthClass?: string;
	} = $props();
</script>

<Dialog.Root bind:open>
	<Dialog.Content
		showCloseButton={false}
		class="fixed inset-y-0 top-0 left-auto right-0 flex h-dvh w-full max-w-full {widthClass} translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-l bg-background p-0 shadow-2xl outline-none"
	>
		<header class="flex h-14 shrink-0 items-center gap-2 border-b px-5">
			<div class="min-w-0 flex-1">
				<Dialog.Title class="truncate text-[15px] font-semibold tracking-tight">
					{title}
				</Dialog.Title>
				{#if description}
					<Dialog.Description class="truncate text-xs">
						{description}
					</Dialog.Description>
				{/if}
			</div>
			<Button variant="ghost" size="icon-sm" aria-label="Close" onclick={() => (open = false)}>
				<X class="size-4" />
			</Button>
		</header>
		<div class="min-h-0 flex-1 overflow-y-auto">
			{@render children()}
		</div>
	</Dialog.Content>
</Dialog.Root>
