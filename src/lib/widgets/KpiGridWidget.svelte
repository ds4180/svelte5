<script lang="ts">
	/**
	 * ============================================================================
	 * [KPI / 현황 숫자 카드 위젯 (src/lib/widgets/KpiGridWidget.svelte)]
	 * ============================================================================
	 * 사용 예시:
	 *   <div data-widget="kpi-grid" data-title="금월 운영 현황" data-items='[{"label":"무사고 일수","value":"28일","sub":"목표 30일","tone":"emerald"},{"label":"정상 운행률","value":"99.4%","sub":"전월 +0.2%","tone":"blue"}]'></div>
	 */
	import Icon from '@iconify/svelte';

	export interface KpiCardItem {
		label: string;
		value: string;
		sub?: string;
		tone?: 'blue' | 'emerald' | 'amber' | 'rose' | 'violet' | 'slate' | string;
		icon?: string;
	}

	let {
		title = '',
		items = []
	}: {
		title?: string;
		items?: KpiCardItem[];
	} = $props();

	const validItems = $derived(
		(items || []).filter((item) => Boolean(item && (item.label || item.value)))
	);

	const TONE_MAP: Record<string, { border: string; iconBg: string; valueText: string; subText: string }> = {
		blue: {
			border: 'border-blue-100 hover:border-blue-300',
			iconBg: 'bg-blue-50 text-blue-600',
			valueText: 'text-slate-900',
			subText: 'text-blue-600'
		},
		emerald: {
			border: 'border-emerald-100 hover:border-emerald-300',
			iconBg: 'bg-emerald-50 text-emerald-600',
			valueText: 'text-slate-900',
			subText: 'text-emerald-600'
		},
		amber: {
			border: 'border-amber-100 hover:border-amber-300',
			iconBg: 'bg-amber-50 text-amber-600',
			valueText: 'text-slate-900',
			subText: 'text-amber-600'
		},
		rose: {
			border: 'border-rose-100 hover:border-rose-300',
			iconBg: 'bg-rose-50 text-rose-600',
			valueText: 'text-slate-900',
			subText: 'text-rose-600'
		},
		violet: {
			border: 'border-violet-100 hover:border-violet-300',
			iconBg: 'bg-violet-50 text-violet-600',
			valueText: 'text-slate-900',
			subText: 'text-violet-600'
		},
		slate: {
			border: 'border-slate-200 hover:border-slate-300',
			iconBg: 'bg-slate-100 text-slate-600',
			valueText: 'text-slate-900',
			subText: 'text-slate-500'
		}
	};

	const gridColsClass = $derived(
		validItems.length === 1
			? 'grid-cols-1'
			: validItems.length === 2
				? 'grid-cols-2'
				: validItems.length === 3
					? 'grid-cols-2 sm:grid-cols-3'
					: 'grid-cols-2 lg:grid-cols-4'
	);
</script>

{#if validItems.length > 0}
	<section class="not-prose my-4 space-y-2.5">
		{#if title}
			<h3 class="flex items-center gap-1.5 text-xs font-black tracking-wide text-slate-500 uppercase">
				<Icon icon="ph:chart-line-up-bold" class="h-4 w-4 text-blue-600" />
				<span>{title}</span>
			</h3>
		{/if}

		<div class="grid gap-3 {gridColsClass}">
			{#each validItems as item, idx (`${item.label}-${idx}`)}
				{@const tone = TONE_MAP[item.tone || 'blue'] || TONE_MAP.blue}
				<div class="rounded-2xl border-2 bg-white p-4 shadow-xs transition {tone.border}">
					<div class="mb-2 flex items-center justify-between gap-2">
						<span class="truncate text-[11px] font-black tracking-wider text-slate-400 uppercase">
							{item.label}
						</span>
						<span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl {tone.iconBg}">
							<Icon icon={item.icon || 'ph:chart-bar-bold'} class="h-4 w-4" />
						</span>
					</div>
					<div class="text-2xl font-black tracking-tight sm:text-3xl {tone.valueText}">
						{item.value}
					</div>
					{#if item.sub}
						<div class="mt-1.5 truncate text-[11px] font-bold {tone.subText}">
							{item.sub}
						</div>
					{/if}
				</div>
			{/each}
		</div>
	</section>
{/if}
