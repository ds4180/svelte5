<script lang="ts">
	/**
	 * ============================================================================
	 * [비주얼 Chart.js Pro 빌더 폼 (src/lib/components/tiptap/ChartBuilderForm.svelte)]
	 * ============================================================================
	 * - 기본 막대·가로 막대·꺾은선(곡선/직선/계단/점선)·누적·원형·도넛(중앙 KPI)·
	 *   이중 Y축 복합·목표 기준선·목표 구간 음영·다차원 레이더·극좌표까지
	 *   JSON 지식 없이 폼으로 입력하며, 파워 유저용 [JSON 직접 편집]과 양방향 동기화됩니다.
	 */
	import Icon from '@iconify/svelte';
	import {
		ADVANCED_CHART_PRESETS,
		type AdvancedChartConfig,
		type AdvancedChartType,
		type AdvancedDatasetConfig,
		type LegendPosition
	} from '$lib/config/chartPresets';

	interface VisualDatasetRow {
		id: string;
		label: string;
		valuesText: string;
		type: 'bar' | 'line';
		yAxisID: 'y' | 'y1';
		color: string;
		unit: string;
		gradientFill: boolean;
		stepped: boolean;
		dashed: boolean;
		fill: boolean;
	}

	let {
		value = $bindable(''),
		preset = 'dual-axis-ops',
		onSelectPreset
	}: {
		value?: string;
		preset?: string;
		onSelectPreset?: (presetKey: string) => void;
	} = $props();

	const PALETTE = ['#3b82f6', '#10b981', '#6366f1', '#f59e0b', '#ec4899', '#14b8a6'];
	const PRESET_BUTTONS = [
		{ key: 'basic-bar', label: '기본 막대', icon: 'ph:chart-bar-bold' },
		{ key: 'horizontal-bar', label: '가로 순위', icon: 'ph:chart-bar-horizontal-bold' },
		{ key: 'basic-doughnut', label: '도넛 비율', icon: 'ph:chart-donut-bold' },
		{ key: 'stacked-area', label: '누적 비교', icon: 'ph:stack-bold' },
		{ key: 'dual-axis-ops', label: '이중 Y축 복합', icon: 'ph:chart-line-up-bold' },
		{ key: 'radar-quality', label: '레이더 비교', icon: 'ph:polygon-bold' }
	];

	let editMode = $state<'visual' | 'json'>('visual');
	let showAdvancedAxes = $state(false);
	let parseError = $state('');

	// 기본 비주얼 폼 상태
	let chartType = $state<AdvancedChartType>('bar');
	let horizontal = $state(false);
	let labelsText = $state('1월, 2월, 3월, 4월, 5월, 6월');
	let datasets = $state<VisualDatasetRow[]>([
		{
			id: 'ds-0',
			label: '실적',
			valuesText: '120, 145, 132, 168, 184, 210',
			type: 'bar',
			yAxisID: 'y',
			color: '#3b82f6',
			unit: '건',
			gradientFill: false,
			stepped: false,
			dashed: false,
			fill: false
		}
	]);
	let showDataLabels = $state(true);
	let showLegend = $state(true);
	let legendPosition = $state<LegendPosition>('top');
	let stacked = $state(false);

	// 도넛 중앙 KPI 텍스트
	let cutout = $state('64%');
	let centerText = $state('');
	let centerSubtext = $state('');

	// 축 · 기준선 · 목표 구간 고급 옵션
	let yLabel = $state('');
	let yUnit = $state('');
	let yMin = $state('');
	let yMax = $state('');
	let y1Label = $state('');
	let y1Unit = $state('');
	let y1Min = $state('');
	let y1Max = $state('');

	let useRefLine = $state(false);
	let refValue = $state('');
	let refLabel = $state('');
	let refAxis = $state<'y' | 'y1'>('y');
	let refColor = $state('#ef4444');

	let useTargetBand = $state(false);
	let bandMin = $state('');
	let bandMax = $state('');
	let bandLabel = $state('');
	let bandAxis = $state<'y' | 'y1'>('y');
	let bandColor = $state('#10b981');

	const isPieLike = $derived(chartType === 'pie' || chartType === 'doughnut' || chartType === 'polarArea');
	const isRadial = $derived(isPieLike || chartType === 'radar');
	const hasY1Series = $derived(!isRadial && !horizontal && datasets.some((d) => d.yAxisID === 'y1'));

	let lastEmittedJson = '';

	function parseOptionalNumber(raw: string): number | undefined {
		const trimmed = String(raw ?? '').trim();
		if (trimmed === '') return undefined;
		const num = Number(trimmed);
		return Number.isFinite(num) ? num : undefined;
	}

	function parseNumbersCsv(raw: string): number[] {
		return String(raw || '')
			.split(',')
			.map((s) => Number(s.trim()))
			.filter((n) => Number.isFinite(n));
	}

	function hydrateFromConfig(cfg: AdvancedChartConfig) {
		chartType = cfg.chartType || 'bar';
		horizontal = Boolean(cfg.horizontal);
		labelsText = Array.isArray(cfg.labels) ? cfg.labels.join(', ') : '';
		showDataLabels = Boolean(cfg.showDataLabels);
		showLegend = cfg.showLegend !== false;
		legendPosition = cfg.legendPosition || 'top';
		stacked = Boolean(cfg.stacked);

		cutout = cfg.cutout || '64%';
		centerText = cfg.centerText || '';
		centerSubtext = cfg.centerSubtext || '';

		yLabel = cfg.yLabel || '';
		yUnit = cfg.yUnit || '';
		yMin = cfg.yMin !== undefined && cfg.yMin !== null ? String(cfg.yMin) : '';
		yMax = cfg.yMax !== undefined && cfg.yMax !== null ? String(cfg.yMax) : '';
		y1Label = cfg.y1Label || '';
		y1Unit = cfg.y1Unit || '';
		y1Min = cfg.y1Min !== undefined && cfg.y1Min !== null ? String(cfg.y1Min) : '';
		y1Max = cfg.y1Max !== undefined && cfg.y1Max !== null ? String(cfg.y1Max) : '';

		if (cfg.referenceLine && typeof cfg.referenceLine.value === 'number') {
			useRefLine = true;
			refValue = String(cfg.referenceLine.value);
			refLabel = cfg.referenceLine.label || '';
			refAxis = cfg.referenceLine.axis === 'y1' ? 'y1' : 'y';
			refColor = cfg.referenceLine.color || '#ef4444';
		} else {
			useRefLine = false;
			refValue = '';
			refLabel = '';
			refAxis = 'y';
			refColor = '#ef4444';
		}

		if (cfg.targetBand && typeof cfg.targetBand.min === 'number' && typeof cfg.targetBand.max === 'number') {
			useTargetBand = true;
			bandMin = String(cfg.targetBand.min);
			bandMax = String(cfg.targetBand.max);
			bandLabel = cfg.targetBand.label || '';
			bandAxis = cfg.targetBand.axis === 'y1' ? 'y1' : 'y';
			bandColor = cfg.targetBand.color || '#10b981';
		} else {
			useTargetBand = false;
			bandMin = '';
			bandMax = '';
			bandLabel = '';
			bandAxis = 'y';
			bandColor = '#10b981';
		}

		const srcDatasets = Array.isArray(cfg.datasets) ? cfg.datasets : [];
		datasets =
			srcDatasets.length > 0
				? srcDatasets.map((ds, idx) => ({
						id: `ds-${idx}-${Date.now()}`,
						label: ds.label || `시리즈 ${idx + 1}`,
						valuesText: Array.isArray(ds.data) ? ds.data.join(', ') : '',
						type: ds.type === 'line' ? 'line' : 'bar',
						yAxisID: ds.yAxisID === 'y1' ? 'y1' : 'y',
						color: ds.color || PALETTE[idx % PALETTE.length],
						unit: ds.unit || '',
						gradientFill: Boolean(ds.gradientFill),
						stepped: Boolean(ds.stepped),
						dashed: Array.isArray(ds.borderDash) && ds.borderDash.length > 0,
						fill: Boolean(ds.fill)
					}))
				: [
						{
							id: `ds-0-${Date.now()}`,
							label: '시리즈 1',
							valuesText: '10, 20, 30, 40',
							type: 'bar',
							yAxisID: 'y',
							color: PALETTE[0],
							unit: '',
							gradientFill: false,
							stepped: false,
							dashed: false,
							fill: false
						}
					];
	}

	function buildConfigFromVisual(): AdvancedChartConfig {
		const labels = labelsText
			.split(',')
			.map((s) => s.trim())
			.filter(Boolean);

		const pieLike = chartType === 'pie' || chartType === 'doughnut' || chartType === 'polarArea';
		const radial = pieLike || chartType === 'radar';
		const horiz = chartType === 'bar' && horizontal;

		const builtDatasets: AdvancedDatasetConfig[] = datasets.map((ds, idx) => {
			const data = parseNumbersCsv(ds.valuesText);
			const base: AdvancedDatasetConfig = {
				label: ds.label.trim() || `시리즈 ${idx + 1}`,
				color: ds.color || PALETTE[idx % PALETTE.length],
				data
			};
			if (ds.unit.trim()) base.unit = ds.unit.trim();
			if (!radial) {
				base.type = horiz ? 'bar' : ds.type;
				if (!horiz && ds.yAxisID === 'y1') base.yAxisID = 'y1';
				if (base.type === 'bar') {
					base.borderRadius = 8;
					base.order = 2;
				} else {
					base.tension = ds.stepped ? 0 : 0.35;
					base.order = 1;
					if (ds.stepped) base.stepped = true;
					if (ds.dashed) base.borderDash = [6, 4];
					if (ds.gradientFill) base.gradientFill = true;
				}
			} else if (chartType === 'radar') {
				base.fill = true;
				if (ds.dashed) base.borderDash = [5, 4];
			}
			return base;
		});

		const cfg: AdvancedChartConfig = {
			chartType,
			labels,
			datasets: builtDatasets,
			showDataLabels: chartType !== 'radar' && chartType !== 'polarArea' && showDataLabels,
			showLegend,
			legendPosition
		};

		if (horiz) cfg.horizontal = true;
		if (!radial && stacked) cfg.stacked = true;

		if (chartType === 'doughnut') {
			if (cutout.trim()) cfg.cutout = cutout.trim();
			if (centerText.trim()) cfg.centerText = centerText.trim();
			if (centerSubtext.trim()) cfg.centerSubtext = centerSubtext.trim();
		}

		if (yLabel.trim()) cfg.yLabel = yLabel.trim();
		if (yUnit.trim()) cfg.yUnit = yUnit.trim();
		const parsedYMin = parseOptionalNumber(yMin);
		const parsedYMax = parseOptionalNumber(yMax);
		if (parsedYMin !== undefined) cfg.yMin = parsedYMin;
		if (parsedYMax !== undefined) cfg.yMax = parsedYMax;

		if (!radial && !horiz && builtDatasets.some((d) => d.yAxisID === 'y1')) {
			if (y1Label.trim()) cfg.y1Label = y1Label.trim();
			if (y1Unit.trim()) cfg.y1Unit = y1Unit.trim();
			const parsedY1Min = parseOptionalNumber(y1Min);
			const parsedY1Max = parseOptionalNumber(y1Max);
			if (parsedY1Min !== undefined) cfg.y1Min = parsedY1Min;
			if (parsedY1Max !== undefined) cfg.y1Max = parsedY1Max;
		}

		const parsedRefVal = parseOptionalNumber(refValue);
		if (!radial && useRefLine && parsedRefVal !== undefined) {
			cfg.referenceLine = {
				value: parsedRefVal,
				label: refLabel.trim() || `기준선 ${parsedRefVal}`,
				axis: horiz ? 'y' : refAxis,
				color: refColor || '#ef4444'
			};
		}

		const parsedBandMin = parseOptionalNumber(bandMin);
		const parsedBandMax = parseOptionalNumber(bandMax);
		if (!radial && useTargetBand && parsedBandMin !== undefined && parsedBandMax !== undefined) {
			cfg.targetBand = {
				min: parsedBandMin,
				max: parsedBandMax,
				label: bandLabel.trim() || '목표 구간',
				axis: horiz ? 'y' : bandAxis,
				color: bandColor || '#10b981'
			};
		}

		return cfg;
	}

	function syncVisualToJson() {
		const cfg = buildConfigFromVisual();
		const serialized = JSON.stringify(cfg, null, 2);
		lastEmittedJson = serialized;
		value = serialized;
		parseError = '';
	}

	function addDataset() {
		const idx = datasets.length;
		const sampleLen = Math.max(3, labelsText.split(',').filter((s) => s.trim()).length);
		const sampleVals = Array.from({ length: sampleLen }, (_, i) => (i + 1) * 15).join(', ');
		datasets = [
			...datasets,
			{
				id: `ds-${idx}-${Date.now()}`,
				label: `시리즈 ${idx + 1}`,
				valuesText: sampleVals,
				type: chartType === 'line' ? 'line' : 'bar',
				yAxisID: 'y',
				color: PALETTE[idx % PALETTE.length],
				unit: yUnit || '',
				gradientFill: false,
				stepped: false,
				dashed: false,
				fill: chartType === 'radar'
			}
		];
		syncVisualToJson();
	}

	function removeDataset(idx: number) {
		if (datasets.length <= 1) return;
		datasets = datasets.filter((_, i) => i !== idx);
		syncVisualToJson();
	}

	function handleQuickPreset(presetKey: string) {
		const found = ADVANCED_CHART_PRESETS[presetKey];
		if (!found) return;
		hydrateFromConfig(found.config);
		const serialized = JSON.stringify(found.config, null, 2);
		lastEmittedJson = serialized;
		value = serialized;
		parseError = '';
		onSelectPreset?.(presetKey);
	}

	function switchMode(nextMode: 'visual' | 'json') {
		if (nextMode === editMode) return;
		parseError = '';
		if (nextMode === 'visual' && value.trim()) {
			try {
				const parsed = JSON.parse(value);
				if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
					parseError = 'JSON 객체({ ... }) 형식이어야 시각 편집으로 전환할 수 있습니다.';
					return;
				}
				hydrateFromConfig(parsed as AdvancedChartConfig);
			} catch {
				parseError = 'JSON 문법 오류가 있어 시각 편집으로 전환할 수 없습니다. 괄호와 따옴표를 확인해 주세요.';
				return;
			}
		}
		editMode = nextMode;
	}

	$effect(() => {
		const incoming = value || '';
		if (incoming === lastEmittedJson) return;
		if (!incoming.trim()) {
			const fallback = ADVANCED_CHART_PRESETS[preset] || ADVANCED_CHART_PRESETS['dual-axis-ops'];
			if (fallback) {
				hydrateFromConfig(fallback.config);
				const serialized = JSON.stringify(fallback.config, null, 2);
				lastEmittedJson = serialized;
				value = serialized;
			}
			return;
		}
		try {
			const parsed = JSON.parse(incoming);
			if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
				lastEmittedJson = incoming;
				hydrateFromConfig(parsed as AdvancedChartConfig);
				parseError = '';
			}
		} catch {
			// JSON 직접 편집 중 타이핑 상태는 무시
		}
	});
</script>

<div class="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
	<!-- 상단 바: 6종 빠른 프리셋 + 편집 모드 전환 -->
	<div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5">
		<div class="flex flex-wrap items-center gap-1">
			{#each PRESET_BUTTONS as btn (btn.key)}
				<button
					type="button"
					onclick={() => handleQuickPreset(btn.key)}
					class="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-black transition {preset ===
					btn.key
						? 'border-blue-600 bg-blue-600 text-white'
						: 'border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-blue-600'}"
				>
					<Icon icon={btn.icon} class="h-3 w-3" />
					<span>{btn.label}</span>
				</button>
			{/each}
		</div>

		<div class="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[10px] font-black">
			<button
				type="button"
				onclick={() => switchMode('visual')}
				class="rounded-md px-2 py-1 transition {editMode === 'visual'
					? 'bg-slate-900 text-white'
					: 'text-slate-500 hover:text-slate-800'}"
			>
				쉬운 입력 폼
			</button>
			<button
				type="button"
				onclick={() => switchMode('json')}
				class="rounded-md px-2 py-1 transition {editMode === 'json'
					? 'bg-slate-900 text-white'
					: 'text-slate-500 hover:text-slate-800'}"
			>
				JSON 직접 편집
			</button>
		</div>
	</div>

	{#if parseError}
		<p class="rounded-xl bg-rose-50 px-3 py-2 text-[11px] font-bold text-rose-600">⚠️ {parseError}</p>
	{/if}

	{#if editMode === 'visual'}
		<!-- 1. 차트 종류 + X축 항목 라벨 -->
		<div class="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
			<div>
				<label class="mb-1 block text-[11px] font-black text-slate-700" for="cb-type">차트 종류</label>
				<select
					id="cb-type"
					bind:value={chartType}
					onchange={syncVisualToJson}
					class="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold"
				>
					<option value="bar">막대 · 복합 차트 (Bar)</option>
					<option value="line">꺾은선 차트 (Line)</option>
					<option value="pie">원형 차트 (Pie)</option>
					<option value="doughnut">도넛 차트 (Doughnut)</option>
					<option value="radar">다차원 레이더 (Radar)</option>
					<option value="polarArea">극좌표 차트 (PolarArea)</option>
				</select>
			</div>
			<div class="sm:col-span-2">
				<label class="mb-1 block text-[11px] font-black text-slate-700" for="cb-labels">
					항목 라벨 (쉼표로 구분)
				</label>
				<input
					id="cb-labels"
					type="text"
					bind:value={labelsText}
					oninput={syncVisualToJson}
					placeholder="예: 1월, 2월, 3월, 4월, 5월, 6월"
					class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold outline-none focus:border-blue-400"
				/>
			</div>
		</div>

		<!-- 도넛 전용 중앙 KPI 텍스트 설정 -->
		{#if chartType === 'doughnut'}
			<div class="grid grid-cols-1 gap-2 rounded-xl border border-indigo-100 bg-indigo-50/50 p-2.5 sm:grid-cols-3">
				<div>
					<label class="mb-0.5 block text-[10px] font-black text-indigo-900" for="cb-ctext">도넛 중앙 핵심 수치</label>
					<input id="cb-ctext" type="text" bind:value={centerText} oninput={syncVisualToJson} placeholder="예: 100대" class="w-full rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-xs font-bold" />
				</div>
				<div>
					<label class="mb-0.5 block text-[10px] font-black text-indigo-900" for="cb-csub">중앙 보조 문구</label>
					<input id="cb-csub" type="text" bind:value={centerSubtext} oninput={syncVisualToJson} placeholder="예: 전체 보유 차량" class="w-full rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-xs" />
				</div>
				<div>
					<label class="mb-0.5 block text-[10px] font-black text-indigo-900" for="cb-cut">중앙 구멍 크기</label>
					<select id="cb-cut" bind:value={cutout} onchange={syncVisualToJson} class="w-full rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-xs font-bold">
						<option value="50%">두껍게 (50%)</option>
						<option value="64%">표준 (64%)</option>
						<option value="75%">얇게 (75%)</option>
					</select>
				</div>
			</div>
		{/if}

		<!-- 2. 데이터 시리즈 카드 리스트 -->
		<div class="space-y-2 rounded-2xl border border-slate-200 bg-white p-3">
			<div class="flex items-center justify-between">
				<span class="text-xs font-black text-slate-800">데이터 시리즈 ({datasets.length}개)</span>
				<button
					type="button"
					onclick={addDataset}
					class="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-black text-white transition hover:bg-blue-600"
				>
					<Icon icon="ph:plus-bold" class="h-3 w-3" />
					<span>시리즈 추가</span>
				</button>
			</div>

			<div class="space-y-2">
				{#each datasets as ds, idx (ds.id)}
					<div class="rounded-xl border border-slate-200/90 bg-slate-50/70 p-2.5">
						<div class="flex flex-wrap items-center gap-1.5">
							<input
								type="color"
								bind:value={ds.color}
								oninput={syncVisualToJson}
								class="h-8 w-8 shrink-0 cursor-pointer rounded-lg border border-slate-200 bg-white p-0.5"
								title="시리즈 색상"
							/>
							<input
								type="text"
								bind:value={ds.label}
								oninput={syncVisualToJson}
								placeholder="시리즈명"
								class="w-28 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold sm:w-32"
							/>
							<input
								type="text"
								bind:value={ds.valuesText}
								oninput={syncVisualToJson}
								placeholder="쉼표 구분 숫자 (예: 120, 145, 132)"
								class="min-w-[140px] flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs font-bold"
							/>
							<input
								type="text"
								bind:value={ds.unit}
								oninput={syncVisualToJson}
								placeholder="단위"
								title="수치 단위 (예: 건, %, 점)"
								class="w-14 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-center text-xs font-bold"
							/>
							{#if datasets.length > 1}
								<button
									type="button"
									onclick={() => removeDataset(idx)}
									class="rounded-lg px-1.5 py-1 text-xs font-black text-rose-500 hover:bg-rose-50 hover:text-rose-700"
									title="시리즈 삭제"
								>
									✕
								</button>
							{/if}
						</div>

						{#if !isRadial && !horizontal}
							<div class="mt-2 flex flex-wrap items-center gap-2.5 border-t border-slate-200/70 pt-2 text-[11px]">
								<div class="flex items-center gap-1">
									<span class="font-bold text-slate-500">표시:</span>
									<select
										bind:value={ds.type}
										onchange={syncVisualToJson}
										class="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-bold"
									>
										<option value="bar">막대 (Bar)</option>
										<option value="line">선형 (Line)</option>
									</select>
								</div>
								<div class="flex items-center gap-1">
									<span class="font-bold text-slate-500">Y축:</span>
									<select
										bind:value={ds.yAxisID}
										onchange={syncVisualToJson}
										class="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-bold"
									>
										<option value="y">좌측 축 (Y)</option>
										<option value="y1">우측 보조축 (Y1)</option>
									</select>
								</div>
								{#if ds.type === 'line'}
									<label class="inline-flex cursor-pointer items-center gap-1 font-bold text-slate-600">
										<input type="checkbox" bind:checked={ds.gradientFill} onchange={syncVisualToJson} class="checkbox checkbox-xs checkbox-primary" />
										<span>그라데이션</span>
									</label>
									<label class="inline-flex cursor-pointer items-center gap-1 font-bold text-slate-600">
										<input type="checkbox" bind:checked={ds.stepped} onchange={syncVisualToJson} class="checkbox checkbox-xs checkbox-primary" />
										<span>계단선</span>
									</label>
									<label class="inline-flex cursor-pointer items-center gap-1 font-bold text-slate-600">
										<input type="checkbox" bind:checked={ds.dashed} onchange={syncVisualToJson} class="checkbox checkbox-xs checkbox-primary" />
										<span>점선</span>
									</label>
								{/if}
							</div>
						{:else if chartType === 'radar'}
							<div class="mt-2 flex items-center gap-2 border-t border-slate-200/70 pt-1.5 text-[11px]">
								<label class="inline-flex cursor-pointer items-center gap-1 font-bold text-slate-600">
									<input type="checkbox" bind:checked={ds.dashed} onchange={syncVisualToJson} class="checkbox checkbox-xs checkbox-primary" />
									<span>점선 테두리 (기준 비교용)</span>
								</label>
							</div>
						{/if}
					</div>
				{/each}
			</div>
		</div>

		<!-- 3. 표시 옵션 + 범례 위치 + 고급 축/기준선/목표구간 토글 -->
		<div class="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-600">
			<div class="flex flex-wrap items-center gap-3">
				<label class="inline-flex cursor-pointer items-center gap-1.5">
					<input type="checkbox" bind:checked={showLegend} onchange={syncVisualToJson} class="checkbox checkbox-xs checkbox-primary" />
					<span>범례</span>
				</label>
				{#if showLegend}
					<select
						bind:value={legendPosition}
						onchange={syncVisualToJson}
						class="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-bold"
						title="범례 위치"
					>
						<option value="top">상단</option>
						<option value="bottom">하단</option>
						<option value="left">좌측</option>
						<option value="right">우측</option>
					</select>
				{/if}
				{#if chartType !== 'radar' && chartType !== 'polarArea'}
					<label class="inline-flex cursor-pointer items-center gap-1.5">
						<input type="checkbox" bind:checked={showDataLabels} onchange={syncVisualToJson} class="checkbox checkbox-xs checkbox-primary" />
						<span>{isPieLike ? '% 표시' : '수치 라벨'}</span>
					</label>
				{/if}
				{#if chartType === 'bar'}
					<label class="inline-flex cursor-pointer items-center gap-1.5">
						<input type="checkbox" bind:checked={horizontal} onchange={syncVisualToJson} class="checkbox checkbox-xs checkbox-primary" />
						<span>가로 막대</span>
					</label>
				{/if}
				{#if !isRadial}
					<label class="inline-flex cursor-pointer items-center gap-1.5">
						<input type="checkbox" bind:checked={stacked} onchange={syncVisualToJson} class="checkbox checkbox-xs checkbox-primary" />
						<span>누적</span>
					</label>
				{/if}
			</div>

			{#if !isRadial}
				<button
					type="button"
					onclick={() => (showAdvancedAxes = !showAdvancedAxes)}
					class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-black text-slate-600 hover:border-blue-300 hover:text-blue-600"
				>
					<Icon icon={showAdvancedAxes ? 'ph:caret-up-bold' : 'ph:sliders-horizontal-bold'} class="h-3.5 w-3.5" />
					<span>축 · 기준선 · 목표구간 {showAdvancedAxes ? '접기' : '설정'}</span>
				</button>
			{/if}
		</div>

		{#if !isRadial && showAdvancedAxes}
			<div class="space-y-3 rounded-2xl border border-slate-200 bg-white p-3 text-[11px]">
				<!-- 주 Y축 (가로 막대일 때는 X축) -->
				<div>
					<p class="mb-1.5 font-black text-slate-700">{horizontal ? '수치 축(X) 설정' : '좌측 Y축 설정'}</p>
					<div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
						<input type="text" bind:value={yLabel} oninput={syncVisualToJson} placeholder="축 제목 (예: 건수)" class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" />
						<input type="text" bind:value={yUnit} oninput={syncVisualToJson} placeholder="단위 (예: 회)" class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" />
						<input type="number" bind:value={yMin} oninput={syncVisualToJson} placeholder="최소값" class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" />
						<input type="number" bind:value={yMax} oninput={syncVisualToJson} placeholder="최대값" class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" />
					</div>
				</div>

				<!-- 우측 보조 Y1축 -->
				{#if hasY1Series}
					<div class="border-t border-slate-100 pt-2.5">
						<p class="mb-1.5 font-black text-emerald-700">우측 보조 Y1축 설정</p>
						<div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
							<input type="text" bind:value={y1Label} oninput={syncVisualToJson} placeholder="축 제목 (예: 정시율)" class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" />
							<input type="text" bind:value={y1Unit} oninput={syncVisualToJson} placeholder="단위 (예: %)" class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" />
							<input type="number" bind:value={y1Min} oninput={syncVisualToJson} placeholder="최소값" class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" />
							<input type="number" bind:value={y1Max} oninput={syncVisualToJson} placeholder="최대값" class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" />
						</div>
					</div>
				{/if}

				<!-- 목표 기준선 -->
				<div class="border-t border-slate-100 pt-2.5">
					<label class="inline-flex cursor-pointer items-center gap-1.5 font-black text-slate-700">
						<input type="checkbox" bind:checked={useRefLine} onchange={syncVisualToJson} class="checkbox checkbox-xs checkbox-primary" />
						<span>목표 기준선 표시 (점선 가이드)</span>
					</label>
					{#if useRefLine}
						<div class="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
							<input type="number" bind:value={refValue} oninput={syncVisualToJson} placeholder="기준값 (예: 98)" class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" />
							<input type="text" bind:value={refLabel} oninput={syncVisualToJson} placeholder="라벨 (예: 목표 98%)" class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" />
							{#if !horizontal}
								<select bind:value={refAxis} onchange={syncVisualToJson} class="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold">
									<option value="y">좌측 축 (Y)</option>
									<option value="y1">우측 축 (Y1)</option>
								</select>
							{/if}
							<div class="flex items-center gap-1.5">
								<input type="color" bind:value={refColor} oninput={syncVisualToJson} class="h-8 w-8 cursor-pointer rounded border border-slate-200 bg-white p-0.5" />
								<span class="font-mono text-[10px] text-slate-500">{refColor}</span>
							</div>
						</div>
					{/if}
				</div>

				<!-- 목표 구간 음영 밴드 -->
				<div class="border-t border-slate-100 pt-2.5">
					<label class="inline-flex cursor-pointer items-center gap-1.5 font-black text-slate-700">
						<input type="checkbox" bind:checked={useTargetBand} onchange={syncVisualToJson} class="checkbox checkbox-xs checkbox-primary" />
						<span>목표 구간 음영 표시 (정상·권장 범위 하이라이트)</span>
					</label>
					{#if useTargetBand}
						<div class="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
							<input type="number" bind:value={bandMin} oninput={syncVisualToJson} placeholder="하한 (예: 95)" class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" />
							<input type="number" bind:value={bandMax} oninput={syncVisualToJson} placeholder="상한 (예: 100)" class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" />
							<input type="text" bind:value={bandLabel} oninput={syncVisualToJson} placeholder="구간명 (예: 정상구간)" class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" />
							{#if !horizontal}
								<select bind:value={bandAxis} onchange={syncVisualToJson} class="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold">
									<option value="y">좌측 축 (Y)</option>
									<option value="y1">우측 축 (Y1)</option>
								</select>
							{/if}
							<div class="flex items-center gap-1.5">
								<input type="color" bind:value={bandColor} oninput={syncVisualToJson} class="h-8 w-8 cursor-pointer rounded border border-slate-200 bg-white p-0.5" />
								<span class="font-mono text-[10px] text-slate-500">{bandColor}</span>
							</div>
						</div>
					{/if}
				</div>
			</div>
		{/if}
	{:else}
		<div>
			<textarea
				rows="11"
				bind:value
				spellcheck="false"
				class="w-full rounded-xl border border-slate-200 bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-emerald-300 outline-none focus:border-blue-400"
			></textarea>
		</div>
	{/if}
</div>
