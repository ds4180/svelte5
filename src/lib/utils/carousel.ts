/**
 * ============================================================================
 * [모바일 Scroll Snap 캐러셀 공통 유틸 (src/lib/utils/carousel.ts)]
 * ============================================================================
 */

export function getCenteredSlideIndex(el: HTMLElement | null): number {
	if (!el) return 0;
	const children = Array.from(el.children) as HTMLElement[];
	if (!children.length) return 0;
	const center = el.scrollLeft + el.clientWidth / 2;
	let closest = 0;
	let minDiff = Infinity;
	children.forEach((child, idx) => {
		const childCenter = child.offsetLeft + child.offsetWidth / 2;
		const diff = Math.abs(center - childCenter);
		if (diff < minDiff) {
			minDiff = diff;
			closest = idx;
		}
	});
	return closest;
}

export function scrollCarouselTo(el: HTMLElement | null, index: number): void {
	if (!el) return;
	const target = el.children[index] as HTMLElement | undefined;
	target?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
}
