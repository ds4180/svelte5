/**
 * ============================================================================
 * [2단계 Pull-to-Refresh 컨트롤러 (src/lib/runes/pullToRefresh.svelte.ts)]
 * ============================================================================
 * - 1단계(Soft Refresh): 임계치 도달 시 페이지 데이터만 부드럽게 갱신
 * - 2단계(Hard Refresh): 깊게 당길 시 캐시 초기화 + 강제 새로고침
 * - 히스테리시스·고무줄 감쇠·입력/모달/가로스크롤 충돌 방지·타이머 정리를 캡슐화합니다.
 */

export type PtrState = 'idle' | 'pulling' | 'ready' | 'hard_ready' | 'refreshing' | 'canceling';

export interface PullToRefreshConfig {
	softThreshold?: number;
	softRelease?: number;
	hardThreshold?: number;
	hardRelease?: number;
	maxDistance?: number;
	deadzone?: number;
	refreshMinMs?: number;
	cancelDurationMs?: number;
	fadeDurationMs?: number;
	isBlocked?: () => boolean;
	onSoftRefresh: () => Promise<void>;
	onHardRefresh: () => Promise<void>;
}

const PTR_BLOCKED_SELECTOR =
	'input, textarea, select, [contenteditable="true"], .ProseMirror, canvas, [data-no-ptr], [role="dialog"], [data-portal-root], .modal-open';

export class PullToRefreshController {
	readonly softThreshold: number;
	readonly softRelease: number;
	readonly hardThreshold: number;
	readonly hardRelease: number;
	readonly maxDistance: number;
	readonly deadzone: number;
	readonly refreshMinMs: number;
	readonly cancelDurationMs: number;
	readonly fadeDurationMs: number;

	distance = $state(0);
	state = $state<PtrState>('idle');
	animating = $state(false);
	tracking = $state(false);

	get progress(): number {
		return Math.min(1, this.distance / this.softThreshold);
	}

	get hardProgress(): number {
		return Math.max(
			0,
			Math.min(1, (this.distance - this.softThreshold) / (this.hardThreshold - this.softThreshold))
		);
	}

	private startX = 0;
	private startY = 0;
	private scrollEl: HTMLElement | null = null;
	private resetTimer: ReturnType<typeof setTimeout> | null = null;
	private readonly config: PullToRefreshConfig;

	constructor(config: PullToRefreshConfig) {
		this.config = config;
		this.softThreshold = config.softThreshold ?? 130;
		this.softRelease = config.softRelease ?? 90;
		this.hardThreshold = config.hardThreshold ?? 230;
		this.hardRelease = config.hardRelease ?? 185;
		this.maxDistance = config.maxDistance ?? 300;
		this.deadzone = config.deadzone ?? 16;
		this.refreshMinMs = config.refreshMinMs ?? 720;
		this.cancelDurationMs = config.cancelDurationMs ?? 1500;
		this.fadeDurationMs = config.fadeDurationMs ?? 1050;
	}

	get wrapperStyle(): string | undefined {
		if (this.distance <= 0 && !this.animating) return undefined;
		const transition = this.tracking
			? 'none'
			: `transform ${this.cancelDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1)`;
		return `transform: translate3d(0, ${this.distance}px, 0); transition: ${transition}; will-change: transform;`;
	}

	private clearResetTimer() {
		if (this.resetTimer) {
			clearTimeout(this.resetTimer);
			this.resetTimer = null;
		}
	}

	private finishAnimation() {
		this.clearResetTimer();
		this.distance = 0;
		this.animating = true;
		this.resetTimer = setTimeout(() => {
			this.state = 'idle';
			this.animating = false;
			this.resetTimer = null;
		}, this.cancelDurationMs);
	}

	private isBlockedTarget(target: EventTarget | null): boolean {
		return target instanceof Element && Boolean(target.closest(PTR_BLOCKED_SELECTOR));
	}

	private handleTouchStart = (e: TouchEvent) => {
		if (!this.scrollEl || this.state === 'refreshing' || e.touches.length !== 1) return;
		if (this.config.isBlocked?.()) return;
		if (this.scrollEl.scrollTop > 2) return;
		if (this.isBlockedTarget(e.target)) return;

		this.clearResetTimer();
		this.animating = false;
		this.tracking = true;
		this.startX = e.touches[0].clientX;
		this.startY = e.touches[0].clientY;
	};

	private handleTouchMove = (e: TouchEvent) => {
		if (!this.tracking || !this.scrollEl || e.touches.length !== 1) return;
		if (this.scrollEl.scrollTop > 2) {
			this.tracking = false;
			if (this.distance > 0) {
				this.state = 'canceling';
				this.finishAnimation();
			} else {
				this.state = 'idle';
			}
			return;
		}

		const dx = e.touches[0].clientX - this.startX;
		const dy = e.touches[0].clientY - this.startY;

		if (dy <= 0) {
			if (this.distance > 0) {
				if (e.cancelable) e.preventDefault();
				this.distance = 0;
				this.state = 'pulling';
			} else {
				this.tracking = false;
				this.state = 'idle';
			}
			return;
		}

		if (this.distance <= this.deadzone && Math.abs(dx) * 1.4 > dy) {
			this.tracking = false;
			if (this.distance > 0) {
				this.state = 'canceling';
				this.finishAnimation();
			} else {
				this.state = 'idle';
			}
			return;
		}

		if (dy < this.deadzone) return;
		if (e.cancelable) e.preventDefault();

		const raw = dy - this.deadzone;
		const damped = Math.min(
			this.maxDistance,
			Math.round(this.maxDistance * (1 - Math.exp(-raw / this.maxDistance)))
		);
		this.distance = damped;

		if (this.state === 'hard_ready') {
			if (damped < this.hardRelease) {
				this.state = damped >= this.softRelease ? 'ready' : 'pulling';
			}
		} else if (this.state === 'ready') {
			if (damped >= this.hardThreshold) {
				this.state = 'hard_ready';
			} else if (damped < this.softRelease) {
				this.state = 'pulling';
			}
		} else {
			if (damped >= this.hardThreshold) {
				this.state = 'hard_ready';
			} else if (damped >= this.softThreshold) {
				this.state = 'ready';
			} else {
				this.state = 'pulling';
			}
		}
	};

	private handleTouchEnd = async () => {
		if (!this.tracking) return;
		this.tracking = false;

		if (this.state === 'hard_ready') {
			this.state = 'refreshing';
			this.distance = 64;
			await this.config.onHardRefresh();
			return;
		}

		if (this.state === 'ready') {
			this.state = 'refreshing';
			this.distance = 60;
			const startedAt = Date.now();
			await this.config.onSoftRefresh();
			const elapsed = Date.now() - startedAt;
			if (elapsed < this.refreshMinMs) {
				await new Promise((r) => setTimeout(r, this.refreshMinMs - elapsed));
			}
			this.finishAnimation();
			return;
		}

		if (this.distance > 0) {
			this.state = 'canceling';
			this.finishAnimation();
		} else {
			this.state = 'idle';
		}
	};

	attach(el: HTMLElement): () => void {
		this.scrollEl = el;
		el.addEventListener('touchstart', this.handleTouchStart, { passive: true });
		el.addEventListener('touchmove', this.handleTouchMove, { passive: false });
		el.addEventListener('touchend', this.handleTouchEnd, { passive: true });
		el.addEventListener('touchcancel', this.handleTouchEnd, { passive: true });

		return () => {
			this.clearResetTimer();
			el.removeEventListener('touchstart', this.handleTouchStart);
			el.removeEventListener('touchmove', this.handleTouchMove);
			el.removeEventListener('touchend', this.handleTouchEnd);
			el.removeEventListener('touchcancel', this.handleTouchEnd);
			if (this.scrollEl === el) {
				this.scrollEl = null;
			}
		};
	}
}
