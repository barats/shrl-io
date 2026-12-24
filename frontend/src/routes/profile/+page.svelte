<script lang="ts">
	import { onMount } from 'svelte';
	import { api } from '$lib/api';
	import type { ApiKey, User } from '$lib/types';
	import ConfirmDialog, { type ConfirmRequest } from '$lib/components/ConfirmDialog.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import Panel from '$lib/components/Panel.svelte';
	import SectionNav from '$lib/components/SectionNav.svelte';
	import { friendlyDate, relativeDate } from '$lib/utils';
	import { Alert, AlertDescription, AlertTitle } from '$lib/components/ui/alert';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import {
		Table,
		TableBody,
		TableCell,
		TableHead,
		TableHeader,
		TableRow
	} from '$lib/components/ui/table';
	import { Copy, KeyRound, Plus, Trash2, TriangleAlert } from '@lucide/svelte';

	let me = $state<User | null>(null);

	// Change password
	let currentPassword = $state('');
	let newPassword = $state('');
	let confirmPassword = $state('');
	let changingPassword = $state(false);
	let passwordError = $state('');
	let passwordSuccess = $state('');

	// API keys
	let keys = $state<ApiKey[]>([]);
	let kLoading = $state(true);
	let kError = $state('');
	let newKeyName = $state('');
	let creatingKey = $state(false);
	let keyError = $state('');
	let newSecret = $state('');
	let confirmRequest = $state<ConfirmRequest | null>(null);
	let secretCopied = $state(false);

	// The API keys section only renders once the forced password change is
	// cleared; the rail follows so it never shows a dead anchor.
	const sections = $derived(
		me && !me.must_change_password
			? [
					{ id: 'password', label: 'Password' },
					{ id: 'api-keys', label: 'API keys' }
				]
			: [{ id: 'password', label: 'Password' }]
	);

	onMount(async () => {
		try {
			me = await api.me();
		} catch {
			/* session is required; the layout guards it */
		}
		if (me && !me.must_change_password) {
			await loadKeys();
		} else {
			kLoading = false;
		}
	});

	async function changePassword(event: SubmitEvent) {
		event.preventDefault();
		passwordError = '';
		passwordSuccess = '';
		if (newPassword !== confirmPassword) {
			passwordError = 'Passwords do not match';
			return;
		}
		changingPassword = true;
		try {
			await api.changePassword(currentPassword, newPassword);
			passwordSuccess = 'Password changed.';
			currentPassword = '';
			newPassword = '';
			confirmPassword = '';
			me = await api.me();
			if (me && !me.must_change_password) {
				await loadKeys();
			}
		} catch (e) {
			passwordError = (e as Error).message;
		} finally {
			changingPassword = false;
		}
	}

	async function loadKeys() {
		kLoading = true;
		kError = '';
		try {
			keys = await api.listApiKeys();
		} catch (e) {
			kError = (e as Error).message;
		} finally {
			kLoading = false;
		}
	}

	async function createKey(event: SubmitEvent) {
		event.preventDefault();
		creatingKey = true;
		keyError = '';
		newSecret = '';
		try {
			const res = await api.createApiKey(newKeyName.trim());
			newSecret = res.secret;
			newKeyName = '';
			await loadKeys();
		} catch (e) {
			keyError = (e as Error).message;
		} finally {
			creatingKey = false;
		}
	}

	function revokeKey(id: number) {
		confirmRequest = {
			title: 'Revoke this API key?',
			description: 'Anything using it stops working immediately. This cannot be undone.',
			confirmLabel: 'Revoke',
			destructive: true,
			action: async () => {
				keyError = '';
				try {
					await api.revokeApiKey(id);
					await loadKeys();
				} catch (e) {
					keyError = (e as Error).message;
				}
			}
		};
	}

	async function copySecret() {
		try {
			await navigator.clipboard.writeText(newSecret);
			secretCopied = true;
			setTimeout(() => (secretCopied = false), 2000);
		} catch {
			/* clipboard unavailable */
		}
	}
</script>

<svelte:head>
	<title>Profile - shrl.io</title>
</svelte:head>

<PageHeader title="Profile" description="Your password and API keys for programmatic access." />

{#if me}
	<div class="mb-6 flex items-center gap-3.5 rounded-xl border bg-card px-4 py-3.5 shadow-xs">
		<div
			class="flex size-10 shrink-0 items-center justify-center rounded-full bg-link/10 text-sm font-semibold text-link"
		>
			{me.username.slice(0, 1).toUpperCase()}
		</div>
		<div class="min-w-0">
			<div class="flex items-center gap-2">
				<p class="truncate text-sm font-semibold leading-tight">{me.username}</p>
				{#if me.is_admin}
					<Badge>Admin</Badge>
				{/if}
			</div>
			<p class="mt-0.5 text-xs text-muted-foreground">
				Member since {friendlyDate(me.created_at)}
			</p>
		</div>
	</div>
{/if}

<div class="grid gap-6 md:grid-cols-[200px_minmax(0,1fr)]">
	<SectionNav {sections} label="Profile sections" />

	<div class="min-w-0 max-w-3xl space-y-5">
		<section id="password" class="scroll-mt-24">
			<Panel
				title="Change password"
				description="Changing your password signs out every other session and revokes all API keys. Only this session stays signed in."
			>
				{#if me?.must_change_password}
					<Alert class="mb-4">
						<TriangleAlert class="size-4" />
						<AlertTitle>Password change required</AlertTitle>
						<AlertDescription>
							An admin reset your password. Set a new one below before using shrl.io.
						</AlertDescription>
					</Alert>
				{/if}
				{#if passwordError}
					<Alert variant="destructive" class="mb-3">
						<TriangleAlert class="size-4" />
						<AlertDescription>{passwordError}</AlertDescription>
					</Alert>
				{/if}
				{#if passwordSuccess}
					<Alert class="mb-3">
						<KeyRound class="size-4" />
						<AlertDescription>{passwordSuccess}</AlertDescription>
					</Alert>
				{/if}
				<form onsubmit={changePassword} class="max-w-sm space-y-4">
					<div class="space-y-1.5">
						<Label for="current-password">Current password</Label>
						<Input
							id="current-password"
							type="password"
							bind:value={currentPassword}
							autocomplete="current-password"
							required
						/>
					</div>
					<div class="space-y-1.5">
						<Label for="new-password">New password</Label>
						<Input
							id="new-password"
							type="password"
							bind:value={newPassword}
							autocomplete="new-password"
							minlength={8}
							required
							aria-describedby="new-password-help"
						/>
						<p id="new-password-help" class="text-xs text-muted-foreground">
							At least 8 characters.
						</p>
					</div>
					<div class="space-y-1.5">
						<Label for="confirm-password">Confirm new password</Label>
						<Input
							id="confirm-password"
							type="password"
							bind:value={confirmPassword}
							autocomplete="new-password"
							minlength={8}
							required
						/>
					</div>
					<Button type="submit" disabled={changingPassword}>
						{changingPassword ? 'Saving…' : 'Change password'}
					</Button>
				</form>
			</Panel>
		</section>

		{#if me && !me.must_change_password}
			<section id="api-keys" class="scroll-mt-24">
				<Panel
					title="API keys"
					description="Long-lived credentials for scripts and CI. They never expire, are revoked explicitly, and are shown only once at creation."
					bodyClass="p-0"
				>
					{#if keyError}
						<div class="px-5 pt-4">
							<Alert variant="destructive">
								<TriangleAlert class="size-4" />
								<AlertDescription>{keyError}</AlertDescription>
							</Alert>
						</div>
					{/if}
					{#if newSecret}
						<div class="m-5 rounded-xl border bg-muted/30 p-4">
							<div class="flex items-start justify-between gap-3">
								<div class="flex items-start gap-3">
									<div
										class="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-link/10 text-link"
									>
										<KeyRound class="size-4" />
									</div>
									<div>
										<p class="text-sm font-semibold">API key created</p>
										<p class="mt-0.5 text-xs text-muted-foreground">
											This secret is shown once. Copy it now; it will not be shown again.
										</p>
									</div>
								</div>
								<Button type="button" variant="outline" size="sm" onclick={copySecret}>
									<Copy class="size-4" /> {secretCopied ? 'Copied!' : 'Copy'}
								</Button>
							</div>
							<p
								class="mt-3 rounded-lg border bg-card px-3 py-2 font-mono text-[13px] font-semibold break-all"
							>
								{newSecret}
							</p>
						</div>
					{/if}
					{#if kError}
						<div class="px-5 pt-4">
							<Alert variant="destructive">
								<TriangleAlert class="size-4" />
								<AlertTitle>Could not load API keys</AlertTitle>
								<AlertDescription>{kError}</AlertDescription>
							</Alert>
						</div>
					{:else if kLoading}
						<div class="space-y-3 p-5">
							{#each [0, 1, 2] as i (i)}
								<Skeleton class="h-9 w-full" />
							{/each}
						</div>
					{:else if keys.length === 0}
						<div class="flex items-center gap-3.5 px-5 py-5">
							<div
								class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-link/10 text-link"
							>
								<KeyRound class="size-5" />
							</div>
							<div>
								<p class="text-sm font-semibold">No API keys yet</p>
								<p class="mt-0.5 text-[13px] text-muted-foreground">
									Create one below for your scripts and CI.
								</p>
							</div>
						</div>
					{:else}
						<div class="overflow-x-auto">
							<Table class="sm:min-w-[440px]">
								<TableHeader>
									<TableRow>
										<TableHead class="pl-3 sm:pl-5">Name</TableHead>
										<TableHead class="hidden w-36 sm:table-cell">Created</TableHead>
										<TableHead class="w-16 pr-3 sm:w-20 sm:pr-5"><span class="sr-only">Actions</span></TableHead>
									</TableRow>
								</TableHeader>
								<TableBody>
									{#each keys as key (key.id)}
										<TableRow>
											<TableCell class="pl-3 py-3 font-medium sm:pl-5">{key.name}</TableCell>
											<TableCell class="num hidden text-xs text-muted-foreground sm:table-cell">
												<span title={key.created_at.slice(0, 10)}>
													{relativeDate(key.created_at)}
												</span>
											</TableCell>
											<TableCell class="pr-3 py-3 sm:pr-5">
												<Button
													variant="ghost"
													size="icon-sm"
													title="Revoke key"
													aria-label="Revoke key"
													disabled={confirmRequest !== null}
													onclick={() => revokeKey(key.id)}
												>
													<Trash2 class="size-4" />
												</Button>
											</TableCell>
										</TableRow>
									{/each}
								</TableBody>
							</Table>
						</div>
					{/if}
					<form onsubmit={createKey} class="flex gap-2 border-t border-border/70 px-5 py-3">
						<Input
							placeholder="e.g. ci"
							bind:value={newKeyName}
							class="flex-1"
							name="new-key-name"
							aria-label="New key name"
							maxlength={64}
							required
						/>
						<Button type="submit" disabled={creatingKey}>
							<Plus class="size-4" /> Create key
						</Button>
					</form>
				</Panel>
			</section>
		{/if}
	</div>
</div>

<ConfirmDialog request={confirmRequest} onclose={() => (confirmRequest = null)} />
