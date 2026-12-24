<script lang="ts">
	import { onDestroy } from 'svelte';
	import {
		BarController,
		BarElement,
		CategoryScale,
		Chart,
		Legend,
		LinearScale,
		Tooltip
	} from 'chart.js';
	import type { TimeseriesRow } from '$lib/types';
	import { themeState } from '$lib/theme.svelte';
	import VisitsEmptyState from '$lib/components/VisitsEmptyState.svelte';

	Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip, Legend);

	let {
		rows,
		comparison = undefined,
		// A second Link's visits, aligned index-by-index with rows, and its
		// Code for the legend entry. Rendered in a third muted style.
		compare = undefined
	}: {
		rows: TimeseriesRow[];
		// Previous-period buckets aligned index-by-index with rows.
		comparison?: TimeseriesRow[];
		compare?: { code: string; rows: TimeseriesRow[] };
	} = $props();

	let canvas = $state<HTMLCanvasElement | null>(null);
	let chart: Chart | null = null;

	// themeColor resolves a design-token CSS variable (e.g. --chart-1) and
	// applies alpha, so the chart matches the app's light/dark palette.
	function themeColor(name: string, alpha: number): string {
		const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
		if (!raw) return `rgba(128, 128, 128, ${alpha})`;
		if (raw.endsWith(')')) {
			return `${raw.slice(0, -1)} / ${alpha})`;
		}
		return raw;
	}

	function shortDay(day: string): string {
		const [, m, d] = day.slice(0, 10).split('-');
		return `${Number(m)}/${Number(d)}`;
	}

	$effect(() => {
		if (!canvas) {
			chart?.destroy();
			chart = null;
			return;
		}
		if (!chart) {
			chart = new Chart(canvas, {
				type: 'bar',
				data: {
					labels: [],
					datasets: [
						{
							label: 'Visits',
							data: [],
							backgroundColor: themeColor('--chart-1', 0.88),
							borderRadius: 4,
							maxBarThickness: 26,
							barPercentage: 0.72,
							categoryPercentage: 0.66
						},
						{
							label: 'Visitors',
							data: [],
							backgroundColor: themeColor('--muted-foreground', 0.28),
							borderRadius: 4,
							maxBarThickness: 26,
							barPercentage: 0.72,
							categoryPercentage: 0.66
						},
						{
							label: 'Previous visits',
							data: [],
							backgroundColor: themeColor('--chart-1', 0.22),
							borderRadius: 4,
							maxBarThickness: 26,
							barPercentage: 0.72,
							categoryPercentage: 0.66
						},
						{
							label: 'Compared visits',
							data: [],
							backgroundColor: themeColor('--chart-3', 0.55),
							borderRadius: 4,
							maxBarThickness: 26,
							barPercentage: 0.72,
							categoryPercentage: 0.66
						}
					]
				},
				options: {
					responsive: true,
					maintainAspectRatio: false,
					// Render chart text in the app font, not Chart.js's default.
					font: { family: getComputedStyle(document.documentElement).fontFamily, size: 11 },
					interaction: { mode: 'index', intersect: false },
					plugins: {
						legend: { display: false },
						tooltip: {
							backgroundColor: themeColor('--popover', 0.98),
							titleColor: themeColor('--foreground', 1),
							bodyColor: themeColor('--muted-foreground', 1),
							borderColor: themeColor('--border', 1),
							borderWidth: 1,
							padding: 10,
							cornerRadius: 10,
							boxWidth: 8,
							boxHeight: 8,
							callbacks: {
								title(items) {
									const idx = items[0]?.dataIndex ?? 0;
									return rows[idx]?.day.slice(0, 10) ?? '';
								}
							}
						}
					},
					scales: {
						x: {
							grid: { display: false },
							border: { display: false },
							ticks: {
								color: themeColor('--muted-foreground', 0.85),
								maxTicksLimit: 12,
								maxRotation: 0,
								padding: 4
							}
						},
						y: {
							beginAtZero: true,
							grid: { color: themeColor('--border', 0.5), drawTicks: false },
							border: { display: false },
							ticks: {
								color: themeColor('--muted-foreground', 0.85),
								precision: 0,
								padding: 6
							}
						}
					}
				}
			});
		}
		// Labels come from the primary series, or from the compared Link's
		// zero-filled series when the primary Link has no visits yet.
		const labelRows = rows.length ? rows : (compare?.rows ?? []);
		chart.data.labels = labelRows.map((r) => shortDay(r.day));
		chart.data.datasets[0].data = rows.map((r) => r.visits);
		chart.data.datasets[1].data = rows.map((r) => r.unique_visitors);
		chart.data.datasets[2].data = comparison
			? rows.map((_, i) => comparison[i]?.visits ?? 0)
			: [];
		chart.data.datasets[3].data = compare
			? rows.map((_, i) => compare.rows[i]?.visits ?? 0)
			: [];
		chart.update();
	});

	onDestroy(() => {
		chart?.destroy();
		chart = null;
	});

	// Re-resolve every themed color when the theme flips (light/dark toggle or
	// OS change), so an open chart keeps matching the active palette. The
	// `dark` class on <html> has already swapped the CSS variables. Tick and
	// grid colors are frozen at construction unless refreshed here too.
	$effect(() => {
		themeState.effectiveDark;
		if (!chart) return;
		chart.data.datasets[0].backgroundColor = themeColor('--chart-1', 0.88);
		chart.data.datasets[1].backgroundColor = themeColor('--muted-foreground', 0.28);
		chart.data.datasets[2].backgroundColor = themeColor('--chart-1', 0.22);
		chart.data.datasets[3].backgroundColor = themeColor('--chart-3', 0.55);
		const tickColor = themeColor('--muted-foreground', 0.85);
		const gridColor = themeColor('--border', 0.6);
		if (chart.options.scales?.x?.ticks) chart.options.scales.x.ticks.color = tickColor;
		if (chart.options.scales?.y?.ticks) chart.options.scales.y.ticks.color = tickColor;
		if (chart.options.scales?.y?.grid) chart.options.scales.y.grid.color = gridColor;
		chart.update();
	});
</script>

{#if rows.length === 0 && !compare}
	<VisitsEmptyState compact />
{:else}
	<div class="space-y-3">
		<div class="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
			<span class="inline-flex items-center gap-1.5">
				<span class="size-2 rounded-full bg-chart-1"></span>
				Visits
			</span>
			<span class="inline-flex items-center gap-1.5">
				<span class="size-2 rounded-full bg-muted-foreground/30"></span>
				Visitors
			</span>
			{#if comparison}
				<span class="inline-flex items-center gap-1.5">
					<span class="size-2 rounded-full bg-chart-1/25"></span>
					Previous visits
				</span>
			{/if}
			{#if compare}
				<span class="inline-flex items-center gap-1.5">
					<span class="size-2 rounded-full" style="background: {themeColor('--chart-3', 0.55)}"></span>
					{compare.code}
				</span>
			{/if}
		</div>
		<div class="h-60 w-full">
			<canvas bind:this={canvas}></canvas>
		</div>
	</div>
{/if}
