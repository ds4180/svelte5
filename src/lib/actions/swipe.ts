/**
 * ============================================================================
 * [안전한 좌우 스와이프 Svelte Action (src/lib/actions/swipe.ts)]
 * ============================================================================
 * - 입력창/에디터/캔버스 및 내부 가로 스크롤 영역(scrollWidth > clientWidth) 위에서는
 *   자동으로 스와이프를 무시해 표·차트 스크롤 충돌을 방지합니다.
 */

export interface SwipeOptions {
	onSwipeLeft?: () => void;
	onSwipeRight?: () => void;
	threshold?: number;
	enabled?: boolean;
}

const BLOCKED_SELECTOR =
	'input, textarea, select, [contenteditable="true"], .ProseMirror, canvas, [data-no-swipe]';

function hasHorizontalScrollableAncestor(target: EventTarget | null, boundary: HTMLElement): boolean {
	let el = target instanceof Element ? target : null;
	while (el && el !== boundary) {
		const style = window.getComputedStyle(el);
		const overflowX = style.overflowX;
		if ((overflowX === 'auto' || overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 4) {
			return true;
		}
		el = el.parentElement;
	}
	return false;
}

export function swipe(node: HTMLElement, initialOptions: SwipeOptions = {}) {
	let opts = initialOptions;
	let tracking = false;
	let startX = 0;
	let startY = 0;
	let lastX = 0;
	let lastY = 0;

	const onTouchStart = (e: TouchEvent) => {
		if (opts.enabled === false || e.touches.length !== 1) return;
		if (e.target instanceof Element && e.target.closest(BLOCKED_SELECTOR)) return;
		if (hasHorizontalScrollableAncestor(e.target, node)) return;

		tracking = true;
		startX = e.touches[0].clientX;
		startY = e.touches[0].clientY;
		lastX = startX;
		lastY = startY;
	};

	const onTouchMove = (e: TouchEvent) => {
		if (!tracking || e.touches.length !== 1) return;
		lastX = e.touches[0].clientX;
		lastY = e.touches[0].clientY;
	};

	const onTouchEnd = () => {
		if (!tracking) return;
		tracking = false;

		const dx = lastX - startX;
		const dy = lastY - startY;
		const threshold = opts.threshold ?? 56;

		if (Math.abs(dx) < threshold) return;
		if (Math.abs(dx) < Math.abs(dy) * 1.5) return;

		if (dx < 0) {
			opts.onSwipeLeft?.();
		} else {
			opts.onSwipeRight?.();
		}
	};

	const onTouchCancel = () => {
		tracking = false;
	};

	node.addEventListener('touchstart', onTouchStart, { passive: true });
	node.addEventListener('touchmove', onTouchMove, { passive: true });
	node.addEventListener('touchend', onTouchEnd, { passive: true });
	node.addEventListener('touchcancel', onTouchCancel, { passive: true });

	return {
		update(nextOptions: SwipeOptions) {
			opts = nextOptions || {};
		},
		destroy() {
			node.removeEventListener('touchstart', onTouchStart);
			node.removeEventListener('touchmove', onTouchMove);
			node.removeEventListener('touchend', onTouchEnd);
			node.removeEventListener('touchcancel', onTouchCancel);
		}
	};
}
