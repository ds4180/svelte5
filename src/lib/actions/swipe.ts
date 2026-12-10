/**
 * ============================================================================
 * [통합 좌우 스와이프 Svelte Action & 유틸 (src/lib/actions/swipe.ts)]
 * ============================================================================
 * - 입력창/에디터/캔버스 및 내부 가로 스크롤 영역(scrollWidth > clientWidth) 위에서는
 *   자동으로 스와이프를 무시해 표·차트 스크롤 충돌을 방지합니다.
 * - onDrag 콜백을 통해 손가락을 따라 실시간으로 이동하는 드래그 피드백을 단일 엔진으로 제공합니다.
 */

export interface SwipeOptions {
	onSwipeLeft?: () => void;
	onSwipeRight?: () => void;
	onDrag?: (offsetX: number, dragging: boolean) => void;
	atStart?: boolean;
	atEnd?: boolean;
	threshold?: number;
	maxDrag?: number;
	axisLockPx?: number;
	ratio?: number;
	enabled?: boolean;
}

const DEFAULT_THRESHOLD_PX = 56;
const DEFAULT_MAX_DRAG_PX = 110;
const DEFAULT_AXIS_LOCK_PX = 10;
const DEFAULT_AXIS_RATIO = 1.3;
const EDGE_RESISTANCE = 0.2;
const NORMAL_RESISTANCE = 0.65;

const BLOCKED_SELECTOR =
	'input, textarea, select, [contenteditable="true"], .ProseMirror, canvas, [data-no-swipe]';

function hasHorizontalScrollableAncestor(target: EventTarget | null, boundary: HTMLElement): boolean {
	let el = target instanceof Element ? target : null;
	while (el && el !== boundary) {
		const overflowX = window.getComputedStyle(el).overflowX;
		if ((overflowX === 'auto' || overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 4) {
			return true;
		}
		el = el.parentElement;
	}
	return false;
}

/**
 * 드래그 오프셋에 따른 공통 transform/transition 스타일 문자열 생성
 */
export function getSwipeDragStyle(dragX: number, dragging: boolean): string {
	if (dragX !== 0) {
		return `transform: translate3d(${dragX}px, 0, 0);${dragging ? '' : ' transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1);'}`;
	}
	return 'transform: translate3d(0, 0, 0); transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1);';
}

/**
 * 탭 순서 배열 기반 스와이프/클릭 이동 방향 계산 헬퍼
 */
export function getTabDirection<T>(order: readonly T[], current: T, next: T): 1 | -1 {
	const curIdx = order.indexOf(current);
	const nextIdx = order.indexOf(next);
	if (curIdx !== -1 && nextIdx !== -1 && nextIdx !== curIdx) {
		return nextIdx > curIdx ? 1 : -1;
	}
	return 1;
}

export function swipe(node: HTMLElement, initialOptions: SwipeOptions = {}) {
	let opts = initialOptions;
	let tracking = false;
	let axisLocked = false;
	let startX = 0;
	let startY = 0;
	let lastX = 0;
	let lastY = 0;

	const resetDrag = () => {
		tracking = false;
		axisLocked = false;
		opts.onDrag?.(0, false);
	};

	const onTouchStart = (e: TouchEvent) => {
		if (opts.enabled === false || e.touches.length !== 1) return;
		if (e.target instanceof Element && e.target.closest(BLOCKED_SELECTOR)) return;
		if (hasHorizontalScrollableAncestor(e.target, node)) return;

		tracking = true;
		axisLocked = false;
		startX = e.touches[0].clientX;
		startY = e.touches[0].clientY;
		lastX = startX;
		lastY = startY;
	};

	const onTouchMove = (e: TouchEvent) => {
		if (!tracking || e.touches.length !== 1) return;
		lastX = e.touches[0].clientX;
		lastY = e.touches[0].clientY;

		const dx = lastX - startX;
		const dy = lastY - startY;
		const lockPx = opts.axisLockPx ?? DEFAULT_AXIS_LOCK_PX;
		const ratio = opts.ratio ?? DEFAULT_AXIS_RATIO;

		if (!axisLocked) {
			if (Math.abs(dy) > lockPx && Math.abs(dy) > Math.abs(dx)) {
				resetDrag();
				return;
			}
			if (Math.abs(dx) > lockPx && Math.abs(dx) > Math.abs(dy) * ratio) {
				axisLocked = true;
			}
		}

		if (axisLocked && opts.onDrag) {
			const maxDrag = opts.maxDrag ?? DEFAULT_MAX_DRAG_PX;
			const atEdge = (dx > 0 && Boolean(opts.atStart)) || (dx < 0 && Boolean(opts.atEnd));
			const damped = Math.max(-maxDrag, Math.min(maxDrag, dx * (atEdge ? EDGE_RESISTANCE : NORMAL_RESISTANCE)));
			opts.onDrag(damped, true);
		}
	};

	const onTouchEnd = () => {
		if (!tracking) return;
		const dx = lastX - startX;
		const dy = lastY - startY;
		const threshold = opts.threshold ?? DEFAULT_THRESHOLD_PX;
		const ratio = opts.ratio ?? DEFAULT_AXIS_RATIO;

		resetDrag();

		if (Math.abs(dx) < threshold) return;
		if (Math.abs(dx) < Math.abs(dy) * ratio) return;

		if (dx < 0) {
			opts.onSwipeLeft?.();
		} else {
			opts.onSwipeRight?.();
		}
	};

	const onTouchCancel = () => {
		if (tracking) resetDrag();
	};

	node.addEventListener('touchstart', onTouchStart, { passive: true });
	node.addEventListener('touchmove', onTouchMove, { passive: true });
	node.addEventListener('touchend', onTouchEnd, { passive: true });
	node.addEventListener('touchcancel', onTouchCancel, { passive: true });

	return {
		update(nextOptions: SwipeOptions) {
			const wasEnabled = opts.enabled !== false;
			opts = nextOptions || {};
			if (wasEnabled && opts.enabled === false && tracking) {
				resetDrag();
			}
		},
		destroy() {
			node.removeEventListener('touchstart', onTouchStart);
			node.removeEventListener('touchmove', onTouchMove);
			node.removeEventListener('touchend', onTouchEnd);
			node.removeEventListener('touchcancel', onTouchCancel);
		}
	};
}
