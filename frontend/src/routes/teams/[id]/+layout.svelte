<script lang="ts">
	// The root layout owns the shared app shell (sidebar, top bar, mobile
	// drawer); the team layout only carries the team load data.
	let { children } = $props();
</script>

{@render children()}
