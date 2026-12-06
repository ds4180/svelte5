<script lang="ts">
	interface Props {
		layoutRows: any[];
		serviceApps: any[];
	}

	let { layoutRows = $bindable<any[]>([]), serviceApps }: Props = $props();

	function addBundleRow(display = 'block') {
		const next = [...(layoutRows || [])];
		next.push({
			id: `r-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
			display,
			wrap: true,
			align: display === 'inline' ? 'between' : 'start',
			app_ids: []
		});
		layoutRows = next;
	}

	function removeBundleRow(rowIdx: number) {
		layoutRows = (layoutRows || []).filter((_: any, i: number) => i !== rowIdx);
	}

	function moveBundleRow(rowIdx: number, delta: number) {
		const list = [...(layoutRows || [])];
		const nextIdx = rowIdx + delta;
		if (nextIdx < 0 || nextIdx >= list.length) return;
		[list[rowIdx], list[nextIdx]] = [list[nextIdx], list[rowIdx]];
		layoutRows = list;
	}

	function toggleAppInRow(rowIdx: number, appId: number) {
		layoutRows = (layoutRows || []).map((row: any, i: number) => {
			if (i !== rowIdx) return row;
			const exists = row.app_ids.includes(appId);
			return {
				...row,
				app_ids: exists
					? row.app_ids.filter((id: number) => id !== appId)
					: [...row.app_ids, appId]
			};
		});
	}

	/**
	 * 특정 행의 속성(display, align, wrap)을 불변 재할당으로 안전하게 변경합니다.
	 */
	function updateRowField(rowIdx: number, field: string, value: any) {
		layoutRows = (layoutRows || []).map((row: any, i: number) =>
			i === rowIdx ? { ...row, [field]: value } : row
		);
	}

	function moveAppInRow(rowIdx: number, itemIdx: number, delta: number) {
		layoutRows = (layoutRows || []).map((row: any, i: number) => {
			if (i !== rowIdx) return row;
			const ids = [...row.app_ids];
			const nextIdx = itemIdx + delta;
			if (nextIdx < 0 || nextIdx >= ids.length) return row;
			[ids[itemIdx], ids[nextIdx]] = [ids[nextIdx], ids[itemIdx]];
			return { ...row, app_ids: ids };
		});
	}
</script>

<!-- 행(div 컨테이너) 단위 레이아웃 조립기 -->
<div class="space-y-3">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div>
			<span class="block text-xs font-black text-slate-800"
				>행(&lt;div&gt;) 단위 모듈 배치 조립기</span
			>
			<p class="text-[11px] font-medium text-slate-400">
				행마다 <b>단독 블록 / 인라인(가로) / 2분할(Grid)</b> 및
				<b>단일 카드 div 묶기</b>를 자유롭게 조합하세요.
			</p>
		</div>
		<div class="flex flex-wrap gap-1.5">
			<button
				type="button"
				onclick={() => addBundleRow('inline')}
				class="rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-black text-emerald-700 transition hover:bg-emerald-100"
			>
				+ 인라인 행
			</button>
			<button
				type="button"
				onclick={() => addBundleRow('grid-2')}
				class="rounded-xl border border-purple-200 bg-purple-50 px-2.5 py-1.5 text-[11px] font-black text-purple-700 transition hover:bg-purple-100"
			>
				+ 2분할 행
			</button>
			<button
				type="button"
				onclick={() => addBundleRow('block')}
				class="rounded-xl border border-slate-300 bg-slate-100 px-2.5 py-1.5 text-[11px] font-black text-slate-700 transition hover:bg-slate-200"
			>
				+ 블록 행
			</button>
		</div>
	</div>

	<!-- 각 행 편집 카드 -->
	<div class="max-h-[340px] space-y-3 overflow-y-auto pr-1">
		{#each layoutRows || [] as row, rIdx (row.id)}
			<div class="space-y-3 rounded-2xl border-2 border-slate-200 bg-slate-50/70 p-3.5">
				<!-- 행 컨트롤 헤더 -->
				<div
					class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5"
				>
					<div class="flex flex-wrap items-center gap-2">
						<span class="rounded-lg bg-slate-900 px-2 py-0.5 text-[10px] font-black text-white">
							{rIdx + 1}행 (div)
						</span>
						<!-- 배치 방식 선택 -->
						<select
							value={row.display}
							onchange={(e) => updateRowField(rIdx, 'display', e.currentTarget.value)}
							aria-label="행 배치 방식"
							class="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-black text-slate-800 focus:border-rose-500 focus:outline-none"
						>
							<option value="block">단독 블록 (1열)</option>
							<option value="inline">인라인 (가로 나란히)</option>
							<option value="grid-2">2분할 (좌우 Grid)</option>
						</select>

						{#if row.display === 'inline'}
							<select
								value={row.align}
								onchange={(e) => updateRowField(rIdx, 'align', e.currentTarget.value)}
								aria-label="인라인 정렬"
								class="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-bold text-slate-700 focus:border-rose-500 focus:outline-none"
							>
								<option value="between">양끝 정렬</option>
								<option value="start">좌측 정렬</option>
								<option value="end">우측 정렬</option>
							</select>
						{/if}

						<!-- 카드 div 묶음 토글 -->
						<label
							class="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-700"
						>
							<input
								type="checkbox"
								checked={row.wrap}
								onchange={(e) => updateRowField(rIdx, 'wrap', e.currentTarget.checked)}
								class="h-3.5 w-3.5 rounded border-slate-300 text-rose-600"
							/>
							<span>단일 카드 div 묶기</span>
						</label>
					</div>

					<div class="flex items-center gap-1">
						<button
							type="button"
							onclick={() => moveBundleRow(rIdx, -1)}
							disabled={rIdx === 0}
							class="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-black text-slate-600 hover:bg-slate-100 disabled:opacity-30"
							title="행 위로"
						>
							▲
						</button>
						<button
							type="button"
							onclick={() => moveBundleRow(rIdx, 1)}
							disabled={rIdx === (layoutRows?.length || 0) - 1}
							class="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-black text-slate-600 hover:bg-slate-100 disabled:opacity-30"
							title="행 아래로"
						>
							▼
						</button>
						<button
							type="button"
							onclick={() => removeBundleRow(rIdx)}
							class="rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[10px] font-black text-rose-600 hover:bg-rose-100"
							title="행 삭제"
						>
							삭제
						</button>
					</div>
				</div>

				<!-- 현재 행에 배치된 모듈 순서 칩 -->
				{#if row.app_ids.length > 0}
					<div class="flex flex-wrap items-center gap-1.5">
						{#each row.app_ids as appId, mIdx (appId)}
							{@const appObj = serviceApps.find((a) => a.id === appId)}
							<div
								class="inline-flex items-center gap-1 rounded-xl border border-rose-300 bg-rose-50 px-2.5 py-1 text-[11px] font-black text-rose-800"
							>
								<span>{mIdx + 1}. {appObj?.name || `#${appId}`}</span>
								<button
									type="button"
									onclick={() => moveAppInRow(rIdx, mIdx, -1)}
									disabled={mIdx === 0}
									class="rounded px-1 text-[9px] text-rose-600 hover:bg-rose-200 disabled:opacity-30"
									title="왼쪽으로"
								>
									◀
								</button>
								<button
									type="button"
									onclick={() => moveAppInRow(rIdx, mIdx, 1)}
									disabled={mIdx === row.app_ids.length - 1}
									class="rounded px-1 text-[9px] text-rose-600 hover:bg-rose-200 disabled:opacity-30"
									title="오른쪽으로"
								>
									▶
								</button>
								<button
									type="button"
									onclick={() => toggleAppInRow(rIdx, appId)}
									class="ml-0.5 rounded px-1 text-[10px] text-rose-500 hover:bg-rose-200"
									title="제거"
								>
									✕
								</button>
							</div>
						{/each}
					</div>
				{:else}
					<p class="text-[11px] font-bold text-slate-400">
						아래 모듈 버튼을 클릭해 이 행에 추가하세요.
					</p>
				{/if}

				<!-- 이 행에 넣을 수 있는 모듈 선택 팔레트 -->
				<div class="flex flex-wrap gap-1.5 pt-1">
					{#each serviceApps as app (app.id)}
						{@const activeInRow = row.app_ids.includes(app.id)}
						<button
							type="button"
							onclick={() => toggleAppInRow(rIdx, app.id)}
							class="rounded-lg border px-2.5 py-1 text-[10px] font-bold transition {activeInRow
								? 'border-rose-500 bg-rose-600 text-white'
								: 'border-slate-200 bg-white text-slate-600 hover:border-slate-400'}"
						>
							{activeInRow ? '✓ ' : '+ '}{app.name}
						</button>
					{/each}
				</div>
			</div>
		{:else}
			<div
				class="rounded-2xl border-2 border-dashed border-slate-200 p-8 text-center text-xs font-bold text-slate-400"
			>
				상단 버튼으로 행(div)을 추가해 모듈을 배치하세요.
			</div>
		{/each}
	</div>

	<!-- 실시간 레이아웃 와이어프레임 미리보기 -->
	<div class="space-y-2 rounded-2xl border border-slate-200 bg-slate-900 p-4 text-white">
		<div class="flex items-center justify-between text-[10px] font-black text-slate-400">
			<span>실시간 배치 미리보기 (게시글 하단 렌더링 구조)</span>
			<span>총 {(layoutRows || []).filter((r: any) => r.app_ids.length > 0).length}개 행</span>
		</div>
		<div class="space-y-2">
			{#each (layoutRows || []).filter((r: any) => r.app_ids.length > 0) as pRow, pIdx (pRow.id)}
				<div
					class="rounded-xl p-2 {pRow.wrap
						? 'border border-slate-600 bg-slate-800/90'
						: 'border border-dashed border-slate-700 bg-transparent'}"
				>
					<div
						class={pRow.display === 'inline'
							? `flex flex-wrap items-center gap-2 ${pRow.align === 'between' ? 'justify-between' : pRow.align === 'end' ? 'justify-end' : 'justify-start'}`
							: pRow.display === 'grid-2'
								? 'grid grid-cols-2 gap-2'
								: 'space-y-1.5'}
					>
						{#each pRow.app_ids as appId}
							<div
								class="truncate rounded-lg border border-blue-400/40 bg-blue-500/20 px-2.5 py-1.5 text-[10px] font-black text-blue-200"
							>
								{serviceApps.find((a) => a.id === appId)?.name || `#${appId}`}
							</div>
						{/each}
					</div>
				</div>
			{:else}
				<div class="py-3 text-center text-[11px] font-bold text-slate-500">
					모듈을 선택하면 실제 화면 배치가 여기에 미리 표시됩니다.
				</div>
			{/each}
		</div>
	</div>
</div>
