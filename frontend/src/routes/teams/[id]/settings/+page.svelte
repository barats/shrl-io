<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { goto, invalidateAll } from '$app/navigation';
	import { api } from '$lib/api';
	import type { InviteCode, User } from '$lib/types';
	import ConfirmDialog, { type ConfirmRequest } from '$lib/components/ConfirmDialog.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import Panel from '$lib/components/Panel.svelte';
	import SectionNav from '$lib/components/SectionNav.svelte';
	import { friendlyDate } from '$lib/utils';
	import { Alert, AlertDescription, AlertTitle } from '$lib/components/ui/alert';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import {
		Check,
		Copy,
		KeyRound,
		LogOut,
		Save,
		Trash2,
		TriangleAlert,
		UserPlus
	} from '@lucide/svelte';

	const teamId = $derived(page.params.id ?? '');
	const team = $derived(page.data.team);
	const myRole = $derived(page.data.myRole);
	const isAdmin = $derived(page.data.user?.isAdmin ?? false);
	const isOwner = $derived(myRole === 'owner');
	const canRename = $derived(myRole === 'owner' || isAdmin);
	// myRole is null for admins viewing a Team they do not belong to.
	const canLeave = $derived(myRole !== null);
	const myUsername = $derived(page.data.user?.username ?? '');

	const sections = [
		{ id: 'profile', label: 'Profile' },
		{ id: 'members', label: 'Members' },
		{ id: 'danger-zone', label: 'Danger zone' }
	];

	let me = $state<User | null>(null);
	let error = $state('');

	// In-app confirm dialog for destructive actions (replaces native confirm()).
	let confirmRequest = $state<ConfirmRequest | null>(null);

	// Profile
	let renameName = $state('');
	let renaming = $state(false);
	let renameError = $state('');
	let renamed = $state(false);

	// Members
	let addUsername = $state('');
	let addingMember = $state(false);
	let memberError = $state('');

	// Invite codes
	let invites = $state<InviteCode[]>([]);
	let invitesLoading = $state(true);
	let invitesError = $state('');
	let copied = $state('');

	onMount(async () => {
		renameName = team?.name ?? '';
		try {
			me = await api.me();
		} catch (e) {
			error = (e as Error).message;
		}
		if (isOwner) loadInvites();
	});

	async function rename() {
		renaming = true;
		renameError = '';
		renamed = false;
		try {
			await api.renameTeam(teamId, renameName.trim());
			renamed = true;
			await invalidateAll();
		} catch (e) {
			renameError = (e as Error).message;
		} finally {
			renaming = false;
		}
	}

	async function loadInvites() {
		invitesLoading = true;
		invitesError = '';
		try {
			invites = await api.listInvites(teamId);
		} catch (e) {
			invitesError = (e as Error).message;
		} finally {
			invitesLoading = false;
		}
	}

	async function generateInvite() {
		invitesError = '';
		try {
			await api.createInvite(teamId);
			await loadInvites();
		} catch (e) {
			invitesError = (e as Error).message;
		}
	}

	function revokeInvite(code: string) {
		confirmRequest = {
			title: 'Revoke this invite code?',
			description: 'The code stops working immediately. This cannot be undone.',
			confirmLabel: 'Revoke',
			destructive: true,
			action: async () => {
				invitesError = '';
				try {
					await api.revokeInvite(teamId, code);
					await loadInvites();
				} catch (e) {
					invitesError = (e as Error).message;
				}
			}
		};
	}

	async function copyCode(code: string) {
		try {
			await navigator.clipboard.writeText(code);
			copied = code;
			setTimeout(() => (copied = ''), 1500);
		} catch {
			/* clipboard unavailable */
		}
	}

	async function addMember() {
		addingMember = true;
		memberError = '';
		try {
			await api.addTeamMember(teamId, addUsername.trim());
			addUsername = '';
			await invalidateAll();
		} catch (e) {
			memberError = (e as Error).message;
		} finally {
			addingMember = false;
		}
	}

	async function setRole(username: string, role: 'owner' | 'member') {
		memberError = '';
		try {
			await api.setTeamMemberRole(teamId, username, role);
			await invalidateAll();
		} catch (e) {
			memberError = (e as Error).message;
		}
	}

	function removeMember(member: { username: string }) {
		confirmRequest = {
			title: `Remove ${member.username}?`,
			description:
				'They lose read access to this Team. Links they created stay with the Team.',
			confirmLabel: 'Remove',
			destructive: true,
			action: async () => {
				memberError = '';
				try {
					await api.removeTeamMember(teamId, member.username);
					await invalidateAll();
				} catch (e) {
					memberError = (e as Error).message;
				}
			}
		};
	}

	function leave() {
		if (!me) return;
		const meName = me.username;
		confirmRequest = {
			title: 'Leave this Team?',
			description: 'Your Links stay with the Team. You can rejoin with a new invite code.',
			confirmLabel: 'Leave',
			action: async () => {
				try {
					await api.removeTeamMember(teamId, meName);
					await goto('/teams');
				} catch (e) {
					error = (e as Error).message;
				}
			}
		};
	}

	function removeTeam() {
		confirmRequest = {
			title: 'Delete this Team?',
			description: 'Its Links revert to Personal for their Creators. This cannot be undone.',
			confirmLabel: 'Delete',
			destructive: true,
			action: async () => {
				try {
					await api.deleteTeam(teamId);
					await goto('/teams');
				} catch (e) {
					error = (e as Error).message;
				}
			}
		};
	}
</script>

<svelte:head>
	<title>Settings - {team?.name ?? 'Team'} - shrl.io</title>
</svelte:head>

<PageHeader
	title="Settings"
	description="Team administration: profile, Members, and destructive actions."
/>

{#if error}
	<Alert variant="destructive" class="mb-4">
		<TriangleAlert class="size-4" />
		<AlertTitle>Something went wrong</AlertTitle>
		<AlertDescription>{error}</AlertDescription>
	</Alert>
{/if}

<div class="grid gap-6 md:grid-cols-[200px_minmax(0,1fr)]">
	<SectionNav {sections} label="Team settings sections" />

	<div class="min-w-0 max-w-3xl space-y-5">
		<section id="profile" class="scroll-mt-24">
			<Panel
				title="Team profile"
				description={`Created ${team ? friendlyDate(team.created_at) : ''} · ${team?.members.length ?? 0} ${(team?.members.length ?? 0) === 1 ? 'member' : 'members'}`}
			>
				{#if renameError}
					<Alert variant="destructive" class="mb-3">
						<TriangleAlert class="size-4" />
						<AlertDescription>{renameError}</AlertDescription>
					</Alert>
				{/if}
				<form
					onsubmit={(e) => {
						e.preventDefault();
						rename();
					}}
					class="space-y-3"
				>
					<div class="space-y-1.5">
						<Label for="team-name">Team name</Label>
						<div class="flex gap-2">
							<Input
								id="team-name"
								bind:value={renameName}
								class="flex-1"
								required
								maxlength={128}
								disabled={!canRename}
							/>
							{#if canRename}
								<Button type="submit" disabled={renaming}>
									<Save class="size-4" /> {renaming ? 'Saving…' : 'Save'}
								</Button>
							{/if}
						</div>
					</div>
				</form>
				{#if renamed}
					<Alert class="mt-4">
						<Check class="size-4" />
						<AlertDescription>Team renamed.</AlertDescription>
					</Alert>
				{/if}
			</Panel>
		</section>

		<section id="members" class="scroll-mt-24 space-y-5">
			<Panel bodyClass="p-0">
				<div class="flex h-12 items-center justify-between border-b border-border/70 px-5">
					<div class="flex items-center gap-2">
						<h2 class="text-sm font-semibold tracking-tight">Members</h2>
						<span class="num text-xs text-muted-foreground">{team?.members.length ?? 0}</span>
					</div>
				</div>
				{#if memberError}
					<div class="px-5 pt-4">
						<Alert variant="destructive">
							<TriangleAlert class="size-4" />
							<AlertDescription>{memberError}</AlertDescription>
						</Alert>
					</div>
				{/if}
				<div class="relative overflow-x-auto">
					<table class="w-full text-[13px] sm:min-w-[600px]">
						<thead>
							<tr class="border-b border-border/70 bg-muted/40">
								<th class="px-3 py-2 text-left text-xs font-medium text-muted-foreground sm:px-5">
									User
								</th>
								<th class="w-24 px-3 py-2 text-left text-xs font-medium text-muted-foreground sm:w-28 sm:px-5">
									Role
								</th>
								<th class="hidden w-36 px-5 py-2 text-left text-xs font-medium text-muted-foreground sm:table-cell">
									Joined
								</th>
								<th class="py-2 pr-2 pl-3 sm:w-40 sm:px-5"><span class="sr-only">Actions</span></th>
							</tr>
						</thead>
						<tbody>
							{#each team?.members ?? [] as member (member.username)}
								<tr class="border-b border-border/60 last:border-0 hover:bg-muted/40">
									<td class="px-3 py-3 sm:px-5">
										<span class="flex min-w-0 items-center gap-2.5">
											<span
												class="flex size-7 shrink-0 items-center justify-center rounded-full bg-link/10 text-[11px] font-semibold text-link"
											>
												{member.username.slice(0, 1).toUpperCase()}
											</span>
											<span class="truncate font-medium">{member.username}</span>
											{#if member.username === myUsername}
												<span class="text-xs text-muted-foreground">(you)</span>
											{/if}
										</span>
									</td>
									<td class="px-3 py-3 sm:px-5">
										{#if member.role === 'owner'}
											<Badge>Owner</Badge>
										{:else}
											<Badge variant="secondary">Member</Badge>
										{/if}
									</td>
									<td class="num hidden px-5 py-3 text-xs text-muted-foreground sm:table-cell">
										{#if !member.joined_at.startsWith('0001')}
											{friendlyDate(member.joined_at)}
										{:else}
											—
										{/if}
									</td>
									<td class="py-3 pr-2 pl-3 sm:px-5">
										{#if (isOwner || isAdmin) && member.username !== myUsername}
											<span class="flex items-center justify-end gap-1.5 whitespace-nowrap">
												{#if member.role === 'owner'}
													<Button
														variant="outline"
														size="sm"
														onclick={() => setRole(member.username, 'member')}
													>
														Demote
													</Button>
												{:else}
													<Button
														variant="outline"
														size="sm"
														onclick={() => setRole(member.username, 'owner')}
													>
														Promote
													</Button>
												{/if}
												<Button
													variant="ghost"
													size="icon-sm"
													title="Remove member"
													aria-label="Remove member"
													disabled={confirmRequest !== null}
													onclick={() => removeMember(member)}
												>
													<Trash2 class="size-4" />
												</Button>
											</span>
										{/if}
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
				{#if isAdmin}
					<form
						onsubmit={(e) => {
							e.preventDefault();
							addMember();
						}}
						class="flex gap-2 border-t border-border/70 px-5 py-3"
					>
						<Input
							placeholder="Add a member by username…"
							bind:value={addUsername}
							class="flex-1"
							required
						/>
						<Button type="submit" disabled={addingMember}>
							<UserPlus class="size-4" /> Add
						</Button>
					</form>
				{/if}
			</Panel>

			{#if isOwner}
				<Panel
					title="Invite codes"
					description="Single-use codes; generate one and share it with someone who should join."
					bodyClass="p-0"
				>
					{#snippet actions()}
						<Button size="sm" onclick={generateInvite}>
							<KeyRound class="size-4" /> Generate
						</Button>
					{/snippet}
					{#if invitesError}
						<div class="px-5 pt-4">
							<Alert variant="destructive">
								<TriangleAlert class="size-4" />
								<AlertDescription>{invitesError}</AlertDescription>
							</Alert>
						</div>
					{/if}
					{#if invitesLoading}
						<div class="p-5">
							<Skeleton class="h-9 w-full" />
						</div>
					{:else if invites.length === 0}
						<div class="flex items-center gap-3.5 px-5 py-5">
							<div
								class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-link/10 text-link"
							>
								<KeyRound class="size-5" />
							</div>
							<div>
								<p class="text-sm font-semibold">No outstanding invite codes</p>
								<p class="mt-0.5 text-[13px] text-muted-foreground">
									Generate one to invite someone.
								</p>
							</div>
						</div>
					{:else}
						<ul class="divide-y divide-border/70">
							{#each invites as inv (inv.code)}
								<li class="flex items-center justify-between gap-2 px-5 py-3">
									<code class="font-mono text-[13px] font-semibold tracking-wide">
										{inv.code}
									</code>
									<span class="flex shrink-0 items-center gap-1">
										<Button variant="outline" size="sm" onclick={() => copyCode(inv.code)}>
											<Copy class="size-4" />
											{copied === inv.code ? 'Copied' : 'Copy'}
										</Button>
										<Button
											variant="ghost"
											size="icon-sm"
											title="Revoke code"
											aria-label="Revoke code"
											disabled={confirmRequest !== null}
											onclick={() => revokeInvite(inv.code)}
										>
											<Trash2 class="size-4" />
										</Button>
									</span>
								</li>
							{/each}
						</ul>
					{/if}
				</Panel>
			{/if}
		</section>

		<section id="danger-zone" class="scroll-mt-24">
			<Panel title="Danger zone" description="Actions that affect the whole Team." bodyClass="p-0">
				<div class="divide-y divide-border/70">
					{#if canLeave}
						<div class="flex items-center justify-between gap-4 px-5 py-4">
							<div>
								<p class="text-sm font-semibold">Leave Team</p>
								<p class="mt-0.5 text-xs text-muted-foreground">Your Links stay with the Team.</p>
							</div>
							<Button variant="outline" size="sm" disabled={confirmRequest !== null || !me} onclick={leave}>
								<LogOut class="size-4" /> Leave
							</Button>
						</div>
					{/if}
					{#if isAdmin}
						<div class="flex items-center justify-between gap-4 px-5 py-4">
							<div>
								<p class="text-sm font-semibold text-destructive">Delete Team</p>
								<p class="mt-0.5 text-xs text-muted-foreground">
									Its Links revert to Personal for their Creators.
								</p>
							</div>
							<Button
								variant="destructive"
								size="sm"
								disabled={confirmRequest !== null}
								onclick={removeTeam}
							>
								<Trash2 class="size-4" /> Delete Team
							</Button>
						</div>
					{/if}
				</div>
			</Panel>
		</section>
	</div>
</div>

<ConfirmDialog request={confirmRequest} onclose={() => (confirmRequest = null)} />
