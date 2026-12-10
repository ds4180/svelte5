<script module>
	import { Chart, registerables } from 'chart.js';

	// Chart.js 구성 요소 등록 및 한글/레이아웃 전역 기본값은 모듈 로드 시 1회만 설정
	Chart.register(...registerables);
	Chart.defaults.font.family =
		"'Noto Sans KR', 'Pretendard', 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif";
	Chart.defaults.font.size = 14;
	Chart.defaults.locale = 'ko-KR';
	Chart.defaults.maintainAspectRatio = false;

	/**
	 * Chart.js 내부 변형(mutation)으로부터 원본 옵션·데이터 객체를 격리하기 위한 경량 깊은 복제
	 * (tooltip/ticks 콜백 함수는 그대로 보존)
	 * @param {any} value
	 * @param {WeakMap<object, any>} [seen]
	 * @returns {any}
	 */
	function cloneChartValue(value, seen = new WeakMap()) {
		if (value === null || typeof value !== 'object') return value;
		if (value instanceof Date) return new Date(value.getTime());
		if (seen.has(value)) return seen.get(value);
		if (Array.isArray(value)) {
			/** @type {any[]} */
			const arr = [];
			seen.set(value, arr);
			for (let i = 0; i < value.length; i++) {
				arr[i] = cloneChartValue(value[i], seen);
			}
			return arr;
		}
		const proto = Object.getPrototypeOf(value);
		if (proto !== Object.prototype && proto !== null) {
			return value;
		}
		/** @type {Record<string, any>} */
		const out = {};
		seen.set(value, out);
		for (const key of Object.keys(value)) {
			out[key] = cloneChartValue(value[key], seen);
		}
		return out;
	}
</script>

<script>
	/**
	 * @file Chart.svelte
	 * @description Chart.js 라이브러리를 사용한 Svelte 5 기반 차트 컴포넌트
	 */

	/**
	 * @type {{
	 *   type?: import('chart.js').ChartType,
	 *   data?: import('chart.js').ChartData,
	 *   options?: import('chart.js').ChartOptions,
	 *   plugins?: import('chart.js').Plugin[],
	 *   ariaLabel?: string,
	 *   containerClass?: string
	 * }}
	 */
	let {
		type = 'bar',
		data = { labels: [], datasets: [] },
		options = {},
		plugins = [],
		ariaLabel = '데이터 차트',
		containerClass = 'relative h-full min-h-[300px] w-full'
	} = $props();

	/** @type {HTMLDivElement | undefined} */
	let containerElement = $state();
	/** @type {HTMLCanvasElement | undefined} */
	let canvasElement = $state();
	/** @type {Chart | null} */
	let myChart = null;
	let containerReady = $state(false);

	function destroyChartInstance() {
		if (!myChart) return;
		try {
			myChart.destroy();
		} catch (err) {
			console.warn('⚠️ [Chart] 인스턴스 정리 중 오류:', err);
		} finally {
			myChart = null;
		}
	}

	function hasValidContainerSize() {
		if (!containerElement) return false;
		const rect = containerElement.getBoundingClientRect();
		return rect.width > 0 && rect.height > 0;
	}

	// 컨테이너 크기 확보 감지 및 레이아웃 변화(사이드바/CSS 지연 등) 시 차트 리사이즈
	$effect(() => {
		if (!containerElement) return;
		let rafId = 0;

		const syncSize = () => {
			if (!containerElement?.isConnected) return;
			const valid = hasValidContainerSize();
			if (valid !== containerReady) {
				containerReady = valid;
			}
			if (valid && myChart && canvasElement?.isConnected) {
				try {
					myChart.resize();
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
		observer.observe(containerElement);

		return () => {
			if (rafId) cancelAnimationFrame(rafId);
			observer.disconnect();
		};
	});

	// 데이터, 옵션, 또는 차트 종류가 바뀔 때마다 차트 생성/업데이트
	$effect(() => {
		if (!canvasElement || !canvasElement.isConnected || !containerReady) return;

		const nextType = $state.snapshot(type);
		const nextData = cloneChartValue($state.snapshot(data));
		// options에는 tooltip/ticks 콜백 함수가 포함될 수 있으므로 $state.snapshot 경고 방지를 위해 직접 안전 복제
		const nextOptions = cloneChartValue(options);

		try {
			// 차트 종류·캔버스·커스텀 플러그인 변경 시 안전 재생성
			if (
				myChart &&
				((/** @type {any} */ (myChart.config)).type !== nextType ||
					myChart.canvas !== canvasElement ||
					(Array.isArray(plugins) && plugins.length > 0))
			) {
				destroyChartInstance();
			}

			if (myChart) {
				myChart.data = nextData;
				if (nextOptions && typeof nextOptions === 'object') {
					myChart.options = nextOptions;
				}
				myChart.update();
			} else {
				const staleChart = Chart.getChart(canvasElement);
				if (staleChart) {
					staleChart.destroy();
				}
				myChart = new Chart(canvasElement, {
					type: nextType,
					data: nextData,
					options: nextOptions,
					...(Array.isArray(plugins) && plugins.length > 0 ? { plugins } : {})
				});
			}
		} catch (err) {
			console.error('❌ [Chart] 렌더링/갱신 중 예외 발생 (안전 격리):', err);
			destroyChartInstance();
		}
	});

	// 웹폰트 로드 완료 후 캔버스 치수 재계산 및 다시 그리기 (대체 폰트/초기 크기 고정 방지)
	$effect(() => {
		let cancelled = false;
		if (typeof document !== 'undefined' && document.fonts?.ready) {
			document.fonts.ready
				.then(() => {
					if (!cancelled && myChart && canvasElement?.isConnected) {
						try {
							myChart.resize();
							myChart.update('none');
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

	// 언마운트 시 차트 인스턴스 안전 정리
	$effect(() => {
		if (!canvasElement) return;
		return () => {
			destroyChartInstance();
		};
	});
</script>

<div bind:this={containerElement} class="min-w-0 overflow-hidden {containerClass}">
	<canvas bind:this={canvasElement} role="img" aria-label={ariaLabel}></canvas>
</div>
