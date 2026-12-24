<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { api } from '$lib/api';
	import type { Team } from '$lib/types';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import Panel from '$lib/components/Panel.svelte';
	import { Alert, AlertDescription, AlertTitle } from '$lib/components/ui/alert';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { ChevronRight, KeyRound, Plus, TriangleAlert, Users } from '@lucide/svelte';
	import { relativeDate } from '$lib/utils';

	const isAdmin = $derived(page.data.user?.isAdmin ?? false);

	let teams = $state<Team[]>([]);
	let loading = $state(true);
	let error = $state('');

	let createName = $state('');
	let creating = $state(false);
	let createError = $state('');

	let joinCode = $state('');
	let joining = $state(false);
	let joinError = $state('');

	// GET /teams returns every Team to an Admin, with an empty role for
	// Teams they do not belong to; everyone else sees only memberships.
	let myTeams = $derived(teams.filter((t) => t.role !== ''));
	let otherTeams = $derived(teams.filter((t) => t.role === ''));

	onMount(async () => {
		try {
			teams = await api.listTeams();
		} catch (e) {
			error = (e as Error).message;
		} finally {
			loading = false;
		}
	});

	async function createTeam() {
		creating = true;
		createError = '';
		try {
			await api.createTeam(createName);
			createName = '';
			teams = await api.listTeams();
		} catch (e) {
			createError = (e as Error).message;
		} finally {
			creating = false;
		}
	}

	async function join() {
		joining = true;
		joinError = '';
		try {
			const team = await api.joinTeam(joinCode.trim());
			await goto(`/teams/${team.id}`);
		} catch (e) {
			joinError = (e as Error).message;
		} finally {
			joining = false;
		}
	}
</script>

<svelte:head>
	<title>Teams - shrl.io</title>
</svelte:head>

<PageHeader
	title="Teams"
	description="Teams own Links. Members read them; their Creators and Team Owners manage them."
/>

<div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
	<div class="min-w-0 space-y-4">
		{#if error}
			<Alert variant="destructive">
				<TriangleAlert class="size-4" />
				<AlertTitle>Failed to load Teams</AlertTitle>
				<AlertDescription>{error}</AlertDescription>
			</Alert>
		{:else if loading}
			<Panel title="Your Teams" bodyClass="p-0">
				<div class="divide-y divide-border/70">
					{#each [0, 1, 2] as i (i)}
						<div class="flex items-center gap-3 px-5 py-3.5">
							<Skeleton class="size-8 rounded-lg" />
							<Skeleton class="h-4 w-40" />
							<Skeleton class="ml-auto h-4 w-14" />
						</div>
					{/each}
				</div>
			</Panel>
		{:else}
			<Panel title="Your Teams" bodyClass="p-0">
				{#if myTeams.length === 0}
					<div class="flex items-center gap-3.5 px-5 py-6">
						<div
							class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-link/10 text-link"
						>
							<Users class="size-5" />
						</div>
						<div>
							<p class="text-sm font-semibold">No Teams yet</p>
							<p class="mt-0.5 text-[13px] text-muted-foreground">
								Join one with an invite code below{#if isAdmin}, or create one{/if}.
							</p>
						</div>
					</div>
				{:else}
					<ul class="divide-y divide-border/70">
						{#each myTeams as team (team.id)}
							<li>
								<a
									href={`/teams/${team.id}`}
									class="grid grid-cols-[auto_minmax(0,1fr)_auto_auto_auto] items-center gap-3 px-5 py-3.5 transition-colors hover:bg-muted/40"
								>
									<span
										class="flex size-8 shrink-0 items-center justify-center rounded-lg bg-link/10 text-xs font-semibold text-link"
									>
										{team.name.slice(0, 1).toUpperCase()}
									</span>
									<span class="truncate text-sm font-medium">{team.name}</span>
									{#if team.role === 'owner'}
										<Badge>Owner</Badge>
									{:else}
										<Badge variant="secondary">Member</Badge>
									{/if}
									<span
										class="num hidden text-xs text-muted-foreground sm:inline"
										title={team.created_at.slice(0, 10)}
									>
										{relativeDate(team.created_at)}
									</span>
									<ChevronRight class="size-4 text-muted-foreground" />
								</a>
							</li>
						{/each}
					</ul>
				{/if}
			</Panel>

			{#if isAdmin && otherTeams.length > 0}
				<Panel title="Other Teams" description="Teams on this instance you do not belong to." bodyClass="p-0">
					<ul class="divide-y divide-border/70">
						{#each otherTeams as team (team.id)}
							<li>
								<a
									href={`/teams/${team.id}`}
									class="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-3 px-5 py-3.5 transition-colors hover:bg-muted/40"
								>
									<span
										class="flex size-8 shrink-0 items-center justify-center rounded-lg border bg-muted/50 text-xs font-semibold text-muted-foreground"
									>
										{team.name.slice(0, 1).toUpperCase()}
									</span>
									<span class="truncate text-sm font-medium">{team.name}</span>
									<span
										class="num hidden text-xs text-muted-foreground sm:inline"
										title={team.created_at.slice(0, 10)}
									>
										{relativeDate(team.created_at)}
									</span>
									<ChevronRight class="size-4 text-muted-foreground" />
								</a>
							</li>
						{/each}
					</ul>
				</Panel>
			{/if}
		{/if}
	</div>

	<div class="space-y-4">
		{#if isAdmin}
			<Panel title="Create a Team" description="You become its first Team Owner.">
				{#if createError}
					<Alert variant="destructive" class="mb-3">
						<TriangleAlert class="size-4" />
						<AlertDescription>{createError}</AlertDescription>
					</Alert>
				{/if}
				<form
					onsubmit={(e) => {
						e.preventDefault();
						createTeam();
					}}
					class="space-y-3"
				>
					<div class="space-y-1.5">
						<Label for="team-name">Name</Label>
						<Input id="team-name" bind:value={createName} placeholder="growth" required />
					</div>
					<Button type="submit" class="w-full" disabled={creating}>
						{#if creating}
							Creating…
						{:else}
							<Plus class="size-4" /> Create Team
						{/if}
					</Button>
				</form>
			</Panel>
		{/if}

		<Panel title="Join a Team" description="Enter the invite code a Team Owner shared.">
			{#if joinError}
				<Alert variant="destructive" class="mb-2">
					<TriangleAlert class="size-4" />
					<AlertDescription>{joinError}</AlertDescription>
				</Alert>
			{/if}
			<form
				onsubmit={(e) => {
					e.preventDefault();
					join();
				}}
				class="space-y-3"
			>
				<div class="space-y-1.5">
					<Label for="join-code">Invite code</Label>
					<Input
						id="join-code"
						bind:value={joinCode}
						placeholder="ABC12345"
						required
						oninput={() => (joinError = '')}
					/>
				</div>
				<Button type="submit" class="w-full" disabled={joining}>
					{#if joining}
						Joining…
					{:else}
						<KeyRound class="size-4" /> Join Team
					{/if}
				</Button>
			</form>
		</Panel>
	</div>
</div>
