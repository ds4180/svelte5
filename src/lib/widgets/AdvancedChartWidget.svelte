<script lang="ts">
	/**
	 * ============================================================================
	 * [고급 Chart.js Pro 위젯 (src/lib/widgets/AdvancedChartWidget.svelte)]
	 * ============================================================================
	 * Chart.js v4 고급 기능 총집합 (외부 CDN/플러그인 없이 100% 자체 구현):
	 * - 차트 유형: 세로/가로 막대, 꺾은선(곡선·직선·계단형·점선), 복합(Bar+Line),
	 *   이중 Y축(y + y1), 누적(Stacked), 원형(Pie), 도넛(Doughnut), 레이더(Radar), 극좌표(PolarArea)
	 * - 커스텀 Canvas 플러그인: 목표 구간 음영(targetBand), 목표 기준선(referenceLine),
	 *   도넛 중앙 KPI 텍스트(centerText), 수치/퍼센트 데이터 라벨(showDataLabels)
	 * - 인터랙티브 툴바: 데이터 표(Table) 전환 · CSV 엑셀 다운로드 · 흰 배경 PNG 저장
	 */
	import { Chart, registerables, type ChartConfiguration, type Plugin } from 'chart.js';
	import Icon from '@iconify/svelte';
	import {
		ADVANCED_CHART_PRESETS,
		type AdvancedChartConfig,
		type AdvancedDatasetConfig,
		type ReferenceLineConfig,
		type TargetBandConfig
	} from '$lib/config/chartPresets';

	Chart.register(...registerables);
	Chart.defaults.font.family =
		"'Noto Sans KR', 'Pretendard', 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif";
	Chart.defaults.locale = 'ko-KR';

	const PALETTE = ['#3b82f6', '#10b981', '#6366f1', '#f59e0b', '#ec4899', '#14b8a6', '#8b5cf6', '#ef4444'];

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

	let chartContainerEl: HTMLDivElement | undefined = $state();
	let canvasEl: HTMLCanvasElement | undefined = $state();
	let chartInstance: Chart | null = null;
	let containerReady = $state(false);
	let showTable = $state(false);

	const activePreset = $derived(ADVANCED_CHART_PRESETS[preset] || ADVANCED_CHART_PRESETS['dual-axis-ops']);
	const resolvedTitle = $derived(title || activePreset.title);
	const resolvedSubtitle = $derived(subtitle || activePreset.subtitle);
	const resolvedConfig = $derived<AdvancedChartConfig>({
		...activePreset.config,
		...(config || {})
	});
	const resolvedHeight = $derived(
		Math.max(240, Math.min(640, Number(resolvedConfig.height || height) || 340))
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

	function createTargetBandPlugin(band?: TargetBandConfig | null, isHorizontal = false): Plugin {
		return {
			id: 'advancedTargetBand',
			beforeDatasetsDraw(chart) {
				if (!band || typeof band.min !== 'number' || typeof band.max !== 'number') return;
				const axisId = isHorizontal ? 'x' : band.axis || 'y';
				const scale = chart.scales?.[axisId];
				if (!scale) return;

				const { left, right, top, bottom } = chart.chartArea;
				const ctx = chart.ctx;
				const color = band.color || '#10b981';

				ctx.save();
				ctx.fillStyle = hexToRgba(color, 0.1);
				if (isHorizontal) {
					const x1 = Math.max(left, Math.min(right, scale.getPixelForValue(band.min)));
					const x2 = Math.max(left, Math.min(right, scale.getPixelForValue(band.max)));
					const rx = Math.min(x1, x2);
					const rw = Math.abs(x2 - x1);
					if (rw > 0) ctx.fillRect(rx, top, rw, bottom - top);
				} else {
					const y1 = Math.max(top, Math.min(bottom, scale.getPixelForValue(band.min)));
					const y2 = Math.max(top, Math.min(bottom, scale.getPixelForValue(band.max)));
					const ry = Math.min(y1, y2);
					const rh = Math.abs(y2 - y1);
					if (rh > 0) {
						ctx.fillRect(left, ry, right - left, rh);
						if (band.label) {
							ctx.font = "700 10px 'Noto Sans KR', sans-serif";
							ctx.fillStyle = hexToRgba(color, 0.9);
							ctx.textAlign = 'left';
							ctx.textBaseline = 'top';
							ctx.fillText(band.label, left + 8, ry + 5);
						}
					}
				}
				ctx.restore();
			}
		};
	}

	function createReferenceLinePlugin(refLine?: ReferenceLineConfig | null, isHorizontal = false): Plugin {
		return {
			id: 'advancedReferenceLine',
			afterDatasetsDraw(chart) {
				if (!refLine || typeof refLine.value !== 'number') return;
				const axisId = isHorizontal ? 'x' : refLine.axis || 'y';
				const scale = chart.scales?.[axisId];
				if (!scale) return;

				const { left, right, top, bottom } = chart.chartArea;
				const ctx = chart.ctx;
				const color = refLine.color || '#ef4444';

				ctx.save();
				ctx.beginPath();
				ctx.setLineDash([6, 4]);
				ctx.lineWidth = 1.8;
				ctx.strokeStyle = color;

				if (isHorizontal) {
					const xPos = scale.getPixelForValue(refLine.value);
					if (xPos < left - 2 || xPos > right + 2) {
						ctx.restore();
						return;
					}
					ctx.moveTo(xPos, top);
					ctx.lineTo(xPos, bottom);
					ctx.stroke();
					ctx.setLineDash([]);

					if (refLine.label) {
						ctx.font = "700 11px 'Noto Sans KR', sans-serif";
						const padX = 7;
						const textW = ctx.measureText(refLine.label).width;
						const boxW = textW + padX * 2;
						const boxH = 20;
						const boxX = Math.max(left + 4, Math.min(right - boxW - 4, xPos - boxW / 2));
						const boxY = top + 4;
						ctx.fillStyle = color;
						ctx.beginPath();
						ctx.roundRect(boxX, boxY, boxW, boxH, 6);
						ctx.fill();
						ctx.fillStyle = '#ffffff';
						ctx.textAlign = 'left';
						ctx.textBaseline = 'middle';
						ctx.fillText(refLine.label, boxX + padX, boxY + boxH / 2);
					}
				} else {
					const yPos = scale.getPixelForValue(refLine.value);
					if (yPos < top - 2 || yPos > bottom + 2) {
						ctx.restore();
						return;
					}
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
				}
				ctx.restore();
			}
		};
	}

	function createDoughnutCenterPlugin(centerText?: string, centerSubtext?: string): Plugin {
		return {
			id: 'advancedDoughnutCenter',
			afterDatasetsDraw(chart) {
				if (!centerText) return;
				const { left, right, top, bottom } = chart.chartArea;
				const cx = (left + right) / 2;
				const cy = (top + bottom) / 2;
				const ctx = chart.ctx;
				ctx.save();
				ctx.textAlign = 'center';
				ctx.textBaseline = 'middle';
				ctx.fillStyle = '#0f172a';
				ctx.font = "900 20px 'Noto Sans KR', sans-serif";
				ctx.fillText(centerText, cx, centerSubtext ? cy - 8 : cy);
				if (centerSubtext) {
					ctx.fillStyle = '#64748b';
					ctx.font = "700 11px 'Noto Sans KR', sans-serif";
					ctx.fillText(centerSubtext, cx, cy + 14);
				}
				ctx.restore();
			}
		};
	}

	function createDataLabelsPlugin(
		enabled: boolean,
		datasets: AdvancedDatasetConfig[],
		chartType: string,
		isHorizontal: boolean
	): Plugin {
		return {
			id: 'advancedDataLabels',
			afterDatasetsDraw(chart) {
				if (!enabled) return;
				const ctx = chart.ctx;
				ctx.save();
				ctx.font = "700 11px 'Noto Sans KR', sans-serif";

				if (chartType === 'pie' || chartType === 'doughnut') {
					const ds = chart.data.datasets[0];
					const meta = chart.getDatasetMeta(0);
					if (!ds || !meta) {
						ctx.restore();
						return;
					}
					const nums = (ds.data as number[]).map((v) => Number(v || 0));
					const sum = nums.reduce((a, b) => a + b, 0);
					ctx.textAlign = 'center';
					ctx.textBaseline = 'middle';
					meta.data.forEach((arc: any, idx: number) => {
						const val = nums[idx];
						if (!val || sum <= 0) return;
						const pct = Math.round((val / sum) * 100);
						if (pct < 5) return;
						const pos = arc.tooltipPosition();
						ctx.fillStyle = '#ffffff';
						ctx.fillText(`${pct}%`, pos.x, pos.y);
					});
					ctx.restore();
					return;
				}

				chart.data.datasets.forEach((ds, dsIdx) => {
					const meta = chart.getDatasetMeta(dsIdx);
					if (!meta || meta.hidden) return;
					const unit = datasets[dsIdx]?.unit || '';
					meta.data.forEach((el: any, idx: number) => {
						const rawVal = ds.data[idx];
						if (typeof rawVal !== 'number') return;
						const label = `${rawVal.toLocaleString('ko-KR')}${unit}`;
						ctx.fillStyle = meta.type === 'line' ? '#047857' : '#334155';
						if (isHorizontal) {
							ctx.textAlign = 'left';
							ctx.textBaseline = 'middle';
							ctx.fillText(label, el.x + 6, el.y);
						} else {
							ctx.textAlign = 'center';
							ctx.textBaseline = 'bottom';
							ctx.fillText(label, el.x, el.y - 6);
						}
					});
				});
				ctx.restore();
			}
		};
	}

	function buildChartConfig(cfg: AdvancedChartConfig, canvas: HTMLCanvasElement): ChartConfiguration {
		const chartType = cfg.chartType || 'bar';
		const isHorizontal = chartType === 'bar' && Boolean(cfg.horizontal);
		const isPieLike = chartType === 'pie' || chartType === 'doughnut' || chartType === 'polarArea';
		const isRadial = isPieLike || chartType === 'radar';
		const datasets = cfg.datasets || [];
		const hasY1 = !isRadial && !isHorizontal && datasets.some((d) => d.yAxisID === 'y1');

		const ctx = canvas.getContext('2d');
		const builtDatasets = datasets.map((ds, i) => {
			const baseColor = ds.color || PALETTE[i % PALETTE.length];
			const dsType = ds.type || (chartType === 'bar' || chartType === 'line' ? chartType : undefined);

			let bg: any = isPieLike
				? ds.data.map((_, idx) => hexToRgba(PALETTE[idx % PALETTE.length], 0.86))
				: hexToRgba(baseColor, dsType === 'bar' ? 0.84 : 0.2);

			if (ds.gradientFill && ctx && !isRadial) {
				const grad = isHorizontal
					? ctx.createLinearGradient(0, 0, canvas.width || 400, 0)
					: ctx.createLinearGradient(0, 0, 0, resolvedHeight);
				grad.addColorStop(0, hexToRgba(baseColor, 0.38));
				grad.addColorStop(1, hexToRgba(baseColor, 0.02));
				bg = grad;
			}

			return {
				label: ds.label,
				data: ds.data,
				...(dsType && !isRadial && !isHorizontal ? { type: dsType } : {}),
				...(ds.yAxisID && !isRadial && !isHorizontal ? { yAxisID: ds.yAxisID } : {}),
				backgroundColor: bg,
				borderColor: isPieLike ? '#ffffff' : baseColor,
				borderWidth: isPieLike ? 2 : dsType === 'line' || chartType === 'radar' ? 2.5 : 1.5,
				borderRadius: dsType === 'bar' || isHorizontal ? (ds.borderRadius ?? 6) : 0,
				borderDash: ds.borderDash,
				fill: ds.gradientFill ? true : Boolean(ds.fill),
				stepped: dsType === 'line' ? Boolean(ds.stepped) : false,
				tension: dsType === 'line' && !ds.stepped ? (ds.tension ?? 0.3) : 0,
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
							pointLabels: { color: '#1e293b', font: { size: 12, weight: 'bold' } },
							ticks: { backdropColor: 'transparent', color: '#64748b', stepSize: 10 }
						}
					}
				: undefined
			: isHorizontal
				? {
						x: {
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
						y: {
							stacked: Boolean(cfg.stacked),
							grid: { display: false },
							ticks: { color: '#334155', font: { size: 12, weight: 'bold' } }
						}
					}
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

		const pluginsList: Plugin[] = [
			createTargetBandPlugin(cfg.targetBand, isHorizontal),
			createReferenceLinePlugin(cfg.referenceLine, isHorizontal),
			createDataLabelsPlugin(Boolean(cfg.showDataLabels && chartType !== 'radar' && chartType !== 'polarArea'), datasets, chartType, isHorizontal)
		];
		if (chartType === 'doughnut' && cfg.centerText) {
			pluginsList.push(createDoughnutCenterPlugin(cfg.centerText, cfg.centerSubtext));
		}

		return {
			type: chartType,
			data: {
				labels: cfg.labels || [],
				datasets: builtDatasets as any
			},
			options: {
				responsive: true,
				maintainAspectRatio: false,
				...(isHorizontal ? { indexAxis: 'y' as const } : {}),
				...(chartType === 'doughnut' && cfg.cutout ? { cutout: cfg.cutout } : {}),
				interaction: {
					mode: isRadial ? 'nearest' : 'index',
					intersect: false
				},
				plugins: {
					legend: {
						display: cfg.showLegend !== false,
						position: cfg.legendPosition || 'top',
						labels: {
							usePointStyle: true,
							boxWidth: 8,
							padding: 14,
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
								const val = isHorizontal
									? ctxItem.parsed?.x
									: (ctxItem.parsed?.y ?? ctxItem.parsed?.r ?? ctxItem.parsed);
								return ` ${ctxItem.dataset.label}: ${Number(val).toLocaleString('ko-KR')}${unit}`;
							}
						}
					}
				},
				scales
			},
			plugins: pluginsList
		};
	}

	function downloadPng() {
		if (!chartInstance || !canvasEl) return;
		// 투명 배경 깨짐 방지를 위해 흰 배경 캔버스에 합성 후 PNG 저장
		const out = document.createElement('canvas');
		out.width = canvasEl.width;
		out.height = canvasEl.height;
		const ctx = out.getContext('2d');
		if (ctx) {
			ctx.fillStyle = '#ffffff';
			ctx.fillRect(0, 0, out.width, out.height);
			ctx.drawImage(canvasEl, 0, 0);
		}
		const url = out.toDataURL('image/png', 1);
		const a = document.createElement('a');
		a.href = url;
		a.download = `${(resolvedTitle || 'advanced-chart').replace(/[^\w가-힣-]+/g, '_')}.png`;
		a.click();
	}

	function downloadCsv() {
		const labels = resolvedConfig.labels || [];
		const dsList = resolvedConfig.datasets || [];
		const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
		const header = ['항목', ...dsList.map((d) => `${d.label}${d.unit ? `(${d.unit})` : ''}`)].map(esc).join(',');
		const rows = labels.map((lbl, idx) =>
			[lbl, ...dsList.map((d) => (typeof d.data?.[idx] === 'number' ? d.data[idx] : ''))].map(esc).join(',')
		);
		const csv = '\uFEFF' + [header, ...rows].join('\n');
		const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = `${(resolvedTitle || 'chart-data').replace(/[^\w가-힣-]+/g, '_')}.csv`;
		a.click();
		setTimeout(() => URL.revokeObjectURL(url), 1000);
	}

	$effect(() => {
		if (!chartContainerEl || showTable) {
			containerReady = false;
			return;
		}
		let rafId = 0;

		const syncSize = () => {
			if (!chartContainerEl?.isConnected) return;
			const rect = chartContainerEl.getBoundingClientRect();
			const valid = rect.width > 0 && rect.height > 0;
			if (valid !== containerReady) {
				containerReady = valid;
			}
			if (valid && chartInstance && canvasEl?.isConnected) {
				try {
					chartInstance.resize();
				} catch {
					// 언마운트 경합 시 무시
				}
			}
		};

		syncSize();

		if (typeof ResizeObserver === 'undefined') {
			return;
		}

		const observer = new ResizeObserver(() => {
			if (rafId) cancelAnimationFrame(rafId);
			rafId = requestAnimationFrame(syncSize);
		});
		observer.observe(chartContainerEl);

		return () => {
			if (rafId) cancelAnimationFrame(rafId);
			observer.disconnect();
		};
	});

	$effect(() => {
		if (!canvasEl || !canvasEl.isConnected || showTable || !containerReady) {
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

	$effect(() => {
		let cancelled = false;
		if (typeof document !== 'undefined' && document.fonts?.ready) {
			document.fonts.ready
				.then(() => {
					if (!cancelled && chartInstance && canvasEl?.isConnected) {
						try {
							chartInstance.resize();
							chartInstance.update('none');
						} catch {
							// 언마운트 경합 시 무시
						}
					}
				})
				.catch(() => {});
		}
		return () => {
			cancelled = true;
		};
	});
</script>

<div class="not-prose my-5 min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
	<div class="mb-4 flex flex-wrap items-start justify-between gap-3">
		<div>
			<div class="flex flex-wrap items-center gap-2">
				<h4 class="text-sm font-black text-slate-900 sm:text-base">{resolvedTitle}</h4>
				<span class="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-black text-indigo-700">
					Chart.js Pro
				</span>
			</div>
			{#if resolvedSubtitle}
				<p class="mt-0.5 text-xs text-slate-500">{resolvedSubtitle}</p>
			{/if}
		</div>

		<div class="flex flex-wrap items-center gap-1.5">
			<button
				type="button"
				onclick={() => (showTable = !showTable)}
				class="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 transition hover:bg-slate-100"
			>
				<Icon icon={showTable ? 'ph:chart-line-up-bold' : 'ph:table-bold'} class="h-3.5 w-3.5" />
				<span>{showTable ? '차트 보기' : '데이터 표'}</span>
			</button>
			<button
				type="button"
				onclick={downloadCsv}
				class="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 transition hover:border-emerald-300 hover:text-emerald-600"
				title="엑셀 호환 CSV 다운로드"
			>
				<Icon icon="ph:file-csv-bold" class="h-3.5 w-3.5" />
				<span>CSV</span>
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
						{#each resolvedConfig.datasets || [] as ds, idx (ds.label + '-' + idx)}
							<th class="px-3 py-2 text-right">{ds.label}</th>
						{/each}
					</tr>
				</thead>
				<tbody class="divide-y divide-slate-100">
					{#each resolvedConfig.labels || [] as lbl, rowIdx (lbl + '-' + rowIdx)}
						<tr class="hover:bg-slate-50/70">
							<td class="px-3 py-2 font-bold text-slate-800">{lbl}</td>
							{#each resolvedConfig.datasets || [] as ds, dsIdx (ds.label + '-' + dsIdx)}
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
		<div
			bind:this={chartContainerEl}
			class="relative w-full min-w-0 overflow-hidden"
			style="height: {resolvedHeight}px;"
		>
			<canvas bind:this={canvasEl} aria-label={resolvedTitle}></canvas>
		</div>
	{/if}
</div>
