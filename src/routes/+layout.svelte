<script lang="ts">
	/**
	 * ============================================================================
	 * [시스템 최상위 기능 사령탑 레이아웃 (True Root Layout)]
	 * ============================================================================
	 * - 요청별 독립 AuthState Context 주입 + 클라이언트 런타임 부트스트랩 위임 + 전역 오버레이 마운트
	 */
	import { onMount, untrack } from 'svelte';
	import { browser } from '$app/environment';
	import { beforeNavigate } from '$app/navigation';
	import { updated } from '$app/state';
	import { createSessionRuntimeController, mountAppRuntime } from '$lib/bootstrap/appBootstrap';
	import { setAuthContext } from '$lib/runes/auth.svelte';
	import Alert from '$lib/components/Alert.svelte';
	import Toast from '$lib/components/Toast.svelte';
	import PdfViewerModal from '$lib/components/PdfViewerModal.svelte';
	import VideoViewerModal from '$lib/components/VideoViewerModal.svelte';
	import TextViewerModal from '$lib/components/TextViewerModal.svelte';
	import HtmlViewerModal from '$lib/components/HtmlViewerModal.svelte';
	import '$lib/icons/register';
	import './layout.css';

	let { data, children } = $props();

	const auth = setAuthContext(untrack(() => data.user));
	const sessionRuntime = createSessionRuntimeController();

	$effect.pre(() => {
		auth.setUser(data.user);
	});

	$effect(() => {
		if (browser) {
			sessionRuntime.sync(auth);
		}
	});

	beforeNavigate(({ willUnload, to }) => {
		if (updated.current && !willUnload && to?.url) {
			location.href = to.url.href;
		}
	});

	onMount(() => mountAppRuntime(auth));
</script>

<svelte:head>
	<meta name="theme-color" content={data.metaTheme?.themeColor || '#0f172a'} />
	<link rel="icon" href={data.metaTheme?.favicon || '/favicon.png'} />
	<link rel="apple-touch-icon" href={data.metaTheme?.appleTouchIcon || '/icons/icon-192.png'} />
</svelte:head>

{#if data.user}
	<Alert positionFilter="top" />
	<Alert positionFilter="bottom" />
	<Alert positionFilter="modal" />
{/if}

<Toast />
<PdfViewerModal />
<VideoViewerModal />
<TextViewerModal />
<HtmlViewerModal />

{@render children()}
