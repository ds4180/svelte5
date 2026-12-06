/**
 * ============================================================================
 * [전역 클라이언트 런타임 부트스트랩 (lib/bootstrap/appBootstrap.ts)]
 * ============================================================================
 * - Root +layout.svelte에서 PWA, WebSocket, Push, Alert, OfflineSync,
 *   Audio Unlocker 생명주기 로직을 분리한 전용 오케스트레이터입니다.
 */

import { goto } from '$app/navigation';
import {
	clearSwUserCache,
	registerServiceWorker,
	syncPushSubscription,
	unsubscribePushOnLogout
} from '$lib/pwa/serviceWorker';
import { alertState } from '$lib/runes/alert.svelte';
import type { AuthState } from '$lib/runes/auth.svelte';
import { offlineSync } from '$lib/runes/offlineSync.svelte';
import { toast } from '$lib/runes/toast.svelte';
import { websocket } from '$lib/runes/websocket.svelte';
import { initAudioUnlocker } from '$lib/utils/sound';

export function createSessionRuntimeController() {
	let wasAuthenticated = false;

	return {
		sync(auth: AuthState): void {
			if (auth.isAuthenticated) {
				wasAuthenticated = true;
				websocket.init();
				syncPushSubscription({ userId: auth.user?.id });
				alertState.init(auth.user?.id);
				alertState.sync();
				return;
			}

			websocket.disconnect();
			alertState.reset();
			if (wasAuthenticated) {
				wasAuthenticated = false;
				unsubscribePushOnLogout();
			}
			offlineSync.clearUserData();
			clearSwUserCache();
		}
	};
}

export function mountAppRuntime(auth: AuthState): () => void {
	initAudioUnlocker();
	alertState.init();
	offlineSync.init();

	const unsubscribeWs = websocket.addMessageListener((msg: Record<string, any>) => {
		if (msg && msg.type === 'new_alert' && auth.isAuthenticated) {
			alertState.handleRealtimeSignal();
		}

		if (msg && msg.type === 'TOAST') {
			const toastType = msg.toast_type || 'info';
			const text = String(msg.message || '');
			if (toastType === 'error') {
				toast.error(text, 5000);
			} else if (toastType === 'warning') {
				toast.warning(text, 5000);
			} else if (toastType === 'success') {
				toast.success(text, 5000);
			} else {
				toast.info(text, 5000);
			}
		}

		if (
			msg &&
			msg.type === 'BIOMETRIC_COOP_REQUEST' &&
			typeof navigator !== 'undefined' &&
			/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) &&
			window.location.pathname !== '/v1/pages/biometric'
		) {
			toast.info('📲 데스크톱에서 중요 문서 지문 승인을 요청했습니다! 승인 화면으로 이동합니다.');
			goto('/v1/pages/biometric');
		}
	});

	const handleVisibilityChange = () => {
		if (document.visibilityState === 'visible' && auth.isAuthenticated) {
			alertState.syncIfStale();
		}
	};
	document.addEventListener('visibilitychange', handleVisibilityChange);

	const alertBackupInterval = setInterval(() => {
		if (
			auth.isAuthenticated &&
			document.visibilityState === 'visible' &&
			websocket.status !== 'connected'
		) {
			alertState.syncIfStale();
		}
	}, 120_000);

	registerServiceWorker();

	return () => {
		unsubscribeWs();
		document.removeEventListener('visibilitychange', handleVisibilityChange);
		clearInterval(alertBackupInterval);
	};
}
