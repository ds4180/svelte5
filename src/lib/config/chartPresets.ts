/**
 * ============================================================================
 * [고급 차트 위젯 설정 타입 및 프리셋 (src/lib/config/chartPresets.ts)]
 * ============================================================================
 * - Chart.js v4 고급 기능(복합 Bar+Line, 이중 Y축, 가로 막대, 누적, 곡선/계단선/점선,
 *   그라데이션, 목표 기준선, 목표 구간 음영, 도넛 중앙 KPI, 원형/도넛 % 라벨, 범례 위치)을
 *   선언적 설정 객체(AdvancedChartConfig)로 정의합니다.
 */

export type AdvancedChartType = 'bar' | 'line' | 'pie' | 'doughnut' | 'radar' | 'polarArea';
export type LegendPosition = 'top' | 'bottom' | 'left' | 'right';

export interface ReferenceLineConfig {
	value: number;
	label?: string;
	axis?: 'y' | 'y1';
	color?: string;
}

export interface TargetBandConfig {
	min: number;
	max: number;
	label?: string;
	axis?: 'y' | 'y1';
	color?: string;
}

export interface AdvancedDatasetConfig {
	label: string;
	data: number[];
	type?: 'bar' | 'line' | 'pie' | 'radar' | 'polarArea' | 'doughnut';
	yAxisID?: 'y' | 'y1';
	color?: string;
	gradientFill?: boolean;
	fill?: boolean;
	tension?: number;
	stepped?: boolean;
	borderDash?: number[];
	unit?: string;
	borderRadius?: number;
	order?: number;
}

export interface AdvancedChartConfig {
	chartType?: AdvancedChartType;
	horizontal?: boolean;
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
	legendPosition?: LegendPosition;
	cutout?: string;
	centerText?: string;
	centerSubtext?: string;
	referenceLine?: ReferenceLineConfig | null;
	targetBand?: TargetBandConfig | null;
	height?: number;
}

export const ADVANCED_CHART_PRESETS: Record<
	string,
	{ title: string; subtitle: string; config: AdvancedChartConfig }
> = {
	'basic-bar': {
		title: '📊 월별 기본 실적 막대 차트',
		subtitle: '가장 많이 쓰는 기본 막대 차트 (수치 라벨 · 표 전환 · CSV · PNG 저장)',
		config: {
			chartType: 'bar',
			labels: ['1월', '2월', '3월', '4월', '5월', '6월'],
			yLabel: '건수',
			yUnit: '건',
			yMin: 0,
			showDataLabels: true,
			showLegend: true,
			legendPosition: 'top',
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
	'horizontal-bar': {
		title: '🏆 항목별 순위 비교 (가로 막대 차트)',
		subtitle: '긴 항목명을 보기 쉽게 비교하는 가로 막대 + 목표 기준선',
		config: {
			chartType: 'bar',
			horizontal: true,
			labels: ['1노선(공항)', '2노선(시내)', '3노선(중문)', '4노선(성산)', '5노선(애월)'],
			yUnit: '점',
			yMin: 0,
			yMax: 100,
			showDataLabels: true,
			showLegend: false,
			referenceLine: {
				value: 90,
				label: '우수 기준 90점',
				axis: 'y',
				color: '#10b981'
			},
			datasets: [
				{
					label: '종합 평가 점수',
					type: 'bar',
					color: '#6366f1',
					unit: '점',
					borderRadius: 8,
					data: [96, 93, 91, 88, 85]
				}
			]
		}
	},
	'basic-doughnut': {
		title: '🍩 항목별 구성 비율 (도넛 차트)',
		subtitle: '중앙 핵심 수치 + 조각별 점유율(%) 자동 표시',
		config: {
			chartType: 'doughnut',
			labels: ['정상 운행', '점검 대기', '예비 차량', '기타'],
			yUnit: '대',
			cutout: '64%',
			centerText: '100대',
			centerSubtext: '전체 보유 차량',
			showDataLabels: true,
			showLegend: true,
			legendPosition: 'right',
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
	'stacked-area': {
		title: '📈 유형별 누적 추이 (누적 막대 차트)',
		subtitle: '여러 항목의 합계와 구성 변화를 한눈에 비교',
		config: {
			chartType: 'bar',
			stacked: true,
			labels: ['1분기', '2분기', '3분기', '4분기'],
			yLabel: '처리 건수',
			yUnit: '건',
			yMin: 0,
			showDataLabels: false,
			showLegend: true,
			legendPosition: 'top',
			datasets: [
				{
					label: '정기 점검',
					type: 'bar',
					color: '#3b82f6',
					unit: '건',
					borderRadius: 4,
					data: [42, 48, 51, 56]
				},
				{
					label: '수시 정비',
					type: 'bar',
					color: '#10b981',
					unit: '건',
					borderRadius: 4,
					data: [18, 22, 19, 25]
				},
				{
					label: '긴급 출동',
					type: 'bar',
					color: '#f59e0b',
					unit: '건',
					borderRadius: 4,
					data: [6, 4, 5, 3]
				}
			]
		}
	},
	'dual-axis-ops': {
		title: '📊 월별 운행 실적 & 정시율 추이 (이중 Y축 복합 차트)',
		subtitle: '막대(운행 건수) + 그라데이션 꺾은선(정시율 %) + 목표 기준선(98%) + 정상 구간 음영',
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
			legendPosition: 'top',
			targetBand: {
				min: 98,
				max: 100,
				label: '목표 달성 구간',
				axis: 'y1',
				color: '#10b981'
			},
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
			legendPosition: 'top',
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
