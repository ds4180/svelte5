<script lang="ts">
	import Icon from '@iconify/svelte';

	interface Props {
		videos: any[];
		videoLocationFilter: '' | 'OFFICE' | 'VEHICLE';
		videoSearch: string;
		includeDisposed: boolean;
		onSearch: () => void;
		onCreate: () => void;
		onDetail: (v: any) => void;
		onMountVideo: (v: any) => void;
		onUnmount: (v: any) => void;
		onReverseLookup: (v: any) => void;
		onEdit: (v: any) => void;
		onRemove: (v: any) => void;
	}

	let {
		videos,
		videoLocationFilter = $bindable(),
		videoSearch = $bindable(),
		includeDisposed = $bindable(),
		onSearch,
		onCreate,
		onDetail,
		onMountVideo,
		onUnmount,
		onReverseLookup,
		onEdit,
		onRemove
	}: Props = $props();

	let sortKey = $state<'display_num' | 'video_no' | 'location' | 'days_elapsed'>('days_elapsed');
	let sortDir = $state<'asc' | 'desc'>('desc');

	function toggleVideoSort(key: 'display_num' | 'video_no' | 'location' | 'days_elapsed') {
		if (sortKey === key) {
			sortDir = sortDir === 'asc' ? 'desc' : 'asc';
		} else {
			sortKey = key;
			sortDir = key === 'days_elapsed' ? 'desc' : 'asc';
		}
	}

	let sortedVideos = $derived.by(() => {
		const list = [...videos];
		const dir = sortDir === 'asc' ? 1 : -1;
		return list.sort((a, b) => {
			if (sortKey === 'days_elapsed') {
				const da =
					a.location_type === 'VEHICLE' && a.days_elapsed !== null && a.days_elapsed !== undefined
						? Number(a.days_elapsed)
						: -1;
				const db =
					b.location_type === 'VEHICLE' && b.days_elapsed !== null && b.days_elapsed !== undefined
						? Number(b.days_elapsed)
						: -1;
				if (da !== db) {
					if (da === -1) return 1;
					if (db === -1) return -1;
					return (da - db) * dir;
				}
				return Number(a.display_num || 0) - Number(b.display_num || 0);
			}
			if (sortKey === 'location') {
				const la = a.is_disposed
					? '2_DISPOSED'
					: a.location_type === 'VEHICLE'
						? `0_${a.current_vehicle_no || ''}`
						: '1_OFFICE';
				const lb = b.is_disposed
					? '2_DISPOSED'
					: b.location_type === 'VEHICLE'
						? `0_${b.current_vehicle_no || ''}`
						: '1_OFFICE';
				return la.localeCompare(lb, 'ko') * dir;
			}
			if (sortKey === 'video_no') {
				return String(a.video_no || '').localeCompare(String(b.video_no || '')) * dir;
			}
			return (Number(a.display_num || 0) - Number(b.display_num || 0)) * dir;
		});
	});
</script>

<section
	class="space-y-4 rounded-2xl border-2 border-slate-200 bg-white p-3.5 shadow-xs sm:rounded-3xl sm:p-5"
>
	<div class="flex flex-col justify-between gap-3 md:flex-row md:items-center">
		<div class="flex flex-wrap items-center gap-2">
			<select
				bind:value={videoLocationFilter}
				onchange={onSearch}
				class="select select-bordered select-sm w-full rounded-xl font-bold sm:w-auto"
			>
				<option value="">전체 위치 (차량+사무실)</option>
				<option value="VEHICLE">차량 장착 (VEHICLE)</option>
				<option value="OFFICE">사무실 보관 (OFFICE)</option>
			</select>
			<input
				type="text"
				bind:value={videoSearch}
				onkeydown={(e) => e.key === 'Enter' && onSearch()}
				placeholder="관리번호, 육안번호(0~999), 차량번호 검색..."
				class="input input-bordered input-sm w-full rounded-xl font-medium sm:w-64"
			/>
			<select
				value={`${sortKey}:${sortDir}`}
				onchange={(e) => {
					const [k, d] = e.currentTarget.value.split(':') as any;
					sortKey = k;
					sortDir = d;
				}}
				class="select select-bordered select-sm w-full rounded-xl font-bold sm:w-auto"
			>
				<option value="days_elapsed:desc">정렬: 장착 경과일 긴 순</option>
				<option value="days_elapsed:asc">정렬: 장착 경과일 짧은 순</option>
				<option value="display_num:asc">정렬: 육안번호 오름차순</option>
				<option value="display_num:desc">정렬: 육안번호 내림차순</option>
				<option value="location:asc">정렬: 현재 위치(차량번호) 순</option>
				<option value="video_no:asc">정렬: 관리번호 순</option>
			</select>
			<label class="flex cursor-pointer items-center gap-1.5 text-xs font-bold text-slate-600">
				<input
					type="checkbox"
					bind:checked={includeDisposed}
					onchange={onSearch}
					class="checkbox checkbox-xs"
				/>
				<span>폐기 포함</span>
			</label>
			<button type="button" onclick={onSearch} class="btn btn-sm btn-outline rounded-xl font-bold"
				>검색</button
			>
		</div>
		<button
			type="button"
			onclick={onCreate}
			class="btn btn-sm w-full rounded-xl border-none bg-blue-600 font-black text-white hover:bg-blue-700 sm:w-auto"
		>
			<Icon icon="solar:add-circle-bold" class="text-base" />
			비디오 등록
		</button>
	</div>

	<!-- 모바일 카드 리스트 (< md) -->
	<div class="space-y-2.5 md:hidden">
		{#if sortedVideos.length === 0}
			<div
				class="rounded-2xl border border-dashed border-slate-200 py-10 text-center text-xs font-bold text-slate-400"
			>
				등록된 비디오가 없습니다.
			</div>
		{:else}
			{#each sortedVideos as v (v.id)}
				<div
					class="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/50 p-3.5 {v.is_disposed
						? 'opacity-60'
						: ''}"
				>
					<div class="flex items-start justify-between gap-2">
						<div class="flex min-w-0 items-center gap-2.5">
							<button
								type="button"
								onclick={() => onDetail(v)}
								class="inline-flex h-9 min-w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 px-2 font-mono text-sm font-black text-amber-400"
							>
								{v.display_num}
							</button>
							<div class="min-w-0">
								<button
									type="button"
									onclick={() => onDetail(v)}
									class="block truncate font-mono text-sm font-black text-slate-900 hover:text-blue-600"
								>
									{v.video_no}
								</button>
								{#if v.is_disposed}
									<span class="badge badge-xs badge-error font-bold text-white"
										>폐기됨 ({v.disposal_date})</span
									>
								{:else if v.location_type === 'VEHICLE'}
									<div class="text-xs font-black text-blue-700">{v.current_vehicle_no}호 차량</div>
								{:else}
									<span class="badge badge-xs badge-ghost font-bold">사무실 보관</span>
								{/if}
							</div>
						</div>
						{#if !v.is_disposed && v.location_type === 'VEHICLE' && v.days_elapsed !== null && v.days_elapsed !== undefined}
							<span
								class="shrink-0 rounded-lg px-2 py-0.5 font-mono text-[11px] font-black {v.days_elapsed >=
								14
									? 'bg-rose-50 text-rose-700'
									: v.days_elapsed >= 7
										? 'bg-amber-50 text-amber-700'
										: 'bg-blue-50 text-blue-700'}"
							>
								{v.days_elapsed}일째
							</span>
						{/if}
					</div>

					{#if !v.is_disposed && v.location_type === 'VEHICLE' && v.mounted_at}
						<div class="font-mono text-[11px] text-slate-400">장착: {v.mounted_at}</div>
					{/if}

					<div class="flex flex-wrap items-center gap-1.5 border-t border-slate-200/80 pt-2">
						<button
							type="button"
							onclick={() => onDetail(v)}
							class="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700"
						>
							상세
						</button>
						{#if !v.is_disposed}
							<button
								type="button"
								onclick={() => onMountVideo(v)}
								class="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-black text-blue-700"
							>
								{v.location_type === 'VEHICLE' ? '차량이동' : '차량장착'}
							</button>
							{#if v.location_type === 'VEHICLE'}
								<button
									type="button"
									onclick={() => onUnmount(v)}
									class="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-black text-emerald-700"
								>
									사무실회수
								</button>
							{/if}
						{/if}
						<button
							type="button"
							onclick={() => onReverseLookup(v)}
							class="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700"
						>
							이력
						</button>
						<button
							type="button"
							onclick={() => onEdit(v)}
							class="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600"
						>
							수정
						</button>
						<button
							type="button"
							onclick={() => onRemove(v)}
							class="ml-auto rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-600"
						>
							삭제
						</button>
					</div>
				</div>
			{/each}
		{/if}
	</div>

	<div class="hidden overflow-x-auto md:block">
		<table class="w-full text-left text-xs">
			<thead class="border-b border-slate-200 bg-slate-50 font-black text-slate-500">
				<tr>
					<th class="px-3 py-2.5">
						<button
							type="button"
							onclick={() => toggleVideoSort('display_num')}
							class="inline-flex items-center gap-1 hover:text-slate-900"
						>
							육안번호 {#if sortKey === 'display_num'}<span>{sortDir === 'asc' ? '▲' : '▼'}</span
								>{/if}
						</button>
					</th>
					<th class="px-3 py-2.5">
						<button
							type="button"
							onclick={() => toggleVideoSort('video_no')}
							class="inline-flex items-center gap-1 hover:text-slate-900"
						>
							관리번호 {#if sortKey === 'video_no'}<span>{sortDir === 'asc' ? '▲' : '▼'}</span>{/if}
						</button>
					</th>
					<th class="px-3 py-2.5">
						<button
							type="button"
							onclick={() => toggleVideoSort('location')}
							class="inline-flex items-center gap-1 hover:text-slate-900"
						>
							현재 위치 {#if sortKey === 'location'}<span>{sortDir === 'asc' ? '▲' : '▼'}</span
								>{/if}
						</button>
					</th>
					<th class="px-3 py-2.5">
						<button
							type="button"
							onclick={() => toggleVideoSort('days_elapsed')}
							class="inline-flex items-center gap-1 hover:text-slate-900"
						>
							장착 경과일 {#if sortKey === 'days_elapsed'}<span
									>{sortDir === 'asc' ? '▲' : '▼'}</span
								>{/if}
						</button>
					</th>
					<th class="px-3 py-2.5 text-right">위치 변경 · 관리</th>
				</tr>
			</thead>
			<tbody class="divide-y divide-slate-100">
				{#if sortedVideos.length === 0}
					<tr>
						<td colspan="5" class="py-10 text-center font-bold text-slate-400"
							>등록된 비디오가 없습니다.</td
						>
					</tr>
				{:else}
					{#each sortedVideos as v (v.id)}
						<tr class="hover:bg-slate-50 {v.is_disposed ? 'opacity-55' : ''}">
							<td class="px-3 py-2.5">
								<button
									type="button"
									onclick={() => onDetail(v)}
									title="상세보기"
									class="inline-flex h-8 min-w-9 items-center justify-center rounded-xl bg-slate-900 px-2 font-mono text-sm font-black text-amber-400 transition hover:scale-105"
								>
									{v.display_num}
								</button>
							</td>
							<td class="px-3 py-2.5">
								<button
									type="button"
									onclick={() => onDetail(v)}
									class="font-mono font-black text-slate-900 hover:text-blue-600 hover:underline"
								>
									{v.video_no}
								</button>
							</td>
							<td class="px-3 py-2.5">
								{#if v.is_disposed}
									<span class="badge badge-sm badge-error font-bold text-white"
										>폐기됨 ({v.disposal_date})</span
									>
								{:else if v.location_type === 'VEHICLE'}
									<div class="font-black text-blue-700">{v.current_vehicle_no}호 차량</div>
									<div class="font-mono text-[11px] text-slate-400">
										장착: {v.mounted_at || '-'}
									</div>
								{:else}
									<span class="badge badge-sm badge-ghost font-bold">사무실 보관</span>
								{/if}
							</td>
							<td class="px-3 py-2.5">
								{#if !v.is_disposed && v.location_type === 'VEHICLE' && v.days_elapsed !== null && v.days_elapsed !== undefined}
									<span
										class="inline-flex items-center rounded-lg px-2.5 py-1 font-mono text-xs font-black {v.days_elapsed >=
										14
											? 'bg-rose-50 text-rose-700'
											: v.days_elapsed >= 7
												? 'bg-amber-50 text-amber-700'
												: 'bg-blue-50 text-blue-700'}"
									>
										{v.days_elapsed}일째 ({v.days_elapsed === 0
											? '오늘 장착'
											: `${v.days_elapsed}일 전부터`})
									</span>
								{:else}
									<span class="text-slate-400">-</span>
								{/if}
							</td>
							<td class="px-3 py-2.5 text-right">
								<div class="inline-flex flex-wrap items-center justify-end gap-2">
									<button
										type="button"
										onclick={() => onDetail(v)}
										class="text-xs font-bold text-slate-700 hover:underline"
									>
										상세
									</button>
									{#if !v.is_disposed}
										<button
											type="button"
											onclick={() => onMountVideo(v)}
											class="text-xs font-black text-blue-600 hover:underline"
										>
											{v.location_type === 'VEHICLE' ? '차량이동' : '차량장착'}
										</button>
										{#if v.location_type === 'VEHICLE'}
											<button
												type="button"
												onclick={() => onUnmount(v)}
												class="text-xs font-black text-emerald-700 hover:underline"
											>
												사무실회수
											</button>
										{/if}
									{/if}
									<button
										type="button"
										onclick={() => onReverseLookup(v)}
										class="text-xs font-bold text-indigo-600 hover:underline"
									>
										이력
									</button>
									<button
										type="button"
										onclick={() => onEdit(v)}
										class="text-xs font-bold text-slate-600 hover:underline"
									>
										수정
									</button>
									<button
										type="button"
										onclick={() => onRemove(v)}
										class="text-xs font-bold text-rose-600 hover:underline"
									>
										삭제
									</button>
								</div>
							</td>
						</tr>
					{/each}
				{/if}
			</tbody>
		</table>
	</div>
</section>
