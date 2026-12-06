<script lang="ts">
	/**
	 * ============================================================================
	 * [Chart.js 4.6.2 전체 차트 쇼케이스 갤러리 ((app)/v1/pages/chart/+page.svelte)]
	 * ============================================================================
	 * - 현재 AdvancedChartWidget(Chart.js Pro)에 적용된 6종 프리셋과
	 *   chart.js 4.6.2 코어만으로 즉시 추가 가능한 신규 후보 6종(총 12종)을
	 *   실제 인터랙티브 차트로 한눈에 비교·판단할 수 있는 쇼케이스 페이지입니다.
	 */
	import Chart from '$lib/components/Chart.svelte';
	import AdvancedChartWidget from '$lib/widgets/AdvancedChartWidget.svelte';
	import { ADVANCED_CHART_PRESETS } from '$lib/config/chartPresets';
	import { getSiteTitle } from '$lib/config/site';
	import Icon from '@iconify/svelte';

	type FilterTab = 'all' | 'applied' | 'candidate';
	let activeTab = $state<FilterTab>('all');

	// =========================================================================
	// [신규 도입 후보 6종 — chart.js 4.6.2 코어 네이티브 데모]
	// =========================================================================

	// 1. 반원 게이지 차트 (Half-Doughnut Gauge)
	const gaugeValue = 94.5;
	const gaugeData = {
		labels: ['달성률', '잔여'],
		datasets: [
			{
				data: [gaugeValue, 100 - gaugeValue],
				backgroundColor: ['#10b981', '#e2e8f0'],
				borderWidth: 0,
				borderRadius: 8
			}
		]
	};
	const gaugeOptions: any = {
		responsive: true,
		maintainAspectRatio: false,
		rotation: -90,
		circumference: 180,
		cutout: '74%',
		plugins: {
			legend: { display: false },
			tooltip: {
				callbacks: {
					label: (ctx: any) => ` ${ctx.label}: ${ctx.parsed}%`
				}
			}
		}
	};
	const gaugeCenterPlugin: any[] = [
		{
			id: 'showcaseGaugeCenter',
			afterDatasetsDraw(chart: any) {
				const { left, right, bottom } = chart.chartArea;
				const cx = (left + right) / 2;
				const cy = bottom - 34;
				const ctx = chart.ctx;
				ctx.save();
				ctx.textAlign = 'center';
				ctx.textBaseline = 'middle';
				ctx.fillStyle = '#059669';
				ctx.font = "900 32px 'Noto Sans KR', sans-serif";
				ctx.fillText(`${gaugeValue}%`, cx, cy - 12);
				ctx.fillStyle = '#64748b';
				ctx.font = "700 12px 'Noto Sans KR', sans-serif";
				ctx.fillText('금월 안전운행 목표 달성률 (목표 95%)', cx, cy + 16);
				ctx.restore();
			}
		}
	];

	// 2. 구간/범위 막대 차트 (Floating Bars — [min, max])
	const floatingBarData: any = {
		labels: ['1노선(공항)', '2노선(시내)', '3노선(중문)', '4노선(성산)', '5노선(애월)'],
		datasets: [
			{
				label: '소요시간 범위 (최소~최대 분)',
				data: [
					[32, 48],
					[40, 62],
					[55, 78],
					[45, 70],
					[35, 52]
				],
				backgroundColor: 'rgba(99, 102, 241, 0.82)',
				borderColor: '#4f46e5',
				borderWidth: 1.5,
				borderRadius: 8,
				borderSkipped: false
			}
		]
	};
	const floatingBarOptions: any = {
		responsive: true,
		maintainAspectRatio: false,
		indexAxis: 'y',
		plugins: {
			legend: { display: true, position: 'top' },
			tooltip: {
				callbacks: {
					label: (ctx: any) => {
						const raw = ctx.raw;
						return Array.isArray(raw) ? ` ${raw[0]}분 ~ ${raw[1]}분 (편차 ${raw[1] - raw[0]}분)` : '';
					}
				}
			}
		},
		scales: {
			x: {
				min: 20,
				max: 90,
				ticks: { callback: (v: any) => `${v}분` }
			}
		}
	};

	// 3. 임계치 구간별 선 색상 자동 전환 (Segment Styling Line)
	const segmentThreshold = 98;
	const segmentLineData: any = {
		labels: ['1주', '2주', '3주', '4주', '5주', '6주', '7주', '8주'],
		datasets: [
			{
				label: '주간 정시율 (%) — 98% 미만 빨강 자동 강조',
				data: [98.4, 98.9, 97.2, 96.8, 98.3, 99.1, 97.6, 99.4],
				borderWidth: 3,
				tension: 0.25,
				pointRadius: 5,
				pointBackgroundColor: (ctx: any) =>
					Number(ctx.raw ?? 0) < segmentThreshold ? '#ef4444' : '#10b981',
				pointBorderColor: '#ffffff',
				pointBorderWidth: 2,
				segment: {
					borderColor: (ctx: any) => {
						const y0 = ctx.p0.parsed.y;
						const y1 = ctx.p1.parsed.y;
						return y0 < segmentThreshold || y1 < segmentThreshold ? '#ef4444' : '#10b981';
					},
					borderDash: (ctx: any) => {
						const y0 = ctx.p0.parsed.y;
						const y1 = ctx.p1.parsed.y;
						return y0 < segmentThreshold || y1 < segmentThreshold ? [5, 3] : undefined;
					}
				}
			}
		]
	};
	const segmentLineOptions: any = {
		responsive: true,
		maintainAspectRatio: false,
		plugins: {
			legend: { display: true, position: 'top' },
			tooltip: { callbacks: { label: (ctx: any) => ` 정시율: ${ctx.parsed.y}%` } }
		},
		scales: {
			y: {
				min: 95,
				max: 100,
				ticks: { callback: (v: any) => `${v}%` }
			}
		}
	};

	// 4. 계단형(Stepped) 변경 이력 차트
	const steppedData: any = {
		labels: ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월'],
		datasets: [
			{
				label: '일일 배차 투입 차량 수 (대)',
				data: [42, 42, 45, 45, 45, 50, 50, 54],
				borderColor: '#2563eb',
				backgroundColor: 'rgba(37, 99, 235, 0.14)',
				borderWidth: 2.5,
				stepped: true,
				fill: true,
				pointRadius: 4
			}
		]
	};
	const steppedOptions: any = {
		responsive: true,
		maintainAspectRatio: false,
		plugins: {
			legend: { display: true, position: 'top' }
		},
		scales: {
			y: {
				min: 35,
				max: 60,
				ticks: { callback: (v: any) => `${v}대` }
			}
		}
	};

	// 5. 버블 차트 (Bubble — 3차원 분포: X 운행거리, Y 연비, R 투입 대수)
	const bubbleData: any = {
		datasets: [
			{
				label: '시내 노선',
				data: [
					{ x: 120, y: 4.2, r: 14 },
					{ x: 145, y: 4.5, r: 18 },
					{ x: 110, y: 3.9, r: 10 }
				],
				backgroundColor: 'rgba(59, 130, 246, 0.72)',
				borderColor: '#2563eb'
			},
			{
				label: '외곽·급행 노선',
				data: [
					{ x: 210, y: 5.4, r: 16 },
					{ x: 240, y: 5.8, r: 12 },
					{ x: 190, y: 5.1, r: 20 }
				],
				backgroundColor: 'rgba(16, 185, 129, 0.72)',
				borderColor: '#059669'
			}
		]
	};
	const bubbleOptions: any = {
		responsive: true,
		maintainAspectRatio: false,
		plugins: {
			legend: { display: true, position: 'top' },
			tooltip: {
				callbacks: {
					label: (ctx: any) =>
						` ${ctx.dataset.label}: 거리 ${ctx.raw.x}km · 연비 ${ctx.raw.y}km/L · 차량 ${ctx.raw.r}대`
				}
			}
		},
		scales: {
			x: { title: { display: true, text: '일일 운행 거리 (km)' }, min: 80, max: 270 },
			y: { title: { display: true, text: '평균 연비 (km/L)' }, min: 3.5, max: 6.5 }
		}
	};

	// 6. 로그 스케일 차트 (Logarithmic — 극단적 편차 데이터 비교)
	const logScaleData: any = {
		labels: ['중대 사고', '경미 접촉', '차량 정비', '고객 문의', '정상 운행'],
		datasets: [
			{
				label: '발생 건수 (로그 축 비교)',
				data: [1, 8, 45, 320, 14800],
				backgroundColor: ['#ef4444', '#f59e0b', '#6366f1', '#3b82f6', '#10b981'],
				borderRadius: 8
			}
		]
	};
	const logScaleOptions: any = {
		responsive: true,
		maintainAspectRatio: false,
		plugins: {
			legend: { display: false },
			tooltip: {
				callbacks: {
					label: (ctx: any) => ` ${Number(ctx.parsed.y).toLocaleString('ko-KR')}건`
				}
			}
		},
		scales: {
			y: {
				type: 'logarithmic',
				ticks: {
					callback: (v: any) => `${Number(v).toLocaleString('ko-KR')}건`
				}
			}
		}
	};

	// 7. 원형 차트 (Pie — 전체 비중 비교)
	const pieData: any = {
		labels: ['정규 배차', '예비 배차', '임시 증차', '전세·특수'],
		datasets: [
			{
				data: [62, 18, 12, 8],
				backgroundColor: ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6'],
				borderColor: '#ffffff',
				borderWidth: 2
			}
		]
	};
	const pieOptions: any = {
		responsive: true,
		maintainAspectRatio: false,
		plugins: {
			legend: { display: true, position: 'right' },
			tooltip: { callbacks: { label: (ctx: any) => ` ${ctx.label}: ${ctx.parsed}%` } }
		}
	};

	// 8. 극좌표 면적 차트 (PolarArea — 방사형 크기 비교)
	const polarAreaData: any = {
		labels: ['안전운행', '정시성', '친절도', '차량청결', '연비효율'],
		datasets: [
			{
				label: '부서 평가 점수',
				data: [95, 88, 92, 84, 79],
				backgroundColor: [
					'rgba(59, 130, 246, 0.72)',
					'rgba(16, 185, 129, 0.72)',
					'rgba(99, 102, 241, 0.72)',
					'rgba(245, 158, 11, 0.72)',
					'rgba(236, 72, 153, 0.72)'
				],
				borderColor: '#ffffff',
				borderWidth: 2
			}
		]
	};
	const polarAreaOptions: any = {
		responsive: true,
		maintainAspectRatio: false,
		plugins: { legend: { display: true, position: 'right' } },
		scales: { r: { min: 60, max: 100 } }
	};

	// 9. 산점도 차트 (Scatter — 2차원 X/Y 상관관계)
	const scatterData: any = {
		datasets: [
			{
				label: '오전 운행조',
				data: [
					{ x: 18, y: 99.1 },
					{ x: 24, y: 98.5 },
					{ x: 31, y: 97.8 },
					{ x: 38, y: 96.9 },
					{ x: 45, y: 95.8 },
					{ x: 22, y: 98.8 }
				],
				backgroundColor: '#3b82f6',
				pointRadius: 6
			},
			{
				label: '오후 운행조',
				data: [
					{ x: 20, y: 98.2 },
					{ x: 29, y: 97.4 },
					{ x: 35, y: 96.5 },
					{ x: 42, y: 95.4 },
					{ x: 50, y: 94.2 },
					{ x: 27, y: 97.9 }
				],
				backgroundColor: '#f59e0b',
				pointRadius: 6
			}
		]
	};
	const scatterOptions: any = {
		responsive: true,
		maintainAspectRatio: false,
		plugins: {
			legend: { display: true, position: 'top' },
			tooltip: {
				callbacks: {
					label: (ctx: any) => ` ${ctx.dataset.label}: 정류장 ${ctx.raw.x}개 · 정시율 ${ctx.raw.y}%`
				}
			}
		},
		scales: {
			x: { title: { display: true, text: '노선 정류장 수 (개)' }, min: 15, max: 55 },
			y: { title: { display: true, text: '정시율 (%)' }, min: 93, max: 100 }
		}
	};

	// 10. 다중 링 도넛 차트 (Multi-Ring Concentric Doughnut — 전월 vs 금월)
	const multiRingData: any = {
		labels: ['정상 완료', '지연 처리', '미처리'],
		datasets: [
			{
				label: '금월 (바깥 링)',
				data: [86, 11, 3],
				backgroundColor: ['#10b981', '#f59e0b', '#ef4444'],
				borderColor: '#ffffff',
				borderWidth: 2
			},
			{
				label: '전월 (안쪽 링)',
				data: [78, 16, 6],
				backgroundColor: ['rgba(16, 185, 129, 0.5)', 'rgba(245, 158, 11, 0.5)', 'rgba(239, 68, 68, 0.5)'],
				borderColor: '#ffffff',
				borderWidth: 2
			}
		]
	};
	const multiRingOptions: any = {
		responsive: true,
		maintainAspectRatio: false,
		cutout: '42%',
		plugins: {
			legend: { display: true, position: 'right' },
			tooltip: {
				callbacks: {
					label: (ctx: any) => ` ${ctx.dataset.label} · ${ctx.label}: ${ctx.parsed}%`
				}
			}
		}
	};

	// 11. 누적 영역 꺾은선 차트 (Stacked Area Line)
	const stackedAreaLineData: any = {
		labels: ['1월', '2월', '3월', '4월', '5월', '6월'],
		datasets: [
			{
				label: '모바일 앱 접속',
				data: [420, 480, 530, 610, 690, 760],
				borderColor: '#3b82f6',
				backgroundColor: 'rgba(59, 130, 246, 0.35)',
				fill: true,
				tension: 0.35
			},
			{
				label: 'PC 웹 접속',
				data: [260, 250, 270, 280, 290, 310],
				borderColor: '#10b981',
				backgroundColor: 'rgba(16, 185, 129, 0.35)',
				fill: true,
				tension: 0.35
			},
			{
				label: '태블릿 · 키오스크',
				data: [80, 95, 110, 120, 140, 155],
				borderColor: '#8b5cf6',
				backgroundColor: 'rgba(139, 92, 246, 0.35)',
				fill: true,
				tension: 0.35
			}
		]
	};
	const stackedAreaLineOptions: any = {
		responsive: true,
		maintainAspectRatio: false,
		interaction: { mode: 'index', intersect: false },
		plugins: { legend: { display: true, position: 'top' } },
		scales: {
			x: { stacked: true },
			y: { stacked: true, beginAtZero: true, ticks: { callback: (v: any) => `${v}명` } }
		}
	};

	// 12. 그룹 비교 막대 차트 (Grouped Multi-Series Bar — 전년 vs 올해)
	const groupedBarData: any = {
		labels: ['1분기', '2분기', '3분기', '4분기'],
		datasets: [
			{
				label: '2025년 실적',
				data: [310, 340, 325, 380],
				backgroundColor: 'rgba(148, 163, 184, 0.8)',
				borderRadius: 6
			},
			{
				label: '2026년 실적',
				data: [355, 392, 388, 445],
				backgroundColor: 'rgba(37, 99, 235, 0.88)',
				borderRadius: 6
			}
		]
	};
	const groupedBarOptions: any = {
		responsive: true,
		maintainAspectRatio: false,
		plugins: { legend: { display: true, position: 'top' } },
		scales: {
			y: { beginAtZero: true, ticks: { callback: (v: any) => `${v}건` } }
		}
	};
</script>

<svelte:head>
	<title>{getSiteTitle('Chart.js 4.6.2 차트 쇼케이스')}</title>
</svelte:head>

<div class="mx-auto max-w-7xl space-y-8 px-4 py-8 pb-28 font-['Noto_Sans_KR','Outfit',sans-serif] md:px-8">
	<!-- 헤더 -->
	<header class="flex flex-col items-start justify-between gap-5 border-b-4 border-slate-900 pb-6 md:flex-row md:items-end">
		<div>
			<div class="mb-2 flex flex-wrap items-center gap-2">
				<span class="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-black tracking-wider text-indigo-700">
					<Icon icon="ph:chart-line-up-bold" class="h-3.5 w-3.5" />
					CHART.JS v4.6.2 SHOWCASE
				</span>
				<span class="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-black text-emerald-700">
					100% 자체 호스팅 · 외부 CDN 없음
				</span>
			</div>
			<h1 class="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">
				차트 엔진 <span class="text-blue-600">전체 예제 갤러리</span>
			</h1>
			<p class="mt-2 text-xs font-bold text-slate-500 sm:text-sm">
				Chart.js 4.6.2가 지원하는 8대 공식 유형(Bar · Line · Pie · Doughnut · PolarArea · Radar · Scatter · Bubble)과 18종 실전 변형을 한눈에 비교해 보세요.
			</p>
		</div>

		<!-- 필터 탭 -->
		<div class="flex flex-wrap items-center gap-1.5">
			{#each [
				{ id: 'all', label: '전체 보기 (18종)' },
				{ id: 'applied', label: '✅ 위젯 적용됨 (6종)' },
				{ id: 'candidate', label: '✨ 전체 확장 유형 (12종)' }
			] as tab (tab.id)}
				<button
					type="button"
					onclick={() => (activeTab = tab.id as FilterTab)}
					class="rounded-xl border px-3.5 py-2 text-xs font-black transition {activeTab === tab.id
						? 'border-slate-900 bg-slate-900 text-white'
						: 'border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-blue-600'}"
				>
					{tab.label}
				</button>
			{/each}
		</div>
	</header>

	<!-- =================================================================== -->
	<!-- SECTION 1: 현재 고급 차트 위젯(Chart.js Pro)에 적용된 6종 프리셋    -->
	<!-- =================================================================== -->
	{#if activeTab === 'all' || activeTab === 'applied'}
		<section class="space-y-4">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<div class="flex items-center gap-2">
					<span class="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-black text-white">적용 완료</span>
					<h2 class="text-lg font-black text-slate-900">현재 고급 차트 위젯에 바로 사용 가능한 6종</h2>
				</div>
				<span class="text-xs font-bold text-slate-400">표 전환 · CSV 엑셀 다운로드 · PNG 저장 기본 지원</span>
			</div>

			<div class="grid grid-cols-1 gap-5 lg:grid-cols-2">
				{#each Object.entries(ADVANCED_CHART_PRESETS) as [key] (key)}
					<div>
						<AdvancedChartWidget preset={key} height={300} />
					</div>
				{/each}
			</div>
		</section>
	{/if}

	<!-- =================================================================== -->
	<!-- SECTION 2: Chart.js 4.6.2 코어로 즉시 추가 가능한 신규 후보 6종     -->
	<!-- =================================================================== -->
	{#if activeTab === 'all' || activeTab === 'candidate'}
		<section class="space-y-4">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<div class="flex items-center gap-2">
					<span class="rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-black text-white">전체 확장 유형</span>
					<h2 class="text-lg font-black text-slate-900">Chart.js 4.6.2 코어 지원 전체 유형 · 변형 12종</h2>
				</div>
				<span class="text-xs font-bold text-slate-400">마음에 드는 유형을 선택하시면 위젯·빌더 폼에 바로 추가합니다</span>
			</div>

			<div class="grid grid-cols-1 gap-5 lg:grid-cols-2">
				<!-- 1. 반원 게이지 -->
				<article class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
					<div class="mb-3 flex items-start justify-between gap-2">
						<div>
							<div class="flex items-center gap-2">
								<h3 class="text-sm font-black text-slate-900 sm:text-base">1. 반원 게이지 차트 (Half-Doughnut Gauge)</h3>
								<span class="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-black text-blue-700">추천</span>
							</div>
							<p class="mt-0.5 text-xs text-slate-500">목표 달성률·안전지수·공지 확인률 같은 단일 KPI를 계기판 형태로 직관 강조</p>
						</div>
					</div>
					<div class="h-[260px]">
						<Chart type="doughnut" data={gaugeData} options={gaugeOptions} plugins={gaugeCenterPlugin} ariaLabel="반원 게이지 차트 예제" />
					</div>
				</article>

				<!-- 2. 구간/범위 막대 -->
				<article class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
					<div class="mb-3 flex items-start justify-between gap-2">
						<div>
							<div class="flex items-center gap-2">
								<h3 class="text-sm font-black text-slate-900 sm:text-base">2. 구간 · 범위 막대 차트 (Floating Bars)</h3>
								<span class="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-black text-blue-700">추천</span>
							</div>
							<p class="mt-0.5 text-xs text-slate-500">최소~최대 소요시간, 최저~최고 실적, 일정 타임바 등 범위 데이터를 막대로 표현</p>
						</div>
					</div>
					<div class="h-[260px]">
						<Chart type="bar" data={floatingBarData} options={floatingBarOptions} ariaLabel="구간 막대 차트 예제" />
					</div>
				</article>

				<!-- 3. 임계치 구간별 선 색상 자동 전환 -->
				<article class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
					<div class="mb-3 flex items-start justify-between gap-2">
						<div>
							<div class="flex items-center gap-2">
								<h3 class="text-sm font-black text-slate-900 sm:text-base">3. 임계치 자동 색분할 꺾은선 (Segment Line)</h3>
								<span class="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-black text-blue-700">추천</span>
							</div>
							<p class="mt-0.5 text-xs text-slate-500">기준치(예: 98%) 미달 구간만 빨간 점선으로 자동 강조해 이상 구간 즉시 식별</p>
						</div>
					</div>
					<div class="h-[260px]">
						<Chart type="line" data={segmentLineData} options={segmentLineOptions} ariaLabel="임계치 색분할 차트 예제" />
					</div>
				</article>

				<!-- 4. 계단형 이력 차트 -->
				<article class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
					<div class="mb-3">
						<h3 class="text-sm font-black text-slate-900 sm:text-base">4. 계단형 변동 추이 차트 (Stepped Line)</h3>
						<p class="mt-0.5 text-xs text-slate-500">배차 투입 대수·요금·정원처럼 특정 시점에 단계적으로 변동되는 지표에 최적</p>
					</div>
					<div class="h-[260px]">
						<Chart type="line" data={steppedData} options={steppedOptions} ariaLabel="계단형 차트 예제" />
					</div>
				</article>

				<!-- 5. 3차원 버블 차트 -->
				<article class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
					<div class="mb-3">
						<h3 class="text-sm font-black text-slate-900 sm:text-base">5. 3차원 버블 · 산점도 차트 (Bubble / Scatter)</h3>
						<p class="mt-0.5 text-xs text-slate-500">X(운행거리) · Y(연비) · 원 크기(차량 대수) 3개 변수의 상관관계를 한눈에 분석</p>
					</div>
					<div class="h-[260px]">
						<Chart type="bubble" data={bubbleData} options={bubbleOptions} ariaLabel="버블 차트 예제" />
					</div>
				</article>

				<!-- 6. 로그 스케일 차트 -->
				<article class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
					<div class="mb-3">
						<h3 class="text-sm font-black text-slate-900 sm:text-base">6. 로그 스케일 비교 차트 (Logarithmic Scale)</h3>
						<p class="mt-0.5 text-xs text-slate-500">1건 vs 14,800건처럼 자릿수 차이가 큰 데이터를 바닥에 눌리지 않게 균형 비교</p>
					</div>
					<div class="h-[260px]">
						<Chart type="bar" data={logScaleData} options={logScaleOptions} ariaLabel="로그 스케일 차트 예제" />
					</div>
				</article>

				<!-- 7. 원형 차트 (Pie) -->
				<article class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
					<div class="mb-3">
						<h3 class="text-sm font-black text-slate-900 sm:text-base">7. 원형 비율 차트 (Pie Chart)</h3>
						<p class="mt-0.5 text-xs text-slate-500">전체 100% 중 항목별 점유율을 가장 단순하고 직관적으로 표시</p>
					</div>
					<div class="h-[260px]">
						<Chart type="pie" data={pieData} options={pieOptions} ariaLabel="원형 차트 예제" />
					</div>
				</article>

				<!-- 8. 극좌표 면적 차트 (PolarArea) -->
				<article class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
					<div class="mb-3">
						<h3 class="text-sm font-black text-slate-900 sm:text-base">8. 극좌표 면적 차트 (Polar Area)</h3>
						<p class="mt-0.5 text-xs text-slate-500">항목별 크기를 부채꼴 반지름으로 비교하는 방사형 대시보드 차트</p>
					</div>
					<div class="h-[260px]">
						<Chart type="polarArea" data={polarAreaData} options={polarAreaOptions} ariaLabel="극좌표 차트 예제" />
					</div>
				</article>

				<!-- 9. 산점도 차트 (Scatter) -->
				<article class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
					<div class="mb-3">
						<h3 class="text-sm font-black text-slate-900 sm:text-base">9. 2차원 산점도 차트 (Scatter Plot)</h3>
						<p class="mt-0.5 text-xs text-slate-500">정류장 수(X)와 정시율(Y)처럼 두 수치 변수 사이의 상관관계·군집 분포 분석</p>
					</div>
					<div class="h-[260px]">
						<Chart type="scatter" data={scatterData} options={scatterOptions} ariaLabel="산점도 차트 예제" />
					</div>
				</article>

				<!-- 10. 다중 링 도넛 차트 (Multi-Ring Doughnut) -->
				<article class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
					<div class="mb-3 flex items-start justify-between gap-2">
						<div>
							<div class="flex items-center gap-2">
								<h3 class="text-sm font-black text-slate-900 sm:text-base">10. 다중 링 도넛 비교 (Multi-Ring Doughnut)</h3>
								<span class="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-black text-blue-700">추천</span>
							</div>
							<p class="mt-0.5 text-xs text-slate-500">바깥 링(금월)과 안쪽 링(전월)을 겹쳐 비율 변화 추이를 한눈에 비교</p>
						</div>
					</div>
					<div class="h-[260px]">
						<Chart type="doughnut" data={multiRingData} options={multiRingOptions} ariaLabel="다중 링 도넛 차트 예제" />
					</div>
				</article>

				<!-- 11. 누적 영역 꺾은선 차트 (Stacked Area Line) -->
				<article class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
					<div class="mb-3">
						<h3 class="text-sm font-black text-slate-900 sm:text-base">11. 누적 영역 꺾은선 차트 (Stacked Area Line)</h3>
						<p class="mt-0.5 text-xs text-slate-500">채널별(모바일·PC·태블릿) 접속자 합계와 비중 변화를 시간 흐름으로 시각화</p>
					</div>
					<div class="h-[260px]">
						<Chart type="line" data={stackedAreaLineData} options={stackedAreaLineOptions} ariaLabel="누적 영역 꺾은선 차트 예제" />
					</div>
				</article>

				<!-- 12. 그룹 비교 막대 차트 (Grouped Bar) -->
				<article class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
					<div class="mb-3">
						<h3 class="text-sm font-black text-slate-900 sm:text-base">12. 그룹 나란히 비교 막대 (Grouped Bar)</h3>
						<p class="mt-0.5 text-xs text-slate-500">전년 vs 올해, 계획 vs 실적처럼 동일 기간 2~3개 지표를 나란히 대조</p>
					</div>
					<div class="h-[260px]">
						<Chart type="bar" data={groupedBarData} options={groupedBarOptions} ariaLabel="그룹 비교 막대 차트 예제" />
					</div>
				</article>
			</div>
		</section>
	{/if}
</div>
