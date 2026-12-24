<script lang="ts">
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import Sidebar from '$lib/components/Sidebar.svelte';
	import ThemeToggle from '$lib/components/ThemeToggle.svelte';
	import { ChevronRight, Menu, X } from '@lucide/svelte';

	let {
		user,
		teams = [],
		children
	}: {
		user: { username: string; isAdmin: boolean } | null;
		teams?: { id: string; name: string; role: string }[];
		children: Snippet;
	} = $props();

	let mobileNavOpen = $state(false);

	const path = $derived(page.url.pathname);
	const teamId = $derived(/^\/teams\/[^/]+/.test(path) ? (page.params.id ?? '') : '');
	const routeTeamName = $derived(
		(page.data as { team?: { name?: string } }).team?.name ?? ''
	);
	const teamName = $derived(
		teams.find((t) => t.id === teamId)?.name ?? (routeTeamName || 'Team')
	);

	type Crumb = { label: string; href?: string };
	const crumbs = $derived.by<Crumb[]>(() => {
		if (teamId) {
			const base = `/teams/${teamId}`;
			if (path.startsWith(`${base}/links`)) {
				const code = page.params.code as string | undefined;
				return [
					{ label: teamName, href: base },
					{ label: 'Links', href: `${base}/links` },
					...(code ? [{ label: code }] : [])
				];
			}
			if (path.startsWith(`${base}/settings`)) {
				return [
					{ label: teamName, href: base },
					{ label: 'Team settings' }
				];
			}
			return [{ label: teamName, href: base }, { label: 'Overview' }];
		}
		if (path === '/links') return [{ label: 'Personal', href: '/' }, { label: 'Links' }];
		if (path.startsWith('/links/')) {
			return [
				{ label: 'Personal', href: '/' },
				{ label: 'Links', href: '/links' },
				{ label: (page.params.code as string) ?? 'Link' }
			];
		}
		if (path.startsWith('/teams')) return [{ label: 'Personal', href: '/' }, { label: 'Teams' }];
		if (path.startsWith('/settings')) return [{ label: 'Admin', href: '/' }, { label: 'Settings' }];
		if (path.startsWith('/profile')) return [{ label: 'Account', href: '/' }, { label: 'Profile' }];
		return [{ label: 'Personal', href: '/' }, { label: 'Dashboard' }];
	});

	// Close the mobile drawer whenever the route changes.
	$effect(() => {
		void page.url.pathname;
		mobileNavOpen = false;
	});

	$effect(() => {
		if (!mobileNavOpen) return;
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape') mobileNavOpen = false;
		};
		window.addEventListener('keydown', onKey);
		document.body.style.overflow = 'hidden';
		return () => {
			window.removeEventListener('keydown', onKey);
			document.body.style.overflow = '';
		};
	});
</script>

<div class="min-h-dvh bg-background">
	<!-- Desktop sidebar: fixed 240px rail. -->
	<aside class="fixed inset-y-0 left-0 z-40 hidden w-60 border-r border-sidebar-border lg:block">
		<Sidebar {user} {teams} />
	</aside>

	<div class="flex min-h-dvh flex-col lg:pl-60">
		<header
			class="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b bg-background/85 px-4 backdrop-blur supports-backdrop-filter:bg-background/75 lg:px-8"
		>
			<button
				type="button"
				class="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground lg:hidden"
				aria-label="Open navigation"
				aria-expanded={mobileNavOpen}
				onclick={() => (mobileNavOpen = true)}
			>
				<Menu class="size-4" />
			</button>

			<nav class="flex min-w-0 flex-1 items-center gap-1.5 text-sm" aria-label="Breadcrumb">
				{#each crumbs as crumb, i (crumb.label + i)}
					{#if i > 0}
						<ChevronRight class="size-4 shrink-0 text-muted-foreground/50" />
					{/if}
					{#if crumb.href && i < crumbs.length - 1}
						<a
							href={crumb.href}
							class="hidden truncate rounded-md text-muted-foreground transition-colors hover:text-foreground sm:inline"
						>
							{crumb.label}
						</a>
						<span class="truncate text-muted-foreground sm:hidden">
							{i === 0 ? crumb.label : ''}
						</span>
					{:else}
						<span class="truncate font-medium text-foreground" aria-current="page">
							{crumb.label}
						</span>
					{/if}
				{/each}
			</nav>

			<ThemeToggle />
		</header>

		<main class="mx-auto w-full max-w-[1400px] flex-1 px-4 py-5 lg:px-8 lg:py-7">
			{@render children()}
		</main>
	</div>

	<!-- Mobile navigation drawer -->
	{#if mobileNavOpen}
		<div class="fixed inset-0 z-50 lg:hidden" role="presentation">
			<button
				type="button"
				class="absolute inset-0 bg-black/45"
				aria-label="Close navigation"
				onclick={() => (mobileNavOpen = false)}
			></button>
			<aside
				class="absolute inset-y-0 left-0 w-64 border-r border-sidebar-border bg-sidebar shadow-2xl"
				aria-label="Navigation"
			>
				<button
					type="button"
					class="absolute right-2 top-4 z-10 flex size-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
					aria-label="Close navigation"
					onclick={() => (mobileNavOpen = false)}
				>
					<X class="size-4" />
				</button>
				<Sidebar {user} {teams} />
			</aside>
		</div>
	{/if}
</div>
