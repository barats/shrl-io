<script lang="ts">
	import '../app.css';
	import { page } from '$app/state';
	import { Button } from '$lib/components/ui/button';
</script>

<svelte:head>
	<title>{page.status === 404 ? 'Page not found - shrl.io' : 'Something went wrong - shrl.io'}</title>
</svelte:head>

<div class="flex min-h-dvh items-center justify-center bg-background px-4">
	<div class="w-full max-w-sm text-center">
		<p class="num font-mono text-sm font-medium text-muted-foreground">
			{page.status}
		</p>
		{#if page.status === 404}
			<h1 class="mt-2 text-2xl font-semibold tracking-tight">Page not found</h1>
			<p class="mt-2 text-sm text-muted-foreground">
				The page you're looking for doesn't exist.
			</p>
		{:else}
			<h1 class="mt-2 text-2xl font-semibold tracking-tight">Something went wrong</h1>
			<p class="mt-2 text-sm text-muted-foreground">
				{page.error?.message ?? 'An unexpected error occurred.'}
			</p>
		{/if}
		<div class="mt-6">
			<Button href="/" variant="outline">Back to Dashboard</Button>
		</div>
	</div>
</div>
