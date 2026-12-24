<script lang="ts">
	import { api } from '$lib/api';
	import { Alert, AlertDescription } from '$lib/components/ui/alert';
	import { Button } from '$lib/components/ui/button';
	import { Checkbox } from '$lib/components/ui/checkbox';
	import * as Dialog from '$lib/components/ui/dialog';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import {
		Select,
		SelectContent,
		SelectItem,
		SelectTrigger
	} from '$lib/components/ui/select';
	import { localInputToUTC } from '$lib/utils';
	import { Plus, TriangleAlert } from '@lucide/svelte';

	let {
		open = $bindable(false),
		baseURLs,
		defaultBaseURL,
		teamId = undefined,
		onCreated
	}: {
		open: boolean;
		baseURLs: string[];
		defaultBaseURL: string;
		teamId?: string;
		onCreated?: () => void;
	} = $props();

	let createBaseURL = $state('');
	let createDestination = $state('');
	let createRemark = $state('');
	let createForwardUTM = $state(false);
	let createExpiresAt = $state('');
	let createStartsAt = $state('');
	let creating = $state(false);
	let error = $state('');

	$effect(() => {
		if (!open) return;
		createBaseURL = defaultBaseURL;
		createDestination = '';
		createRemark = '';
		createForwardUTM = false;
		createExpiresAt = '';
		createStartsAt = '';
		error = '';
	});

	async function create() {
		creating = true;
		error = '';
		try {
			const input = {
				base_url: createBaseURL,
				destination: createDestination,
				remark: createRemark || undefined,
				forward_utm: createForwardUTM,
				expires_at: localInputToUTC(createExpiresAt),
				starts_at: localInputToUTC(createStartsAt)
			};
			if (teamId !== undefined) {
				await api.createTeamLink(teamId, input);
			} else {
				await api.createLink(input);
			}
			open = false;
			onCreated?.();
		} catch (e) {
			error = (e as Error).message;
		} finally {
			creating = false;
		}
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="sm:max-w-lg">
		<Dialog.Header>
			<Dialog.Title>Create a Link</Dialog.Title>
			<Dialog.Description>
				{teamId !== undefined
					? 'Shorten a Destination under a registered Base URL. The Team owns the Link.'
					: "Shorten a Destination under this instance's registered Base URLs."}
			</Dialog.Description>
		</Dialog.Header>
		{#if error}
			<Alert variant="destructive">
				<TriangleAlert class="size-4" />
				<AlertDescription>{error}</AlertDescription>
			</Alert>
		{/if}
		<form
			onsubmit={(e) => {
				e.preventDefault();
				create();
			}}
			class="space-y-4"
		>
			<div class="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
				<div class="space-y-1.5 sm:col-span-2">
					<Label for="dlg-destination">Destination</Label>
					<Input
						id="dlg-destination"
						bind:value={createDestination}
						placeholder="https://example.com"
						required
					/>
				</div>
				<div class="space-y-1.5">
					<Label for="dlg-base-url">Base URL</Label>
					<Select type="single" bind:value={createBaseURL}>
						<SelectTrigger id="dlg-base-url" class="w-full">
							<span data-slot="select-value">{createBaseURL || 'Base URL'}</span>
						</SelectTrigger>
						<SelectContent>
							{#each baseURLs as url (url)}
								<SelectItem value={url} label={url} />
							{/each}
						</SelectContent>
					</Select>
				</div>
				<div class="space-y-1.5">
					<Label for="dlg-remark">Remark (optional)</Label>
					<Input
						id="dlg-remark"
						bind:value={createRemark}
						placeholder="What this Link is for"
					/>
				</div>
				<div class="space-y-1.5">
					<Label for="dlg-expires-at">Expires at (optional)</Label>
					<Input
						id="dlg-expires-at"
						type="datetime-local"
						bind:value={createExpiresAt}
					/>
					<p class="text-xs text-muted-foreground">Local time. Leave empty for no expiry.</p>
				</div>
				<div class="space-y-1.5">
					<Label for="dlg-starts-at">Starts at (optional)</Label>
					<Input
						id="dlg-starts-at"
						type="datetime-local"
						bind:value={createStartsAt}
					/>
					<p class="text-xs text-muted-foreground">
						Local time. Returns 404 until then; leave empty to go live now.
					</p>
				</div>
				<div class="flex items-start gap-2 sm:col-span-2">
					<Checkbox id="dlg-forward-utm" bind:checked={createForwardUTM} class="mt-0.5" />
					<Label
						for="dlg-forward-utm"
						class="font-normal leading-snug text-[13px] text-muted-foreground"
					>
						Forward UTM parameters from the short URL to the Destination
					</Label>
				</div>
			</div>
			<div class="-mx-5 -mb-5 mt-1 flex justify-end gap-2 border-t bg-muted/40 px-5 py-3.5">
				<Button type="button" variant="outline" onclick={() => (open = false)}>
					Cancel
				</Button>
				<Button type="submit" disabled={creating}>
					{#if creating}
						Creating…
					{:else}
						<Plus class="size-4" /> Create Link
					{/if}
				</Button>
			</div>
		</form>
	</Dialog.Content>
</Dialog.Root>
