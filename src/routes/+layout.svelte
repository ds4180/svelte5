<script>
	/**
	 * ============================================================================
	 * [시스템 최상위 기능 사령탑 레이아웃 (True Root Layout)]
	 * ============================================================================
	 * 
	 * 💡 이 파일의 역할:
	 * 화면 디자인은 일체 다루지 않고, 시스템 전체의 기능(인증 격리, 조건부 웹소켓, PWA, 전역 모달)을 전담합니다.
	 * 
	 * 🌟 핵심 보안 강화 (과제 6 적용):
	 * Node.js SSR 시 다른 사용자와 인증 메모리가 섞이는 대참사(Cross-user State Leak)를 막기 위해,
	 * 매 요청마다 1:1 독립된 주머니인 `setAuthContext(data.user)`를 만들어 트리에 안전하게 주입합니다!
	 */
	import { onMount, untrack } from 'svelte';
	import { browser } from '$app/environment';
	import { beforeNavigate, goto } from '$app/navigation';
	import { updated } from '$app/state';
	import {
		registerServiceWorker,
		clearSwUserCache,
		syncPushSubscription,
		unsubscribePushOnLogout
	} from '$lib/pwa/serviceWorker';
	import { setAuthContext } from '$lib/runes/auth.svelte';
	import { alertState } from '$lib/runes/alert.svelte';
	import { toast } from '$lib/runes/toast.svelte';
	import { websocket } from '$lib/runes/websocket.svelte';
	import { offlineSync } from '$lib/runes/offlineSync.svelte';
	import { initAudioUnlocker } from '$lib/utils/sound';
	import Alert from '$lib/components/Alert.svelte';
	import Toast from '$lib/components/Toast.svelte';
	import PdfViewerModal from '$lib/components/PdfViewerModal.svelte';
	import VideoViewerModal from '$lib/components/VideoViewerModal.svelte';
	import TextViewerModal from '$lib/components/TextViewerModal.svelte';
	import HtmlViewerModal from '$lib/components/HtmlViewerModal.svelte';
	import '$lib/icons/register';
	import './layout.css';

	// 📌 상위(+layout.server.ts)에서 건네받은 data 와 자식 화면 children
	let { data, children } = $props();

	// ----------------------------------------------------------------------------
	// [1단계: 요청별 1:1 독립 인증 스코프(Context) 생성 및 주입]
	// ----------------------------------------------------------------------------
	// 서버(SSR)에서 첫 화면을 그릴 때부터 로그인 상태가 즉시 반영되도록 data.user 초기값을 바로 전달합니다.
	// 이렇게 하면 서버 렌더링 시점과 브라우저 하이드레이션 시점 간의 화면 깜빡임(Mismatch)이 100% 사라집니다.
	const auth = setAuthContext(untrack(() => data.user));

	// $effect.pre 로 하위 레이아웃/페이지 마운트 및 $effect 실행보다 먼저 auth 상태를 동기화합니다.
	// (로그인 직후 /login -> /v1 클라이언트 전환 시 하위 레이아웃이 auth.isAuthenticated=false로 오판해 miniappStore.reset() 하는 레이스 차단)
	$effect.pre(() => {
		auth.setUser(data.user);
	});

	// ----------------------------------------------------------------------------
	// [1-1단계: 인증 상태와 1:1 동기화된 실시간 웹소켓 생명주기 제어 ($effect)]
	// ----------------------------------------------------------------------------
	// 💡 onMount 의 일회성 호출 한계를 완벽히 해결:
	// 1. 비로그인 상태로 첫 진입 후 로그인 완료 시 ➔ 실시간 웹소켓 즉시 연결 (새로고침 불필요!)
	// 2. 로그아웃 또는 세션 만료 시 ➔ 웹소켓 즉시 안전 종료 및 재연결 타이머 파기 (소켓 누수 원천 차단!)
	let wasAuthenticated = false;

	$effect(() => {
		if (browser) {
			if (auth.isAuthenticated) {
				wasAuthenticated = true;
				console.log('🌐 [Root Layout] 유저 세션 확인 -> 실시간 웹소켓 채널 연결 (/ws) 및 푸시 구독 1회 동기화');
				websocket.init();
				syncPushSubscription({ userId: auth.user?.id });
				alertState.init(auth.user?.id);
				alertState.sync();
			} else {
				websocket.disconnect();
				alertState.reset();
				// 수동/세션종료 전환 시에만 DB 푸시 구독을 해제 (단순 /login 진입으로 기존 기기 구독을 삭제하지 않음)
				if (wasAuthenticated) {
					wasAuthenticated = false;
					console.log('🔒 [Root Layout] 인증 세션 종료 감지 -> 웹소켓 및 푸시 구독 해제');
					unsubscribePushOnLogout();
				}
			}
		}
	});

	// ----------------------------------------------------------------------------
	// [1-2단계: 비로그인/로그아웃 상태 → 기기에 남은 사용자 데이터 정리]
	// ----------------------------------------------------------------------------
	// 공용 기기에서 이전 사용자의 오프라인 캐시(GET 응답, 우체통, SW 페이지 캐시)가 노출되지 않도록 비웁니다.
	$effect(() => {
		if (browser && !auth.isAuthenticated) {
			offlineSync.clearUserData();
			clearSwUserCache();
		}
	});

	// ----------------------------------------------------------------------------
	// [1-3단계: 새 버전 배포 감지 → 다음 페이지 이동 시 전체 새로고침 (SvelteKit 공식 패턴)]
	// ----------------------------------------------------------------------------
	// kit.version.pollInterval 로 서버의 새 빌드를 감지하면, 구버전 청크 로드 실패를 예방하기 위해
	// 클라이언트 라우팅 대신 전체 페이지 이동을 수행합니다.
	beforeNavigate(({ willUnload, to }) => {
		if (updated.current && !willUnload && to?.url) {
			location.href = to.url.href;
		}
	});

	// ----------------------------------------------------------------------------
	// [2단계: 브라우저 환경 마운트 후 전역 알림 및 PWA 인프라 기동]
	// ----------------------------------------------------------------------------
	onMount(() => {
		// [2-0] 🔓 첫 터치/클릭 시 오디오 · TTS · 진동 자동재생 차단(Autoplay Policy)을 즉시 해제하는 전역 데몬 가동
		initAudioUnlocker();

		// [2-1] 전역 알림(토스트/모달) 엔진 및 오프라인 우체통(Outbox) 동기화 엔진 초기화
		alertState.init();
		offlineSync.init();

		// [2-2] 🌐 실시간 WebSocket 시스템 토스트 및 사내 알림 리스너 장착
		const unsubscribeWs = websocket.addMessageListener((msg) => {
			if (msg && msg.type === 'new_alert' && auth.isAuthenticated) {
				alertState.handleRealtimeSignal();
			}

			if (msg && msg.type === 'TOAST') {
				const toastType = msg.toast_type || 'info';
				const text = msg.message || '';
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

			// 📱 모바일 PWA 앱이 다른 화면(/v1 등)에 열려 있을 때 데스크톱 지문 승인 요청이 오면 즉시 시험 센터 모달로 이동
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

		// [2-3] 탭 복귀 시 stale 알림 재동기화 + WS 단절 시에만 저빈도 백업 폴링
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

		// [2-4] PWA 서비스 워커 등록 (운영: /service-worker.js 등록, dev: 기존 SW 정리)
		registerServiceWorker();

		return () => {
			unsubscribeWs();
			document.removeEventListener('visibilitychange', handleVisibilityChange);
			clearInterval(alertBackupInterval);
		};
	});
</script>

<svelte:head>
	<!-- 🎨 도메인(dev/prod)별 동적 PWA 및 브라우저 테마/아이콘 -->
	<meta name="theme-color" content={data.metaTheme?.themeColor || '#0f172a'} />
	<link rel="icon" href={data.metaTheme?.favicon || '/favicon.png'} />
	<link rel="apple-touch-icon" href={data.metaTheme?.appleTouchIcon || '/icons/icon-192.png'} />
</svelte:head>

<!-- 🔔 사내 업무 소통/공지 알림 레이어 (로그인한 임직원에게만 노출) -->
<!-- 💡 비로그인 손님이나 로그인 화면에서는 사내 배차 공지나 업무 지시가 뜨지 않도록 완벽 격리합니다. -->
{#if data.user}
	<Alert positionFilter="top" />
	<Alert positionFilter="bottom" />
	<Alert positionFilter="modal" />
{/if}

<!-- 🍞 시스템 기본 알림 레이어 (우측 하단 API/네트워크 오류 및 작업 피드백) -->
<!-- 💡 로그인 실패 안내("비밀번호 불일치") 등을 띄워야 하므로 전역에서 대기합니다. -->
<Toast />

<!-- 📄 전역 PDF / 🎬 동영상 / 📝 텍스트 / 🌐 HTML 미리보기 & 다운로드 모달 (데스크탑 · 모바일 · PWA 공통) -->
<PdfViewerModal />
<VideoViewerModal />
<TextViewerModal />
<HtmlViewerModal />

<!-- 🎨 하위 시각 디자인 레이아웃((app) 또는 (auth)) 렌더링 -->
{@render children()}
