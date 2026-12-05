<script lang="ts">
	/**
	 * ============================================================================
	 * [고급 Chart.js 위젯 (src/lib/widgets/AdvancedChartWidget.svelte)]
	 * ============================================================================
	 * Chart.js v4 고급 기능 총집합 (외부 CDN/플러그인 없이 100% 자체 구현):
	 * - 복합 차트(Mixed: Bar + Line + Area) & 이중 Y축(좌측 y + 우측 y1)
	 * - Canvas 선형 그라데이션 채우기(gradientFill)
	 * - 커스텀 인라인 플러그인: 목표 기준선(referenceLine), 데이터 라벨(showDataLabels)
	 * - 다차원 레이더(Radar) / 극좌표(PolarArea) / 도넛(Doughnut) 차트
	 * - 인터랙티브 툴바: 데이터 표(Table) 전환 + 고해상도 PNG 다운로드
	 *
	 * 사용 예시:
	 *   <div data-widget="chart-advanced" data-preset="dual-axis-ops"></div>
	 *   <div data-widget="chart-advanced" data-preset="radar-quality"></div>
	 *   <div data-widget="chart-radar"></div>
	 */
	import { Chart, registerables, type ChartConfiguration, type Plugin } from 'chart.js';
	import Icon from '@iconify/svelte';

	Chart.register(...registerables);
	Chart.defaults.font.family =
		"'Noto Sans KR', 'Pretendard', 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif";
	Chart.defaults.locale = 'ko-KR';

	export interface ReferenceLineConfig {
		value: number;
		label?: string;
		axis?: 'y' | 'y1';
		color?: string;
	}

	export interface AdvancedDatasetConfig {
		label: string;
		data: number[];
		type?: 'bar' | 'line' | 'radar' | 'polarArea' | 'doughnut';
		yAxisID?: 'y' | 'y1';
		color?: string;
		gradientFill?: boolean;
		fill?: boolean;
		tension?: number;
		borderDash?: number[];
		unit?: string;
		borderRadius?: number;
		order?: number;
	}

	export interface AdvancedChartConfig {
		chartType?: 'bar' | 'line' | 'radar' | 'polarArea' | 'doughnut';
		labels?: string[];
		datasets?: AdvancedDatasetConfig[];
		yLabel?: string;
		yUnit?: string;
		yMin?: number;
		yMax?: number;
		y1Label?: string;
		y1Unit?: string;
		y1Min?: number;
		y1Max?: number;
		stacked?: boolean;
		showDataLabels?: boolean;
		showLegend?: boolean;
		referenceLine?: ReferenceLineConfig | null;
		height?: number;
	}

	const PRESET_CONFIGS: Record<string, { title: string; subtitle: string; config: AdvancedChartConfig }> = {
		'basic-bar': {
			title: '📊 월별 기본 실적 막대 차트',
			subtitle: '가장 많이 쓰는 기본 막대 차트 (데이터 라벨 + 표 전환 + PNG 저장)',
			config: {
				chartType: 'bar',
				labels: ['1월', '2월', '3월', '4월', '5월', '6월'],
				yLabel: '건수',
				yUnit: '건',
				yMin: 0,
				showDataLabels: true,
				showLegend: true,
				datasets: [
					{
						label: '2026년 실적',
						type: 'bar',
						color: '#3b82f6',
						unit: '건',
						borderRadius: 8,
						data: [120, 145, 132, 168, 184, 210]
					}
				]
			}
		},
		'basic-doughnut': {
			title: '🍩 항목별 구성 비율 (도넛 차트)',
			subtitle: '부서·유형별 점유율을 한눈에 비교하는 기본 도넛 차트',
			config: {
				chartType: 'doughnut',
				labels: ['정상 운행', '점검 대기', '예비 차량', '기타'],
				yUnit: '대',
				showDataLabels: false,
				showLegend: true,
				datasets: [
					{
						label: '차량 현황',
						color: '#3b82f6',
						unit: '대',
						data: [68, 12, 15, 5]
					}
				]
			}
		},
		'dual-axis-ops': {
			title: '📊 월별 운행 실적 & 정시율 추이 (이중 Y축 복합 차트)',
			subtitle: '막대(운행 건수) + 그라데이션 꺾은선(정시율 %) + 목표 기준선(98%)',
			config: {
				chartType: 'bar',
				labels: ['7월', '8월', '9월', '10월', '11월', '12월'],
				yLabel: '운행 건수',
				yUnit: '회',
				yMin: 0,
				y1Label: '정시 운행률',
				y1Unit: '%',
				y1Min: 92,
				y1Max: 100,
				showDataLabels: true,
				showLegend: true,
				referenceLine: {
					value: 98,
					label: '목표 정시율 98%',
					axis: 'y1',
					color: '#ef4444'
				},
				datasets: [
					{
						label: '월간 운행 건수',
						type: 'bar',
						yAxisID: 'y',
						color: '#3b82f6',
						unit: '회',
						borderRadius: 8,
						order: 2,
						data: [1240, 1310, 1285, 1390, 1420, 1465]
					},
					{
						label: '정시 운행률',
						type: 'line',
						yAxisID: 'y1',
						color: '#10b981',
						unit: '%',
						gradientFill: true,
						tension: 0.35,
						order: 1,
						data: [96.8, 97.4, 98.1, 98.5, 98.9, 99.3]
					}
				]
			}
		},
		'radar-quality': {
			title: '🕸️ 6대 핵심 운영 지표 비교 (다차원 레이더 차트)',
			subtitle: '전월 대비 금월 안전·정시·친절·정비·연비·공지이행 종합 평가',
			config: {
				chartType: 'radar',
				labels: ['안전운행', '정시성', '고객친절', '차량정비', '연비효율', '공지이행'],
				yMin: 60,
				yMax: 100,
				yUnit: '점',
				showDataLabels: false,
				showLegend: true,
				datasets: [
					{
						label: '전월 실적',
						color: '#94a3b8',
						fill: true,
						borderDash: [5, 4],
						unit: '점',
						data: [88, 85, 82, 86, 79, 84]
					},
					{
						label: '금월 실적',
						color: '#6366f1',
						fill: true,
						unit: '점',
						data: [96, 94, 91, 93, 88, 97]
					}
				]
			}
		}
	};

	let {
		preset = 'dual-axis-ops',
		title = '',
		subtitle = '',
		config = null,
		height = 340
	}: {
		preset?: string;
		title?: string;
		subtitle?: string;
		config?: AdvancedChartConfig | null;
		height?: number;
	} = $props();

	let canvasEl: HTMLCanvasElement | undefined = $state();
	let chartInstance: Chart | null = null;
	let showTable = $state(false);

	const activePreset = $derived(PRESET_CONFIGS[preset] || PRESET_CONFIGS['dual-axis-ops']);
	const resolvedTitle = $derived(title || activePreset.title);
	const resolvedSubtitle = $derived(subtitle || activePreset.subtitle);
	const resolvedConfig = $derived<AdvancedChartConfig>({
		...activePreset.config,
		...(config || {})
	});
	const resolvedHeight = $derived(
		Math.max(240, Math.min(600, Number(resolvedConfig.height || height) || 340))
	);

	function hexToRgba(hex: string, alpha: number): string {
		const cleaned = (hex || '#3b82f6').replace('#', '').trim();
		if (cleaned.length === 3) {
			const r = parseInt(cleaned[0] + cleaned[0], 16);
			const g = parseInt(cleaned[1] + cleaned[1], 16);
			const b = parseInt(cleaned[2] + cleaned[2], 16);
			return `rgba(${r}, ${g}, ${b}, ${alpha})`;
		}
		if (cleaned.length === 6) {
			const r = parseInt(cleaned.slice(0, 2), 16);
			const g = parseInt(cleaned.slice(2, 4), 16);
			const b = parseInt(cleaned.slice(4, 6), 16);
			return `rgba(${r}, ${g}, ${b}, ${alpha})`;
		}
		return hex;
	}

	function createReferenceLinePlugin(refLine?: ReferenceLineConfig | null): Plugin {
		return {
			id: 'advancedReferenceLine',
			afterDatasetsDraw(chart) {
				if (!refLine || typeof refLine.value !== 'number') return;
				const axisId = refLine.axis || 'y';
				const scale = chart.scales?.[axisId];
				if (!scale) return;
				const yPos = scale.getPixelForValue(refLine.value);
				const { left, right, top, bottom } = chart.chartArea;
				if (yPos < top - 2 || yPos > bottom + 2) return;

				const ctx = chart.ctx;
				const color = refLine.color || '#ef4444';
				ctx.save();
				ctx.beginPath();
				ctx.setLineDash([6, 4]);
				ctx.lineWidth = 1.8;
				ctx.strokeStyle = color;
				ctx.moveTo(left, yPos);
				ctx.lineTo(right, yPos);
				ctx.stroke();
				ctx.setLineDash([]);

				if (refLine.label) {
					ctx.font = "700 11px 'Noto Sans KR', sans-serif";
					const padX = 7;
					const textW = ctx.measureText(refLine.label).width;
					const boxW = textW + padX * 2;
					const boxH = 20;
					const boxX = right - boxW - 6;
					const boxY = Math.max(top + 2, yPos - boxH - 4);

					ctx.fillStyle = color;
					ctx.beginPath();
					ctx.roundRect(boxX, boxY, boxW, boxH, 6);
					ctx.fill();

					ctx.fillStyle = '#ffffff';
					ctx.textAlign = 'left';
					ctx.textBaseline = 'middle';
					ctx.fillText(refLine.label, boxX + padX, boxY + boxH / 2);
				}
				ctx.restore();
			}
		};
	}

	function createDataLabelsPlugin(enabled: boolean, datasets: AdvancedDatasetConfig[]): Plugin {
		return {
			id: 'advancedDataLabels',
			afterDatasetsDraw(chart) {
				if (!enabled) return;
				const ctx = chart.ctx;
				ctx.save();
				ctx.font = "700 11px 'Noto Sans KR', sans-serif";
				ctx.textAlign = 'center';
				ctx.textBaseline = 'bottom';

				chart.data.datasets.forEach((ds, dsIdx) => {
					const meta = chart.getDatasetMeta(dsIdx);
					if (!meta || meta.hidden) return;
					const unit = datasets[dsIdx]?.unit || '';
					meta.data.forEach((el: any, idx: number) => {
						const rawVal = ds.data[idx];
						if (typeof rawVal !== 'number') return;
						const label = `${rawVal.toLocaleString('ko-KR')}${unit}`;
						ctx.fillStyle = meta.type === 'line' ? '#047857' : '#334155';
						ctx.fillText(label, el.x, el.y - 6);
					});
				});
				ctx.restore();
			}
		};
	}

	function buildChartConfig(cfg: AdvancedChartConfig, canvas: HTMLCanvasElement): ChartConfiguration {
		const chartType = cfg.chartType || 'bar';
		const isRadial = chartType === 'radar' || chartType === 'polarArea' || chartType === 'doughnut';
		const datasets = cfg.datasets || [];
		const hasY1 = !isRadial && datasets.some((d) => d.yAxisID === 'y1');

		const ctx = canvas.getContext('2d');
		const builtDatasets = datasets.map((ds, i) => {
			const palette = ['#3b82f6', '#10b981', '#6366f1', '#f59e0b', '#ec4899', '#14b8a6'];
			const baseColor = ds.color || palette[i % palette.length];
			const dsType = ds.type || (chartType === 'bar' || chartType === 'line' ? chartType : undefined);

			let bg: any =
				chartType === 'doughnut' || chartType === 'polarArea'
					? ds.data.map((_, idx) => hexToRgba(palette[idx % palette.length], 0.85))
					: hexToRgba(baseColor, dsType === 'bar' ? 0.82 : 0.2);
			if (ds.gradientFill && ctx && !isRadial) {
				const grad = ctx.createLinearGradient(0, 0, 0, resolvedHeight);
				grad.addColorStop(0, hexToRgba(baseColor, 0.36));
				grad.addColorStop(1, hexToRgba(baseColor, 0.02));
				bg = grad;
			}

			return {
				label: ds.label,
				data: ds.data,
				...(dsType && !isRadial ? { type: dsType } : {}),
				...(ds.yAxisID && !isRadial ? { yAxisID: ds.yAxisID } : {}),
				backgroundColor: bg,
				borderColor: chartType === 'doughnut' || chartType === 'polarArea' ? '#ffffff' : baseColor,
				borderWidth:
					chartType === 'doughnut' || chartType === 'polarArea'
						? 2
						: dsType === 'line' || chartType === 'radar'
							? 2.5
							: 1.5,
				borderRadius: dsType === 'bar' ? (ds.borderRadius ?? 6) : 0,
				borderDash: ds.borderDash,
				fill: ds.gradientFill ? true : Boolean(ds.fill),
				tension: ds.tension ?? (dsType === 'line' ? 0.3 : 0),
				pointRadius: dsType === 'line' || chartType === 'radar' ? 4 : 0,
				pointHoverRadius: 6,
				pointBackgroundColor: '#ffffff',
				pointBorderColor: baseColor,
				pointBorderWidth: 2,
				order: ds.order
			};
		});

		const scales: any = isRadial
			? chartType === 'radar'
				? {
						r: {
							min: cfg.yMin ?? 0,
							max: cfg.yMax ?? 100,
							angleLines: { color: '#e2e8f0' },
							grid: { color: '#e2e8f0' },
							pointLabels: {
								color: '#1e293b',
								font: { size: 12, weight: 'bold' }
							},
							ticks: {
								backdropColor: 'transparent',
								color: '#64748b',
								stepSize: 10
							}
						}
					}
				: undefined
			: {
					x: {
						stacked: Boolean(cfg.stacked),
						grid: { display: false },
						ticks: { color: '#475569', font: { size: 12, weight: 'bold' } }
					},
					y: {
						type: 'linear',
						position: 'left',
						stacked: Boolean(cfg.stacked),
						min: cfg.yMin,
						max: cfg.yMax,
						title: cfg.yLabel
							? { display: true, text: cfg.yLabel, color: '#475569', font: { size: 11, weight: 'bold' } }
							: undefined,
						grid: { color: '#f1f5f9' },
						ticks: {
							color: '#64748b',
							callback: (v: any) => `${Number(v).toLocaleString('ko-KR')}${cfg.yUnit || ''}`
						}
					},
					...(hasY1
						? {
								y1: {
									type: 'linear',
									position: 'right',
									min: cfg.y1Min,
									max: cfg.y1Max,
									title: cfg.y1Label
										? { display: true, text: cfg.y1Label, color: '#059669', font: { size: 11, weight: 'bold' } }
										: undefined,
									grid: { drawOnChartArea: false },
									ticks: {
										color: '#059669',
										callback: (v: any) => `${Number(v).toLocaleString('ko-KR')}${cfg.y1Unit || ''}`
									}
								}
							}
						: {})
				};

		return {
			type: chartType,
			data: {
				labels: cfg.labels || [],
				datasets: builtDatasets as any
			},
			options: {
				responsive: true,
				maintainAspectRatio: false,
				interaction: {
					mode: isRadial ? 'nearest' : 'index',
					intersect: false
				},
				plugins: {
					legend: {
						display: cfg.showLegend !== false,
						position: 'top',
						labels: {
							usePointStyle: true,
							boxWidth: 8,
							padding: 16,
							color: '#334155',
							font: { size: 12, weight: 'bold' }
						}
					},
					tooltip: {
						backgroundColor: 'rgba(15, 23, 42, 0.92)',
						padding: 10,
						cornerRadius: 10,
						titleFont: { size: 12, weight: 'bold' },
						bodyFont: { size: 12 },
						callbacks: {
							label: (ctxItem: any) => {
								const dsCfg = datasets[ctxItem.datasetIndex];
								const unit =
									dsCfg?.unit ||
									(dsCfg?.yAxisID === 'y1' ? cfg.y1Unit : cfg.yUnit) ||
									'';
								const val = ctxItem.parsed?.y ?? ctxItem.parsed?.r ?? ctxItem.parsed;
								return ` ${ctxItem.dataset.label}: ${Number(val).toLocaleString('ko-KR')}${unit}`;
							}
						}
					}
				},
				scales
			},
			plugins: [
				createReferenceLinePlugin(cfg.referenceLine),
				createDataLabelsPlugin(Boolean(cfg.showDataLabels && !isRadial), datasets)
			]
		};
	}

	function downloadPng() {
		if (!chartInstance) return;
		const url = chartInstance.toBase64Image('image/png', 1);
		const a = document.createElement('a');
		a.href = url;
		a.download = `${(resolvedTitle || 'advanced-chart').replace(/[^\w가-힣-]+/g, '_')}.png`;
		a.click();
	}

	$effect(() => {
		if (!canvasEl || showTable) {
			if (chartInstance) {
				chartInstance.destroy();
				chartInstance = null;
			}
			return;
		}
		const cfgSnapshot = $state.snapshot(resolvedConfig);
		if (chartInstance) {
			chartInstance.destroy();
			chartInstance = null;
		}
		const stale = Chart.getChart(canvasEl);
		if (stale) stale.destroy();

		chartInstance = new Chart(canvasEl, buildChartConfig(cfgSnapshot, canvasEl));

		return () => {
			if (chartInstance) {
				chartInstance.destroy();
				chartInstance = null;
			}
		};
	});
</script>

<div class="not-prose my-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
	<div class="mb-4 flex flex-wrap items-start justify-between gap-3">
		<div>
			<div class="flex flex-wrap items-center gap-2">
				<h4 class="text-sm font-black text-slate-900 sm:text-base">{resolvedTitle}</h4>
				<span
					class="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-black text-indigo-700"
				>
					Chart.js Pro
				</span>
			</div>
			{#if resolvedSubtitle}
				<p class="mt-0.5 text-xs text-slate-500">{resolvedSubtitle}</p>
			{/if}
		</div>

		<div class="flex items-center gap-1.5">
			<button
				type="button"
				onclick={() => (showTable = !showTable)}
				class="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 transition hover:bg-slate-100"
			>
				<Icon icon={showTable ? 'ph:chart-line-up-bold' : 'ph:table-bold'} class="h-3.5 w-3.5" />
				<span>{showTable ? '차트 보기' : '데이터 표'}</span>
			</button>
			{#if !showTable}
				<button
					type="button"
					onclick={downloadPng}
					class="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 transition hover:border-blue-300 hover:text-blue-600"
					title="차트 이미지 PNG 저장"
				>
					<Icon icon="ph:download-simple-bold" class="h-3.5 w-3.5" />
					<span>PNG</span>
				</button>
			{/if}
		</div>
	</div>

	{#if showTable}
		<div class="overflow-x-auto rounded-xl border border-slate-200">
			<table class="w-full text-left text-xs">
				<thead class="bg-slate-50 font-black text-slate-700">
					<tr>
						<th class="px-3 py-2">항목</th>
						{#each resolvedConfig.datasets || [] as ds}
							<th class="px-3 py-2 text-right">{ds.label}</th>
						{/each}
					</tr>
				</thead>
				<tbody class="divide-y divide-slate-100">
					{#each resolvedConfig.labels || [] as lbl, rowIdx}
						<tr class="hover:bg-slate-50/70">
							<td class="px-3 py-2 font-bold text-slate-800">{lbl}</td>
							{#each resolvedConfig.datasets || [] as ds}
								<td class="px-3 py-2 text-right tabular-nums text-slate-700">
									{typeof ds.data?.[rowIdx] === 'number'
										? `${ds.data[rowIdx].toLocaleString('ko-KR')}${ds.unit || ''}`
										: '-'}
								</td>
							{/each}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{:else}
		<div class="relative w-full" style="height: {resolvedHeight}px;">
			<canvas bind:this={canvasEl} aria-label={resolvedTitle}></canvas>
		</div>
	{/if}
</div>
