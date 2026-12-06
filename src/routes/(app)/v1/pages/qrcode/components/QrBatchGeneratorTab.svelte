<script lang="ts">
	import { browser } from '$app/environment';
	import QrCodeCard from '$lib/components/qr/QrCodeCard.svelte';
	import type { QrErrorCorrectionLevel } from '$lib/utils/qr';

	interface Props {
		template?: string;
		rawLines?: string;
		titlePrefix?: string;
	}

	let {
		template = $bindable('{origin}/v1/custom/blackbox?vehicle={value}'),
		rawLines = $bindable('70바1001\n70바1002\n70바1003\n70바1004\n70바1005\n70바1006'),
		titlePrefix = $bindable('차량 블랙박스 QR')
	}: Props = $props();

	let gridCols = $state<2 | 3 | 4>(3);
	let qrSize = $state(170);
	let ecc = $state<QrErrorCorrectionLevel>('Q');

	const origin = $derived(browser ? window.location.origin : 'https://jeju.live');

	interface BatchItem {
		key: string;
		label: string;
		value: string;
		encoded: string;
	}

	const items = $derived.by<BatchItem[]>(() => {
		const lines = rawLines
			.split(/\r?\n/)
			.map((l) => l.trim())
			.filter(Boolean)
			.slice(0, 60);

		return lines.map((line, idx) => {
			const commaIdx = line.indexOf(',');
			const label = commaIdx >= 0 ? line.slice(0, commaIdx).trim() : line;
			const val = commaIdx >= 0 ? line.slice(commaIdx + 1).trim() : line;
			const encoded = template.trim()
				? template
						.replaceAll('{origin}', origin)
						.replaceAll('{value}', encodeURIComponent(val))
						.replaceAll('{raw}', val)
						.replaceAll('{label}', encodeURIComponent(label))
				: val;
			return {
				key: `${idx}-${label}-${val}`,
				label,
				value: val,
				encoded
			};
		});
	});

	const gridClass = $derived(
		gridCols === 2
			? 'grid-cols-1 sm:grid-cols-2 print:grid-cols-2'
			: gridCols === 4
				? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 print:grid-cols-4'
				: 'grid-cols-2 lg:grid-cols-3 print:grid-cols-3'
	);
</script>

<div class="space-y-6">
	<!-- 설정 패널 (인쇄 시 숨김) -->
	<div class="rounded-2xl border-2 border-slate-200 bg-white p-5 shadow-xs space-y-4 print:hidden">
		<div class="flex flex-wrap items-center justify-between gap-2">
			<div>
				<h2 class="text-sm font-black text-slate-900">대량 QR 스티커 · 라벨 시트 일괄 생성 (최대 60건)</h2>
				<p class="text-xs font-medium text-slate-500">
					한 줄에 하나씩 입력하거나 <code class="rounded bg-slate-100 px-1 font-mono">라벨,값</code> CSV 형식으로 입력한 뒤 상단 인쇄 버튼으로 A4 스티커 용지에 출력하세요.
				</p>
			</div>
			<span class="rounded-full bg-blue-100 px-3 py-1 text-xs font-black text-blue-700">
				생성 대상 {items.length}개
			</span>
		</div>

		<div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
			<div>
				<label class="mb-1 block text-xs font-black text-slate-700">대상 목록 (한 줄에 1건, 또는 라벨,값)</label>
				<textarea
					rows="6"
					bind:value={rawLines}
					class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 font-mono text-xs font-bold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
				></textarea>
			</div>

			<div class="space-y-3">
				<div>
					<label class="mb-1 block text-xs font-black text-slate-700">URL / 데이터 템플릿 (비우면 입력값 그대로 인코딩)</label>
					<input
						type="text"
						bind:value={template}
						placeholder={'{origin}/v1/custom/blackbox?vehicle={value}'}
						class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 font-mono text-xs font-bold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
					/>
					<div class="mt-1.5 flex flex-wrap gap-1.5">
						{#each [
							{ name: '블랙박스 요청', tpl: '{origin}/v1/custom/blackbox?vehicle={value}', prefix: '블랙박스 요청' },
							{ name: '차량 설문', tpl: '{origin}/v1/custom/survey?vehicle={value}', prefix: '차량 점검 설문' },
							{ name: '단순 텍스트', tpl: '', prefix: '자산 라벨' }
						] as p (p.name)}
							<button
								type="button"
								onclick={() => {
									template = p.tpl;
									titlePrefix = p.prefix;
								}}
								class="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
							>
								{p.name}
							</button>
						{/each}
					</div>
				</div>

				<div class="grid grid-cols-3 gap-2">
					<div>
						<label class="mb-1 block text-xs font-black text-slate-700">라벨 접두사</label>
						<input type="text" bind:value={titlePrefix} class="w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-2 text-xs font-bold" />
					</div>
					<div>
						<label class="mb-1 block text-xs font-black text-slate-700">인쇄 열 수</label>
						<select bind:value={gridCols} class="w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-2 text-xs font-bold">
							<option value={2}>2열 (대형)</option>
							<option value={3}>3열 (표준)</option>
							<option value={4}>4열 (소형 스티커)</option>
						</select>
					</div>
					<div>
						<label class="mb-1 block text-xs font-black text-slate-700">복원 등급</label>
						<select bind:value={ecc} class="w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-2 text-xs font-bold">
							<option value="M">M (15%)</option>
							<option value="Q">Q (25%)</option>
							<option value="H">H (30%)</option>
						</select>
					</div>
				</div>
			</div>
		</div>
	</div>

	<!-- 인쇄 가능 QR 라벨 시트 -->
	<div data-print-section="대량 QR 라벨 시트" class="grid gap-4 {gridClass}">
		{#each items as item (item.key)}
			<QrCodeCard
				value={item.encoded}
				title={titlePrefix ? `${titlePrefix} · ${item.label}` : item.label}
				subtitle={item.value}
				size={qrSize}
				errorCorrectionLevel={ecc}
				downloadName={`qr_${item.label.replace(/\s+/g, '_')}`}
				compact={true}
			/>
		{/each}
	</div>
</div>
