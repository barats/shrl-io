<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { api } from '$lib/api';
	import { ChevronsUpDown, LogOut, Settings, UserRound } from '@lucide/svelte';

	// Account menu in the sidebar footer: Profile, admin Settings, Log out.
	let {
		username,
		isAdmin = false,
		align = 'up'
	}: {
		username: string;
		isAdmin?: boolean;
		align?: 'up' | 'down';
	} = $props();

	let open = $state(false);
	let rootEl = $state<HTMLDivElement | null>(null);

	$effect(() => {
		if (!open) return;
		function onOutside(e: MouseEvent) {
			if (rootEl && !e.composedPath().includes(rootEl)) open = false;
		}
		function onKey(e: KeyboardEvent) {
			if (e.key === 'Escape') open = false;
		}
		document.addEventListener('click', onOutside);
		document.addEventListener('keydown', onKey);
		return () => {
			document.removeEventListener('click', onOutside);
			document.removeEventListener('keydown', onKey);
		};
	});

	$effect(() => {
		void page.url.pathname;
		open = false;
	});

	async function logout() {
		await api.logout();
		goto('/login');
	}

	function go(path: string) {
		open = false;
		goto(path);
	}
</script>

<div class="relative" bind:this={rootEl}>
	<button
		type="button"
		class="flex h-9 w-full items-center gap-2.5 rounded-lg px-2 text-left text-[13px] font-medium transition-colors hover:bg-sidebar-accent"
		aria-haspopup="menu"
		aria-expanded={open}
		aria-label={`Account menu for ${username}`}
		onclick={() => (open = !open)}
	>
		<span
			class="flex size-7 shrink-0 items-center justify-center rounded-full bg-link/10 text-[11px] font-semibold text-link uppercase"
		>
			{#if username}
				{username.slice(0, 1)}
			{:else}
				<UserRound class="size-3.5" />
			{/if}
		</span>
		<span class="min-w-0 flex-1 truncate">{username}</span>
		<ChevronsUpDown class="size-3.5 shrink-0 text-muted-foreground" />
	</button>

	{#if open}
		<div
			class="absolute left-0 right-0 z-50 w-full min-w-48 rounded-xl border bg-popover p-1.5 text-[13px] shadow-lg {align ===
			'up'
				? 'bottom-full mb-1.5'
				: 'top-full mt-1.5'}"
			role="menu"
		>
			<button
				type="button"
				class="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
				role="menuitem"
				onclick={() => go('/profile')}
			>
				<UserRound class="size-4 text-muted-foreground" />
				Profile
			</button>
			{#if isAdmin}
				<button
					type="button"
					class="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
					role="menuitem"
					onclick={() => go('/settings')}
				>
					<Settings class="size-4 text-muted-foreground" />
					Admin settings
				</button>
			{/if}
			<div class="my-1 h-px bg-border"></div>
			<button
				type="button"
				class="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-destructive hover:bg-destructive/10 focus-visible:bg-destructive/10 focus-visible:outline-none"
				role="menuitem"
				onclick={logout}
			>
				<LogOut class="size-4" />
				Log out
			</button>
		</div>
	{/if}
</div>
