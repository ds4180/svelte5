<script lang="ts">
	import { onMount, tick, mount, unmount } from 'svelte';
	import '$lib/components/tiptap/tiptap-blocks.css';
	import ImageZoomLightbox from '$lib/components/ImageZoomLightbox.svelte';
	import PdfCard from '$lib/components/PdfCard.svelte';
	import VideoCard from '$lib/components/VideoCard.svelte';
	import HtmlCard from '$lib/components/HtmlCard.svelte';
	import {
		hydrateWidgets,
		interpolateUserVarsInHtml,
		type HydrationHandle
	} from '$lib/widgets/registry';
	import { getAuthContext } from '$lib/runes/auth.svelte';
	import { pdfViewer } from '$lib/runes/pdfViewer.svelte';
	import { videoViewer } from '$lib/runes/videoViewer.svelte';
	import { textViewer } from '$lib/runes/textViewer.svelte';
	import { htmlViewer } from '$lib/runes/htmlViewer.svelte';
	import { toast } from '$lib/runes/toast.svelte';
	import { downloadPdfFile, resolvePdfFromAnchor } from '$lib/utils/pdf';
	import { downloadVideoFile, resolveVideoFromAnchor } from '$lib/utils/video';
	import { downloadGenericMediaFile, resolveTextFromAnchor } from '$lib/utils/textFile';
	import { resolveHtmlFromAnchor } from '$lib/utils/htmlFile';
	import { sanitizeHtml } from '$lib/utils/sanitizeHtml';

	/**
	 * Renders raw HTML only after client mount so malformed CMS/board HTML cannot
	 * trigger browser HTML-parser DOM repair and corrupt Svelte 5 hydration markers.
	 * Also hydrates custom Tiptap nodes (e.g. [data-tiptap-chart]) and supports
	 * responsive lightbox preview when clicking inline images.
	 */
	let {
		html = '',
		class: className = ''
	}: {
		html?: string | null;
		class?: string;
	} = $props();

	let mounted = $state(false);
	let container: HTMLDivElement | undefined = $state();

	let auth: ReturnType<typeof getAuthContext> | null = null;
	try {
		auth = getAuthContext();
	} catch {
		auth = null;
	}

	const safeHtml = $derived(
		mounted ? sanitizeHtml(interpolateUserVarsInHtml(html || '', auth?.user ?? null)) : ''
	);

	type PreviewImage = { src: string; alt: string };
	let previewImages = $state<PreviewImage[]>([]);
	let previewIndex = $state<number>(-1);

	function openImageAt(targetImg: HTMLImageElement) {
		if (!container) return;
		const imgs = Array.from(container.querySelectorAll<HTMLImageElement>('img'))
			.filter(
				(el) =>
					!el.closest('[data-tiptap-slider]') &&
					!el.closest('[data-media-card-host]') &&
					!el.closest('[data-widget]')
			)
			.map((el) => ({
				src: el.currentSrc || el.getAttribute('src') || '',
				alt: el.getAttribute('alt') || '첨부 이미지'
			}))
			.filter((item) => Boolean(item.src));
		if (imgs.length === 0) return;

		const clickedSrc = targetImg.currentSrc || targetImg.getAttribute('src') || '';
		const idx = imgs.findIndex((item) => item.src === clickedSrc);
		previewImages = imgs;
		previewIndex = idx >= 0 ? idx : 0;
	}

	function handleContainerClick(e: MouseEvent) {
		const target = e.target as HTMLElement | null;
		if (!target) return;

		// 📄 PDF 링크 클릭 가로채기 → 데스크탑·모바일·PWA 공통 PDF 모달 미리보기 / PWA 안전 다운로드
		const anchor = target.closest('a') as HTMLAnchorElement | null;
		if (anchor && container?.contains(anchor)) {
			const resolved = resolvePdfFromAnchor(anchor);
			if (resolved?.isPdf) {
				e.preventDefault();
				if (resolved.isDownload) {
					downloadPdfFile(resolved.url, resolved.title, {
						downloadUrl: resolved.downloadUrl
					}).catch((err: any) => {
						toast.error(err?.message || 'PDF 다운로드 중 오류가 발생했습니다.');
					});
				} else {
					pdfViewer.open({
						url: resolved.url,
						title: resolved.title,
						downloadUrl: resolved.downloadUrl
					});
				}
				return;
			}
			const resolvedVideo = resolveVideoFromAnchor(anchor);
			if (resolvedVideo?.isVideo) {
				e.preventDefault();
				if (resolvedVideo.isDownload) {
					downloadVideoFile(resolvedVideo.url, resolvedVideo.title, {
						downloadUrl: resolvedVideo.downloadUrl
					}).catch((err: any) => {
						toast.error(err?.message || '동영상 다운로드 중 오류가 발생했습니다.');
					});
				} else {
					videoViewer.open({
						url: resolvedVideo.url,
						title: resolvedVideo.title,
						downloadUrl: resolvedVideo.downloadUrl
					});
				}
				return;
			}

			// 🌐 HTML(.html/.htm) 링크 가로채기 → PWA 안전 HTML 샌드박스 모달 / 다운로드
			const resolvedHtml = resolveHtmlFromAnchor(anchor);
			if (resolvedHtml?.isHtml) {
				e.preventDefault();
				if (resolvedHtml.isDownload) {
					downloadGenericMediaFile(resolvedHtml.url, resolvedHtml.title, {
						downloadUrl: resolvedHtml.downloadUrl
					}).catch((err: any) => {
						toast.error(err?.message || 'HTML 파일 다운로드 중 오류가 발생했습니다.');
					});
				} else {
					htmlViewer.open({
						url: resolvedHtml.url,
						title: resolvedHtml.title,
						downloadUrl: resolvedHtml.downloadUrl
					});
				}
				return;
			}

			// 📝 텍스트(.txt/.csv/.md/.log) 링크 가로채기 → PWA 안전 텍스트 모달 / 다운로드
			const resolvedText = resolveTextFromAnchor(anchor);
			if (resolvedText?.isText) {
				e.preventDefault();
				if (resolvedText.isDownload) {
					downloadGenericMediaFile(resolvedText.url, resolvedText.title, {
						downloadUrl: resolvedText.downloadUrl
					}).catch((err: any) => {
						toast.error(err?.message || '파일 다운로드 중 오류가 발생했습니다.');
					});
				} else {
					textViewer.open({
						url: resolvedText.url,
						title: resolvedText.title,
						downloadUrl: resolvedText.downloadUrl
					});
				}
				return;
			}

			// 📎 그 외 모든 일반 미디어 다운로드 링크(<a href="/api/media/serve/..." download="...">)에 ?download=1 자동 적용
			const rawHref = (anchor.getAttribute('href') || '').trim();
			if (anchor.hasAttribute('download') && rawHref && (rawHref.includes('/media/serve/') || rawHref.includes('/uploadfile/files'))) {
				e.preventDefault();
				const downloadName = (anchor.getAttribute('download') || anchor.textContent || '').trim();
				downloadGenericMediaFile(rawHref, downloadName || undefined).catch((err: any) => {
					toast.error(err?.message || '파일 다운로드 중 오류가 발생했습니다.');
				});
				return;
			}
		}

		if (target.tagName === 'IMG') {
			// 슬라이더/미디어 카드/동적 위젯 내부 이미지는 자체 뷰어가 처리하므로 SafeHtml 전역 라이트박스 제외
			if (
				target.closest('[data-tiptap-slider]') ||
				target.closest('[data-media-card-host]') ||
				target.closest('[data-widget]')
			) {
				return;
			}
			// 링크로 감싸진 이미지가 아니라면 상세 보기 라이트박스 실행
			if (!target.closest('a')) {
				e.preventDefault();
				openImageAt(target as HTMLImageElement);
			}
		}
	}

	onMount(() => {
		mounted = true;
	});

	$effect(() => {
		if (!mounted || !container) return;
		const currentHtml = safeHtml;
		void currentHtml;

		const mountedComponents: any[] = [];
		let registryHandle: HydrationHandle | null = null;
		let cancelled = false;

		function groupMediaCardTrays(rootEl: HTMLElement) {
			// 📎 Gmail 첨부 트레이 스타일: 연속된 PDF/동영상 카드들을 반응형 가로(flex-wrap) 컨테이너로 자동 그룹화
			const cardHosts = Array.from(rootEl.querySelectorAll<HTMLElement>('[data-media-card-host]'));
			const visitedHosts = new Set<HTMLElement>();
			for (const host of cardHosts) {
				if (visitedHosts.has(host) || !host.parentNode || host.parentElement?.classList.contains('media-card-tray')) {
					continue;
				}
				const group: HTMLElement[] = [host];
				visitedHosts.add(host);

				let cursor: ChildNode | null = host.nextSibling;
				while (cursor) {
					if (cursor.nodeType === Node.TEXT_NODE && !(cursor.textContent || '').trim()) {
						cursor = cursor.nextSibling;
						continue;
					}
					if (
						cursor.nodeType === Node.ELEMENT_NODE &&
						(cursor as HTMLElement).hasAttribute('data-media-card-host')
					) {
						const nextHost = cursor as HTMLElement;
						group.push(nextHost);
						visitedHosts.add(nextHost);
						cursor = nextHost.nextSibling;
						continue;
					}
					break;
				}

				const tray = document.createElement('div');
				tray.className = 'media-card-tray not-prose my-4 flex flex-wrap items-start gap-3';
				host.parentNode.insertBefore(tray, host);
				for (const item of group) {
					item.className = 'w-full sm:w-auto';
					tray.appendChild(item);
				}
			}
		}

		tick().then(() => {
			if (cancelled || !container) return;

			// 본문 내 클릭 가능한 일반 이미지에 확대 커서 및 접근성 힌트 부여 (슬라이더/카드/위젯 내부 제외)
			container.querySelectorAll<HTMLImageElement>('img').forEach((img) => {
				if (
					img.closest('[data-tiptap-slider]') ||
					img.closest('[data-media-card-host]') ||
					img.closest('[data-widget]')
				) {
					return;
				}
				if (!img.closest('a')) {
					img.style.cursor = 'zoom-in';
					if (!img.title) img.title = '클릭하여 크게 보기';
				}
			});

			// 본문 내 전용 PDF 첨부 문단(예: Tiptap이 삽입한 "📎/📄 파일.pdf — 미리보기 · 다운로드")을
			// Gmail 스타일 1페이지 썸네일 카드(PdfCard)로 자동 업그레이드
			container.querySelectorAll<HTMLParagraphElement>('p').forEach((p) => {
				if (p.closest('[data-pdf-embed]')) return;
				const anchors = Array.from(p.querySelectorAll<HTMLAnchorElement>('a'));
				if (anchors.length === 0) return;

				const pdfMatches = anchors
					.map((a) => ({ anchor: a, info: resolvePdfFromAnchor(a) }))
					.filter((item): item is { anchor: HTMLAnchorElement; info: NonNullable<ReturnType<typeof resolvePdfFromAnchor>> } => Boolean(item.info?.isPdf));
				if (pdfMatches.length === 0) return;

				// 일반 본문 서술 문장 안의 인라인 PDF 링크는 유지하고,
				// 에디터가 삽입한 전용 첨부 행(📎 / 📄 아이콘으로 시작하거나 미리보기+다운로드 쌍)만 카드로 변환
				const rawText = (p.textContent || '').trim();
				const hasAttachmentPrefix = /^[📎📄]/.test(rawText);
				const hasPreviewAndDownload =
					pdfMatches.some((m) => !m.info.isDownload) && pdfMatches.some((m) => m.info.isDownload);

				if (!hasAttachmentPrefix && !hasPreviewAndDownload) return;

				const primary = pdfMatches.find((m) => !m.info.isDownload) || pdfMatches[0];
				const downloadMatch = pdfMatches.find((m) => m.info.isDownload);

				const cardHost = document.createElement('div');
				cardHost.setAttribute('data-media-card-host', 'pdf');
				p.replaceWith(cardHost);

				const instance = mount(PdfCard, {
					target: cardHost,
					props: {
						url: primary.info.url,
						title: primary.info.title,
						downloadUrl: downloadMatch?.info.url || primary.info.downloadUrl || ''
					}
				});
				mountedComponents.push(instance);
			});

			// 본문 내 전용 동영상 첨부 문단(예: Tiptap이 삽입한 "📎/🎬 영상.mp4 — 미리보기 · 다운로드")을
			// Gmail 스타일 썸네일 카드(VideoCard)로 자동 업그레이드
			container.querySelectorAll<HTMLParagraphElement>('p').forEach((p) => {
				if (p.closest('[data-video-embed]') || p.closest('[data-pdf-embed]')) return;
				const anchors = Array.from(p.querySelectorAll<HTMLAnchorElement>('a'));
				if (anchors.length === 0) return;

				const videoMatches = anchors
					.map((a) => ({ anchor: a, info: resolveVideoFromAnchor(a) }))
					.filter(
						(item): item is { anchor: HTMLAnchorElement; info: NonNullable<ReturnType<typeof resolveVideoFromAnchor>> } =>
							Boolean(item.info?.isVideo)
					);
				if (videoMatches.length === 0) return;

				const rawText = (p.textContent || '').trim();
				const hasAttachmentPrefix = /^[📎🎬🎥]/.test(rawText);
				const hasPreviewAndDownload =
					videoMatches.some((m) => !m.info.isDownload) && videoMatches.some((m) => m.info.isDownload);

				if (!hasAttachmentPrefix && !hasPreviewAndDownload) return;

				const primary = videoMatches.find((m) => !m.info.isDownload) || videoMatches[0];
				const downloadMatch = videoMatches.find((m) => m.info.isDownload);

				const cardHost = document.createElement('div');
				cardHost.setAttribute('data-media-card-host', 'video');
				p.replaceWith(cardHost);

				const instance = mount(VideoCard, {
					target: cardHost,
					props: {
						url: primary.info.url,
						title: primary.info.title,
						downloadUrl: downloadMatch?.info.url || primary.info.downloadUrl || ''
					}
				});
				mountedComponents.push(instance);
			});

			// 본문 내 전용 HTML 첨부 문단(예: Tiptap이 삽입한 "📎/📄/🌐 파일.html — 미리보기 · 다운로드")을
			// Gmail 스타일 카드(HtmlCard)로 자동 업그레이드 (PdfCard/VideoCard와 동일 트레이에 배치)
			container.querySelectorAll<HTMLParagraphElement>('p').forEach((p) => {
				if (p.closest('[data-html-embed]') || p.closest('[data-pdf-embed]') || p.closest('[data-video-embed]')) return;
				const anchors = Array.from(p.querySelectorAll<HTMLAnchorElement>('a'));
				if (anchors.length === 0) return;

				const htmlMatches = anchors
					.map((a) => ({ anchor: a, info: resolveHtmlFromAnchor(a) }))
					.filter(
						(item): item is { anchor: HTMLAnchorElement; info: NonNullable<ReturnType<typeof resolveHtmlFromAnchor>> } =>
							Boolean(item.info?.isHtml)
					);
				if (htmlMatches.length === 0) return;

				const rawText = (p.textContent || '').trim();
				const hasAttachmentPrefix = /^[📎📄🌐]/.test(rawText);
				const hasPreviewAndDownload =
					htmlMatches.some((m) => !m.info.isDownload) && htmlMatches.some((m) => m.info.isDownload);

				if (!hasAttachmentPrefix && !hasPreviewAndDownload) return;

				const primary = htmlMatches.find((m) => !m.info.isDownload) || htmlMatches[0];
				const downloadMatch = htmlMatches.find((m) => m.info.isDownload);

				const cardHost = document.createElement('div');
				cardHost.setAttribute('data-media-card-host', 'html');
				p.replaceWith(cardHost);

				const instance = mount(HtmlCard, {
					target: cardHost,
					props: {
						url: primary.info.url,
						title: primary.info.title,
						downloadUrl: downloadMatch?.info.url || primary.info.downloadUrl || ''
					}
				});
				mountedComponents.push(instance);
			});

			// 본문 내 PDF / 동영상 / HTML / 텍스트 링크 힌트 부여 및 PWA 새 창 열림 방지(target="_blank" 제거)
			container.querySelectorAll<HTMLAnchorElement>('a').forEach((anchor) => {
				const resolvedPdf = resolvePdfFromAnchor(anchor);
				if (resolvedPdf?.isPdf) {
					if (!resolvedPdf.isDownload) {
						if (anchor.getAttribute('target') === '_blank') {
							anchor.removeAttribute('target');
						}
						if (!anchor.title) anchor.title = '클릭하여 PDF 미리보기';
					}
					return;
				}
				const resolvedVideo = resolveVideoFromAnchor(anchor);
				if (resolvedVideo?.isVideo && !resolvedVideo.isDownload) {
					if (anchor.getAttribute('target') === '_blank') {
						anchor.removeAttribute('target');
					}
					if (!anchor.title) anchor.title = '클릭하여 동영상 재생';
					return;
				}
				const resolvedHtml = resolveHtmlFromAnchor(anchor);
				if (resolvedHtml?.isHtml && !resolvedHtml.isDownload) {
					if (anchor.getAttribute('target') === '_blank') {
						anchor.removeAttribute('target');
					}
					if (!anchor.title) anchor.title = '클릭하여 HTML 문서 미리보기';
					return;
				}
				const resolvedText = resolveTextFromAnchor(anchor);
				if (resolvedText?.isText && !resolvedText.isDownload) {
					if (anchor.getAttribute('target') === '_blank') {
						anchor.removeAttribute('target');
					}
					if (!anchor.title) anchor.title = '클릭하여 텍스트 미리보기';
				}
			});

			// 🧩 동적 위젯 레지스트리 일괄 하이드레이션 (차트 · 슬라이더 · PDF/동영상 임베드 · 실시간 위젯 + 현재 접속자 컨텍스트)
			const currentContainer = container;
			registryHandle = hydrateWidgets(currentContainer, {
				user: auth?.user ?? null,
				onComplete: () => {
					if (!cancelled && currentContainer) {
						groupMediaCardTrays(currentContainer);
					}
				}
			});

			// 동기 변환된 PDF/동영상 카드 트레이 즉시 그룹화
			groupMediaCardTrays(currentContainer);
		});

		return () => {
			cancelled = true;
			registryHandle?.destroy();
			mountedComponents.forEach((inst) => unmount(inst));
		};
	});
</script>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	bind:this={container}
	onclick={handleContainerClick}
	class={className}
	aria-busy={!mounted ? 'true' : undefined}
>
	{#if mounted}
		{@html safeHtml}
	{/if}
</div>

<ImageZoomLightbox
	images={previewImages}
	bind:index={previewIndex}
	ariaLabel="본문 이미지 상세 보기"
/>
