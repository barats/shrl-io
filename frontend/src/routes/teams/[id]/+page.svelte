<script lang="ts">
	import { page } from '$app/state';
	import AnalyticsOverview from '$lib/components/AnalyticsOverview.svelte';

	const teamId = $derived(page.params.id ?? '');
</script>

<svelte:head>
	<title>Overview - {page.data.team?.name ?? 'Team'} - shrl.io</title>
</svelte:head>

<AnalyticsOverview {teamId} title="Overview" description="Visits and traffic across this Team's Links." />
