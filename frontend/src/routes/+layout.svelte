<script lang="ts">
	import '../app.css';
	import favicon from '$lib/assets/favicon.svg';
	import { page } from '$app/state';
	import AppShell from '$lib/components/AppShell.svelte';

	let { children, data } = $props();

	const isLogin = $derived(page.url.pathname === '/login');
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

{#if isLogin || !data?.user}
	<main class="min-h-dvh">
		{@render children()}
	</main>
{:else}
	<AppShell user={data.user} teams={data.teams ?? []}>
		{@render children()}
	</AppShell>
{/if}
