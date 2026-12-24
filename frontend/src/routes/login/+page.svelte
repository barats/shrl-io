<script lang="ts">
	import { api } from '$lib/api';
	import ThemeToggle from '$lib/components/ThemeToggle.svelte';
	import { Alert, AlertDescription, AlertTitle } from '$lib/components/ui/alert';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { TriangleAlert } from '@lucide/svelte';

	let username = $state('');
	let password = $state('');
	let error = $state('');
	let submitting = $state(false);

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		submitting = true;
		error = '';
		try {
			await api.login(username, password);
			// Full navigation so the root layout re-runs its server load with the
			// now-valid session; a client-side goto would keep the unauthenticated
			// layout data (no username / admin nav) until the next reload.
			window.location.assign('/');
		} catch (e) {
			error = (e as Error).message;
		} finally {
			submitting = false;
		}
	}
</script>

<svelte:head>
	<title>Sign in - shrl.io</title>
</svelte:head>

<div class="fixed top-3 right-3">
	<ThemeToggle />
</div>

<div class="flex min-h-dvh items-center justify-center bg-background px-4 py-10">
	<div class="w-full max-w-sm">
		<div class="mb-6 flex items-center justify-center gap-2.5">
			<span
				class="flex size-9 items-center justify-center rounded-xl bg-foreground text-[15px] font-bold text-background"
			>
				s
			</span>
			<span class="text-xl font-semibold tracking-tight">shrl.io</span>
		</div>
		<div class="rounded-xl border bg-card p-6 shadow-xs">
			<h1 class="text-xl font-semibold tracking-tight">Sign in</h1>
			<p class="mt-1 text-sm text-muted-foreground">Manage your Links and analytics.</p>

			{#if error}
				<Alert variant="destructive" class="mt-4">
					<TriangleAlert class="size-4" />
					<AlertTitle>Sign in failed</AlertTitle>
					<AlertDescription>{error}</AlertDescription>
				</Alert>
			{/if}

			<form onsubmit={submit} class="mt-6 space-y-4">
				<div class="space-y-1.5">
					<Label for="username">Username</Label>
					<Input
						id="username"
						type="text"
						bind:value={username}
						autocomplete="username"
						placeholder="admin"
						required
					/>
				</div>
				<div class="space-y-1.5">
					<Label for="password">Password</Label>
					<Input
						id="password"
						type="password"
						bind:value={password}
						autocomplete="current-password"
						placeholder="••••••••••"
						required
					/>
				</div>
				<Button type="submit" class="h-10 w-full" disabled={submitting}>
					{submitting ? 'Signing in…' : 'Sign in'}
				</Button>
			</form>
		</div>
	</div>
</div>
