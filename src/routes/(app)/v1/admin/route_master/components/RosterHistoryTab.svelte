<script lang="ts">
	import Icon from '@iconify/svelte';
	import RosterAppendForm, { type AppendRosterFormData } from './RosterAppendForm.svelte';

	type ScopeFilter = 'ALL' | 'PAST' | 'ACTIVE' | 'FUTURE';

	interface Props {
		uniqueRoutes: any[];
		routeMasters: any[];
		selectedRouteName: string;
		showAppendForm: boolean;
		appendForm: AppendRosterFormData;
		appendTimetables: any[];
		appending: boolean;
		onOpenAppend: (sourceVersion?: any) => void;
		onSubmitAppend: () => void;
		onDeleteVersion: (v: any) => void;
		isFutureVersion: (v: any) => boolean;
	}

	let {
		uniqueRoutes,
		routeMasters,
		selectedRouteName = $bindable(''),
		showAppendForm = $bindable(false),
		appendForm = $bindable<AppendRosterFormData>(),
		appendTimetables = $bindable<any[]>([]),
		appending,
		onOpenAppend,
		onSubmitAppend,
		onDeleteVersion,
		isFutureVersion
	}: Props = $props();

	let rosterDateFilter = $state(''); // 특정 날짜 기준 활성 로번 확인용
	let rosterScopeFilter = $state<ScopeFilter>('ALL');
	let inspectingVersionId = $state<number | null>(null);

	const selectedRouteVersions = $derived.by(() => {
		const today = new Date().toISOString().slice(0, 10);
		const list = routeMasters
			.filter((m) => m.route_name === selectedRouteName)
			.sort((a, b) => (b.start_date || '').localeCompare(a.start_date || '') || b.id - a.id);

		return list.filter((v) => {
			if (rosterDateFilter) {
				const okStart = v.start_date <= rosterDateFilter;
				const okEnd = !v.end_date || v.end_date >= rosterDateFilter;
				if (!(okStart && okEnd)) return false;
			}
			if (rosterScopeFilter === 'PAST') return Boolean(v.end_date && v.end_date < today);
			if (rosterScopeFilter === 'FUTURE') return Boolean(v.start_date > today);
			if (rosterScopeFilter === 'ACTIVE')
				return v.start_date <= today && (!v.end_date || v.end_date >= today);
			return true;
		});
	});

	const SCOPE_OPTIONS: [ScopeFilter, string][] = [
		['ALL', '전체'],
		['PAST', '과거'],
		['ACTIVE', '현재'],
		['FUTURE', '미래']
	];

	function getVersionBadge(v: any) {
		const today = new Date().toISOString().slice(0, 10);
		if (v.end_date && v.end_date < today)
			return { label: '과거 이력', cls: 'bg-slate-100 text-slate-500 border-slate-200' };
		if (v.start_date > today)
			return { label: '미래 예정', cls: 'bg-amber-50 text-amber-700 border-amber-200' };
		return { label: '현재 적용중', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
	}
</script>

<!-- [탭 2] 로번 생성 (Append-Only 날짜별 과거·현재·미래 이력) -->
<div class="space-y-5">
	<div
		class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4"
	>
		<div class="flex flex-wrap items-center gap-2.5">
			<label for="roster-route-select" class="text-xs font-black text-slate-700">대상 노선:</label>
			<select
				id="roster-route-select"
				bind:value={selectedRouteName}
				class="rounded-xl border-2 border-slate-200 bg-white px-3.5 py-2 text-xs font-black text-slate-900"
			>
				{#each uniqueRoutes as r}
					<option value={r.route_name}>{r.route_name} ({r.version_count}개 버전)</option>
				{/each}
			</select>

			<div class="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
				{#each SCOPE_OPTIONS as [val, label]}
					<button
						type="button"
						onclick={() => (rosterScopeFilter = val)}
						class="rounded-lg px-2.5 py-1 text-[11px] font-black transition {rosterScopeFilter ===
						val
							? 'bg-emerald-600 text-white'
							: 'text-slate-600 hover:bg-white'}"
					>
						{label}
					</button>
				{/each}
			</div>

			<input
				type="date"
				bind:value={rosterDateFilter}
				title="특정 날짜 기준 적용 로번 필터"
				class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700"
			/>
			{#if rosterDateFilter}
				<button
					type="button"
					onclick={() => (rosterDateFilter = '')}
					class="text-xs font-bold text-rose-500 hover:underline"
				>
					날짜 초기화
				</button>
			{/if}
		</div>

		<button
			type="button"
			onclick={() => onOpenAppend()}
			class="inline-flex items-center gap-1.5 rounded-2xl bg-emerald-600 px-5 py-2.5 text-xs font-black text-white shadow-sm hover:bg-emerald-700"
		>
			<Icon icon="ph:plus-bold" />
			<span>새 로번 버전 추가 (Append-Only)</span>
		</button>
	</div>

	{#if showAppendForm}
		<RosterAppendForm
			{selectedRouteName}
			bind:appendForm
			bind:appendTimetables
			{appending}
			onCancel={() => (showAppendForm = false)}
			onSubmit={onSubmitAppend}
		/>
	{/if}

	<!-- 날짜별 이력 타임라인 -->
	<div class="space-y-3">
		{#if selectedRouteVersions.length === 0}
			<div
				class="rounded-2xl border-2 border-dashed border-slate-200 bg-white py-12 text-center text-xs font-bold text-slate-400"
			>
				조건에 해당하는 로번 이력이 없습니다.
			</div>
		{:else}
			{#each selectedRouteVersions as v (v.id)}
				{@const badge = getVersionBadge(v)}
				<div class="rounded-2xl border-2 border-slate-200 bg-white p-5 shadow-xs">
					<div class="flex flex-wrap items-center justify-between gap-3">
						<div class="flex flex-wrap items-center gap-2.5">
							<span class="rounded-lg border px-2.5 py-0.5 text-[11px] font-black {badge.cls}"
								>{badge.label}</span
							>
							<span class="font-mono text-sm font-black text-slate-900">{v.version}</span>
							<span class="text-xs font-bold text-slate-600">
								{v.start_date} ~ {v.end_date || '진행중 (종료일 없음)'}
							</span>
							<span
								class="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600"
							>
								로번 {v.vehicle_count}대 ({v.timetables?.length || 0}행)
							</span>
						</div>
						<div class="flex items-center gap-2">
							<button
								type="button"
								onclick={() => (inspectingVersionId = inspectingVersionId === v.id ? null : v.id)}
								class="rounded-lg border border-slate-200 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
							>
								{inspectingVersionId === v.id ? '시간표 접기' : '시간표 보기'}
							</button>
							<button
								type="button"
								onclick={() => onOpenAppend(v)}
								class="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
							>
								이 버전 복사 → 새 버전
							</button>
							{#if isFutureVersion(v)}
								<button
									type="button"
									onclick={() => onDeleteVersion(v)}
									class="rounded-lg px-2.5 py-1 text-xs font-bold text-rose-500 hover:bg-rose-50"
								>
									삭제
								</button>
							{:else}
								<span
									title="적용일이 시작되었거나 지난 로번은 과거 배차 이력 참조를 위해 삭제할 수 없습니다"
									class="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-400"
								>
									이력 보관
								</span>
							{/if}
						</div>
					</div>

					{#if inspectingVersionId === v.id}
						<div class="mt-4 overflow-x-auto rounded-xl border border-slate-200">
							<table class="w-full text-left text-xs">
								<thead
									class="border-b border-slate-200 bg-slate-50 text-[11px] font-black text-slate-500"
								>
									<tr>
										<th class="px-3 py-2">순번</th>
										<th class="px-3 py-2">운행 시간</th>
										<th class="px-3 py-2">기점 → 종점</th>
										<th class="px-3 py-2">차고지 (출고/입고)</th>
										<th class="px-3 py-2 text-center">당연 근무</th>
									</tr>
								</thead>
								<tbody class="divide-y divide-slate-100">
									{#each v.timetables || [] as tt}
										<tr>
											<td class="px-3 py-2 font-black">{tt.seq}로번</td>
											<td class="px-3 py-2 font-mono font-bold text-blue-700"
												>{tt.start_time} ~ {tt.end_time}</td
											>
											<td class="px-3 py-2">{tt.start_location} → {tt.end_location}</td>
											<td class="px-3 py-2 text-slate-500"
												>{tt.start_garage || '-'} / {tt.end_garage || '-'}</td
											>
											<td class="px-3 py-2 text-center">
												{#if tt.is_regular_duty}
													<span
														class="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-black text-emerald-700"
														>당연 근무</span
													>
												{:else}
													<span class="text-[10px] font-bold text-slate-400">일반</span>
												{/if}
											</td>
										</tr>
									{/each}
								</tbody>
							</table>
						</div>
					{/if}
				</div>
			{/each}
		{/if}
	</div>
</div>
