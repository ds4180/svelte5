<script lang="ts">
	/**
	 * ============================================================================
	 * [Tiptap 블록 삽입 모달 4종 (차트 · 액션카드 · 임베드 · QR 코드)]
	 * ============================================================================
	 */
	import Icon from '@iconify/svelte';
	import { portal } from '$lib/actions/portal';

	export type BlockModalType = 'chart' | 'action' | 'embed' | 'qr' | null;

	interface ChartDataset {
		label: string;
		values: string;
		color: string;
	}

	interface Props {
		activeBlockModal: BlockModalType;
		editingChartPos: number | null;
		chartForm: {
			chartType: string;
			title: string;
			labels: string;
			datasets: ChartDataset[];
			unit: string;
			showValues: boolean;
			horizontal: boolean;
			stacked: boolean;
			showLegend: boolean;
		};
		actionForm: {
			label: string;
			url: string;
			description: string;
			style: string;
		};
		embedForm: {
			src: string;
			title: string;
		};
		qrForm: {
			value: string;
			title: string;
			subtitle: string;
			centerText: string;
			size: string;
		};
		onSubmitChart: () => void;
		onSubmitAction: () => void;
		onSubmitEmbed: () => void;
		onSubmitQr: () => void;
		onClose: () => void;
	}

	let {
		activeBlockModal = $bindable<BlockModalType>(null),
		editingChartPos = $bindable<number | null>(null),
		chartForm = $bindable(),
		actionForm = $bindable(),
		embedForm = $bindable(),
		qrForm = $bindable(),
		onSubmitChart,
		onSubmitAction,
		onSubmitEmbed,
		onSubmitQr,
		onClose
	}: Props = $props();
</script>

{#if activeBlockModal}
	<div
		use:portal
		class="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
		role="dialog"
		aria-modal="true"
	>
		<div class="w-full max-w-md rounded-3xl border-2 border-slate-200 bg-white p-6 shadow-2xl">
			<div class="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
				<h3 class="text-base font-black text-slate-900">
					{#if activeBlockModal === 'chart'}차트 삽입
					{:else if activeBlockModal === 'action'}바로가기 버튼 카드 삽입
					{:else if activeBlockModal === 'qr'}QR 코드 카드 삽입
					{:else}영상 · 지도 임베드{/if}
				</h3>
				<button
					type="button"
					onclick={onClose}
					class="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
					aria-label="닫기"
				>
					<Icon icon="ph:x-bold" class="h-4 w-4" />
				</button>
			</div>

			{#if activeBlockModal === 'chart'}
				<div class="space-y-3">
					<div class="grid grid-cols-3 gap-2">
						<div>
							<label for="tiptap-chart-type" class="mb-1 block text-xs font-bold text-slate-700">차트 종류</label>
							<select id="tiptap-chart-type" bind:value={chartForm.chartType} class="w-full rounded-xl border-2 border-slate-200 px-2.5 py-2 text-xs font-bold">
								<option value="bar">막대 (Bar)</option>
								<option value="line">선형 (Line)</option>
								<option value="pie">원형 (Pie)</option>
								<option value="doughnut">도넛 (Doughnut)</option>
							</select>
						</div>
						<div>
							<label for="tiptap-chart-title" class="mb-1 block text-xs font-bold text-slate-700">제목</label>
							<input id="tiptap-chart-title" type="text" bind:value={chartForm.title} class="w-full rounded-xl border-2 border-slate-200 px-2.5 py-2 text-xs font-bold" />
						</div>
						<div>
							<label for="tiptap-chart-unit" class="mb-1 block text-xs font-bold text-slate-700">값 단위</label>
							<input id="tiptap-chart-unit" type="text" bind:value={chartForm.unit} placeholder="예: 건, 명, %" class="w-full rounded-xl border-2 border-slate-200 px-2.5 py-2 text-xs font-bold" />
						</div>
					</div>
					<div>
						<label for="tiptap-chart-labels" class="mb-1 block text-xs font-bold text-slate-700">항목 라벨 (쉼표 구분)</label>
						<input id="tiptap-chart-labels" type="text" bind:value={chartForm.labels} class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-bold" placeholder="1월, 2월, 3월, 4월" />
					</div>

					<div class="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-3">
						<div class="flex items-center justify-between">
							<span class="text-xs font-black text-slate-700">데이터 시리즈 ({chartForm.datasets.length})</span>
							<button
								type="button"
								onclick={() => {
									const palette = ['#2563eb', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];
									const idx = chartForm.datasets.length;
									chartForm.datasets = [
										...chartForm.datasets,
										{ label: `시리즈 ${idx + 1}`, values: '10, 20, 15, 30', color: palette[idx % palette.length] }
									];
								}}
								class="rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-blue-600"
							>
								+ 시리즈 추가
							</button>
						</div>
						{#each chartForm.datasets as ds, i (i)}
							<div class="flex items-center gap-1.5">
								<input type="color" bind:value={ds.color} class="h-8 w-8 shrink-0 cursor-pointer rounded border border-slate-200 bg-white p-0.5" title="시리즈 색상" />
								<input type="text" bind:value={ds.label} placeholder="시리즈명" class="w-24 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold" />
								<input type="text" bind:value={ds.values} placeholder="10, 20, 30" class="flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-mono font-bold" />
								{#if chartForm.datasets.length > 1}
									<button
										type="button"
										onclick={() => (chartForm.datasets = chartForm.datasets.filter((_, idx) => idx !== i))}
										class="px-1.5 text-xs font-bold text-rose-500 hover:text-rose-700"
										title="시리즈 삭제"
									>
										✕
									</button>
								{/if}
							</div>
						{/each}
					</div>

					<div class="flex flex-wrap items-center gap-4 text-xs font-bold text-slate-600">
						<label class="flex items-center gap-1.5 cursor-pointer">
							<input type="checkbox" bind:checked={chartForm.showValues} class="checkbox checkbox-xs checkbox-primary" />
							<span>값 표시</span>
						</label>
						<label class="flex items-center gap-1.5 cursor-pointer">
							<input type="checkbox" bind:checked={chartForm.showLegend} class="checkbox checkbox-xs checkbox-primary" />
							<span>범례 표시</span>
						</label>
						{#if chartForm.chartType === 'bar' || chartForm.chartType === 'line'}
							<label class="flex items-center gap-1.5 cursor-pointer">
								<input type="checkbox" bind:checked={chartForm.stacked} class="checkbox checkbox-xs checkbox-primary" />
								<span>누적(Stacked)</span>
							</label>
						{/if}
						{#if chartForm.chartType === 'bar'}
							<label class="flex items-center gap-1.5 cursor-pointer">
								<input type="checkbox" bind:checked={chartForm.horizontal} class="checkbox checkbox-xs checkbox-primary" />
								<span>가로 막대</span>
							</label>
						{/if}
					</div>

					<div class="flex justify-end gap-2 pt-2">
						<button type="button" onclick={onClose} class="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600">취소</button>
						<button type="button" onclick={onSubmitChart} class="rounded-xl bg-blue-600 px-5 py-2 text-xs font-black text-white hover:bg-blue-700">
							{editingChartPos !== null ? '차트 수정 반영' : '차트 넣기'}
						</button>
					</div>
				</div>
			{:else if activeBlockModal === 'action'}
				<div class="space-y-3">
					<div>
						<label for="tiptap-action-label" class="mb-1 block text-xs font-bold text-slate-700">버튼 문구</label>
						<input id="tiptap-action-label" type="text" bind:value={actionForm.label} class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-bold" />
					</div>
					<div>
						<label for="tiptap-action-url" class="mb-1 block text-xs font-bold text-slate-700">이동 URL</label>
						<input id="tiptap-action-url" type="text" bind:value={actionForm.url} class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-mono font-bold" placeholder="/v1/custom/dayoff 또는 https://..." />
					</div>
					<div>
						<label for="tiptap-action-desc" class="mb-1 block text-xs font-bold text-slate-700">보조 설명 (선택)</label>
						<input id="tiptap-action-desc" type="text" bind:value={actionForm.description} class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-bold" />
					</div>
					<div>
						<label for="tiptap-action-style" class="mb-1 block text-xs font-bold text-slate-700">스타일</label>
						<select id="tiptap-action-style" bind:value={actionForm.style} class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-bold">
							<option value="primary">파란 강조 (Primary)</option>
							<option value="dark">다크 (Dark)</option>
							<option value="outline">테두리 (Outline)</option>
						</select>
					</div>
					<div class="flex justify-end gap-2 pt-2">
						<button type="button" onclick={onClose} class="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600">취소</button>
						<button type="button" onclick={onSubmitAction} class="rounded-xl bg-blue-600 px-5 py-2 text-xs font-black text-white hover:bg-blue-700">버튼 넣기</button>
					</div>
				</div>
			{:else if activeBlockModal === 'embed'}
				<div class="space-y-3">
					<div>
						<label for="tiptap-embed-src" class="mb-1 block text-xs font-bold text-slate-700">유튜브 또는 임베드 URL</label>
						<input id="tiptap-embed-src" type="text" bind:value={embedForm.src} class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-mono font-bold" placeholder="https://www.youtube.com/watch?v=..." />
					</div>
					<div>
						<label for="tiptap-embed-title" class="mb-1 block text-xs font-bold text-slate-700">제목 (접근성 라벨)</label>
						<input id="tiptap-embed-title" type="text" bind:value={embedForm.title} class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-bold" />
					</div>
					<div class="flex justify-end gap-2 pt-2">
						<button type="button" onclick={onClose} class="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600">취소</button>
						<button type="button" onclick={onSubmitEmbed} class="rounded-xl bg-blue-600 px-5 py-2 text-xs font-black text-white hover:bg-blue-700">임베드 넣기</button>
					</div>
				</div>
			{:else if activeBlockModal === 'qr'}
				<div class="space-y-3">
					<div class="flex flex-wrap gap-1.5">
						{#each [
							{ label: '배차표', path: '/v1/custom/dispatch', title: '배차표 확인 QR' },
							{ label: '블랙박스', path: '/v1/custom/blackbox', title: '블랙박스 요청 QR' },
							{ label: '휴무신청', path: '/v1/custom/dayoff', title: '휴무 신청 QR' },
							{ label: '설문조사', path: '/v1/custom/survey', title: '현장 설문 QR' }
						] as preset (preset.path)}
							<button
								type="button"
								onclick={() => {
									qrForm.value = preset.path;
									qrForm.title = preset.title;
								}}
								class="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-black text-emerald-800 hover:bg-emerald-100"
							>
								{preset.label}
							</button>
						{/each}
					</div>
					<div>
						<label for="tiptap-qr-value" class="mb-1 block text-xs font-bold text-slate-700">QR URL 또는 사내 경로</label>
						<input id="tiptap-qr-value" type="text" bind:value={qrForm.value} class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 font-mono text-xs font-bold" placeholder="/v1/custom/dispatch 또는 https://..." />
					</div>
					<div>
						<label for="tiptap-qr-title" class="mb-1 block text-xs font-bold text-slate-700">카드 제목</label>
						<input id="tiptap-qr-title" type="text" bind:value={qrForm.title} class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-bold" />
					</div>
					<div class="grid grid-cols-2 gap-2">
						<div>
							<label for="tiptap-qr-sub" class="mb-1 block text-xs font-bold text-slate-700">부제목</label>
							<input id="tiptap-qr-sub" type="text" bind:value={qrForm.subtitle} class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-bold" />
						</div>
						<div>
							<label for="tiptap-qr-badge" class="mb-1 block text-xs font-bold text-slate-700">중앙 배지 문구</label>
							<input id="tiptap-qr-badge" type="text" bind:value={qrForm.centerText} maxlength={8} class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-bold" placeholder="JEJU" />
						</div>
					</div>
					<div class="flex justify-end gap-2 pt-2">
						<button type="button" onclick={onClose} class="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600">취소</button>
						<button type="button" onclick={onSubmitQr} class="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-black text-white hover:bg-emerald-700">QR 코드 넣기</button>
					</div>
				</div>
			{/if}
		</div>
	</div>
{/if}
