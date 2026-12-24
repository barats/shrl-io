<script lang="ts">
	import type { Component } from 'svelte';
	import { page } from '$app/state';
	import UserMenu from '$lib/components/UserMenu.svelte';
	import WorkspaceSwitcher from '$lib/components/WorkspaceSwitcher.svelte';
	import { LayoutDashboard, Link2, Settings, Users } from '@lucide/svelte';

	// The persistent left navigation. Personal and Team routes share one shell;
	// the workspace switcher sets the context and the links follow the route.
	let {
		user,
		teams = []
	}: {
		user: { username: string; isAdmin: boolean } | null;
		teams?: { id: string; name: string; role: string }[];
	} = $props();

	const path = $derived(page.url.pathname);
	const teamId = $derived(/^\/teams\/[^/]+/.test(path) ? (page.params.id ?? '') : '');
	const routeTeamName = $derived(
		(page.data as { team?: { name?: string } }).team?.name ?? ''
	);
	const teamName = $derived(
		teams.find((t) => t.id === teamId)?.name ?? (routeTeamName || 'Team')
	);

	type NavItem = {
		href: string;
		label: string;
		icon: Component<{ class?: string }>;
		active: boolean;
	};

	const mainNav = $derived.by<NavItem[]>(() => {
		if (teamId) {
			const base = `/teams/${teamId}`;
			return [
				{
					href: base,
					label: 'Overview',
					icon: LayoutDashboard,
					active: path === base || path === `${base}/`
				},
				{
					href: `${base}/links`,
					label: 'Links',
					icon: Link2,
					active: path.startsWith(`${base}/links`)
				},
				{
					href: `${base}/settings`,
					label: 'Team settings',
					icon: Settings,
					active: path.startsWith(`${base}/settings`)
				},
				{ href: '/teams', label: 'All teams', icon: Users, active: false }
			];
		}
		return [
			{ href: '/', label: 'Dashboard', icon: LayoutDashboard, active: path === '/' },
			{ href: '/links', label: 'Links', icon: Link2, active: path.startsWith('/links') },
			{ href: '/teams', label: 'Teams', icon: Users, active: path.startsWith('/teams') }
		];
	});

	const adminNav = $derived<NavItem[]>(
		user?.isAdmin
			? [
					{
						href: '/settings',
						label: 'Admin settings',
						icon: Settings,
						active: path.startsWith('/settings')
					}
				]
			: []
	);
</script>

<div class="flex h-full min-h-0 flex-col bg-sidebar text-sidebar-foreground">
	<div class="flex h-14 shrink-0 items-center gap-2 px-4">
		<a href="/" class="flex items-center gap-2 rounded-lg focus-visible:outline-2 focus-visible:outline-ring">
			<span
				class="flex size-7 items-center justify-center rounded-lg bg-foreground text-[13px] font-bold text-background"
			>
				s
			</span>
			<span class="text-[15px] font-semibold tracking-tight">shrl.io</span>
		</a>
	</div>

	<div class="px-3 pb-1">
		<WorkspaceSwitcher {teams} />
	</div>

	<nav class="min-h-0 flex-1 overflow-y-auto px-3 pb-3" aria-label="Main navigation">
		<p class="px-2.5 pb-1.5 pt-4 text-xs font-medium text-muted-foreground">
			{teamId ? teamName : 'Workspace'}
		</p>
		<ul class="space-y-0.5">
			{#each mainNav as item (item.href)}
				<li>
					<a
						href={item.href}
						aria-current={item.active ? 'page' : undefined}
						class="flex h-8 items-center gap-2.5 rounded-lg px-2.5 text-[13px] transition-colors {item.active
							? 'bg-link/10 font-medium text-link'
							: 'text-muted-foreground hover:bg-sidebar-accent hover:text-foreground'}"
					>
						<item.icon class="size-4 shrink-0" />
						<span class="truncate">{item.label}</span>
					</a>
				</li>
			{/each}
		</ul>

		{#if adminNav.length > 0}
			<p class="px-2.5 pb-1.5 pt-5 text-xs font-medium text-muted-foreground">Admin</p>
			<ul class="space-y-0.5">
				{#each adminNav as item (item.href)}
					<li>
						<a
							href={item.href}
							aria-current={item.active ? 'page' : undefined}
							class="flex h-8 items-center gap-2.5 rounded-lg px-2.5 text-[13px] transition-colors {item.active
								? 'bg-link/10 font-medium text-link'
								: 'text-muted-foreground hover:bg-sidebar-accent hover:text-foreground'}"
						>
							<item.icon class="size-4 shrink-0" />
							<span class="truncate">{item.label}</span>
						</a>
					</li>
				{/each}
			</ul>
		{/if}
	</nav>

	{#if user}
		<div class="shrink-0 border-t border-sidebar-border p-3">
			<UserMenu username={user.username} isAdmin={user.isAdmin} />
		</div>
	{/if}
</div>
