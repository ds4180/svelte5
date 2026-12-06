<script lang="ts">
	import Icon from '@iconify/svelte';

	interface Props {
		routes: any[];
		routeSearch: string;
		filterType: string;
		onCreate: () => void;
		onEdit: (route: any) => void;
		onManageRosters: (routeName: string) => void;
		onManageSegments: (routeName: string) => void;
	}

	let {
		routes,
		routeSearch = $bindable(''),
		filterType = $bindable('ALL'),
		onCreate,
		onEdit,
		onManageRosters,
		onManageSegments
	}: Props = $props();
</script>

<!-- [탭 1] 노선 정의 -->
<div class="space-y-4">
	<div
		class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4"
	>
		<div class="flex flex-wrap items-center gap-2">
			<input
				type="text"
				bind:value={routeSearch}
				placeholder="노선명 검색..."
				class="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold focus:border-blue-500 focus:bg-white focus:outline-none"
			/>
			<select
				bind:value={filterType}
				class="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700"
			>
				<option value="ALL">전체 유형</option>
				<option value="REGULAR">정규 노선</option>
				<option value="TEMPORARY">임시 노선</option>
			</select>
		</div>
		<button
			type="button"
			onclick={onCreate}
			class="inline-flex items-center gap-1.5 rounded-2xl bg-blue-600 px-5 py-2.5 text-xs font-black text-white shadow-sm hover:bg-blue-700"
		>
			<Icon icon="ph:plus-bold" />
			<span>새 노선 정의</span>
		</button>
	</div>

	<div class="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
		{#each routes as r (r.route_name)}
			<div
				class="flex flex-col justify-between rounded-2xl border-2 border-slate-200 bg-white p-6 shadow-sm transition hover:border-blue-400"
			>
				<div>
					<div class="mb-3 flex items-start justify-between">
						<span
							class="rounded-lg border px-2.5 py-0.5 text-[10px] font-black {r.route_type ===
							'REGULAR'
								? 'border-blue-200 bg-blue-50 text-blue-700'
								: 'border-amber-200 bg-amber-50 text-amber-700'}"
						>
							{r.route_type === 'REGULAR' ? '정규노선' : '임시노선'}
						</span>
						<button
							type="button"
							onclick={() => onEdit(r)}
							class="rounded-lg px-2.5 py-1 text-xs font-bold text-blue-600 hover:bg-blue-50"
						>
							수정
						</button>
					</div>
					<h3 class="text-2xl font-black tracking-tight text-slate-900">{r.route_name}</h3>
					<div class="mt-3 flex flex-wrap gap-2 text-xs font-bold text-slate-500">
						<span class="rounded-lg bg-slate-100 px-2.5 py-1"
							>현재 차량 {r.active_version?.vehicle_count || 0}대</span
						>
						<span class="rounded-lg bg-emerald-50 px-2.5 py-1 text-emerald-700"
							>로번 이력 {r.version_count}건</span
						>
						<span class="rounded-lg bg-amber-50 px-2.5 py-1 text-amber-700"
							>구간 {r.segment_count}개</span
						>
					</div>
				</div>
				<div
					class="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs font-black"
				>
					<button
						type="button"
						onclick={() => onManageRosters(r.route_name)}
						class="text-emerald-600 hover:underline"
					>
						로번 이력 관리 →
					</button>
					<button
						type="button"
						onclick={() => onManageSegments(r.route_name)}
						class="text-amber-600 hover:underline"
					>
						구간 시간 입력 →
					</button>
				</div>
			</div>
		{/each}
	</div>
</div>
