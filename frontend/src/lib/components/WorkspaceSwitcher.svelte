<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { Check, ChevronsUpDown, UserRound, Users } from '@lucide/svelte';

	// Workspace-quick-switch: Personal and every Team the User can open. The
	// active workspace follows the route so team pages always show the Team.
	let {
		teams = []
	}: {
		teams: { id: string; name: string; role: string }[];
	} = $props();

	let open = $state(false);
	let rootEl = $state<HTMLDivElement | null>(null);

	const teamId = $derived(/^\/teams\/[^/]+/.test(page.url.pathname) ? (page.params.id ?? '') : '');
	const currentTeam = $derived(teams.find((t) => t.id === teamId) ?? null);
	const routeTeamName = $derived(
		(page.data as { team?: { name?: string } }).team?.name ?? ''
	);
	const currentName = $derived(currentTeam?.name ?? (routeTeamName || 'Personal'));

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

	// Close after a route change so the menu never floats over a new page.
	$effect(() => {
		void page.url.pathname;
		open = false;
	});

	function go(path: string) {
		open = false;
		goto(path);
	}
</script>

<div class="relative" bind:this={rootEl}>
	<button
		type="button"
		class="flex h-10 w-full items-center gap-2.5 rounded-lg border bg-card px-2.5 text-left text-[13px] font-medium shadow-xs transition-colors hover:bg-muted/50"
		aria-haspopup="menu"
		aria-expanded={open}
		aria-label={`Switch workspace. Current: ${currentName}`}
		title={currentName}
		onclick={() => (open = !open)}
	>
		<span
			class="flex size-6 shrink-0 items-center justify-center rounded-md bg-link/10 text-[11px] font-semibold text-link"
		>
			{#if currentTeam || routeTeamName}
				{currentName.slice(0, 1).toUpperCase()}
			{:else}
				<UserRound class="size-3.5" />
			{/if}
		</span>
		<span class="min-w-0 flex-1 truncate">{currentName}</span>
		<ChevronsUpDown class="size-3.5 shrink-0 text-muted-foreground" />
	</button>

	{#if open}
		<div
			class="absolute left-0 right-0 top-full z-50 mt-1.5 rounded-xl border bg-popover p-1.5 text-[13px] shadow-lg"
			role="menu"
			aria-label="Workspaces"
		>
			<button
				type="button"
				class="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
				role="menuitem"
				onclick={() => go('/')}
			>
				<UserRound class="size-4 text-muted-foreground" />
				<span class="min-w-0 flex-1 truncate">Personal</span>
				{#if !teamId}
					<Check class="size-4 text-link" />
				{/if}
			</button>
			{#if teams.length > 0}
				<div class="my-1 h-px bg-border"></div>
				{#each teams as team (team.id)}
					<button
						type="button"
						class="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
						role="menuitem"
						onclick={() => go(`/teams/${team.id}`)}
					>
						<Users class="size-4 shrink-0 text-muted-foreground" />
						<span class="min-w-0 flex-1 truncate">{team.name}</span>
						{#if teamId === team.id}
							<Check class="size-4 text-link" />
						{/if}
					</button>
				{/each}
			{/if}
		</div>
	{/if}
</div>
