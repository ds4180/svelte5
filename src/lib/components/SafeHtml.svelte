<script lang="ts">
	import { onMount, tick, mount, unmount } from 'svelte';
	import Chart from '$lib/components/Chart.svelte';
	import ImageSlider from '$lib/components/ImageSlider.svelte';
	import { buildChartProps, parseSliderImages } from '$lib/components/tiptap/extensions';
	import '$lib/components/tiptap/tiptap-blocks.css';
	import ImageZoomLightbox from '$lib/components/ImageZoomLightbox.svelte';
	import PdfCard from '$lib/components/PdfCard.svelte';
	import VideoCard from '$lib/components/VideoCard.svelte';
	import { pdfViewer } from '$lib/runes/pdfViewer.svelte';
	import { videoViewer } from '$lib/runes/videoViewer.svelte';
	import { textViewer } from '$lib/runes/textViewer.svelte';
	import { toast } from '$lib/runes/toast.svelte';
	import { downloadPdfFile, resolvePdfFromAnchor } from '$lib/utils/pdf';
	import { downloadVideoFile, resolveVideoFromAnchor } from '$lib/utils/video';
	import { downloadGenericMediaFile, resolveTextFromAnchor } from '$lib/utils/textFile';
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
	const safeHtml = $derived(mounted ? sanitizeHtml(html) : '');

	type PreviewImage = { src: string; alt: string };
	let previewImages = $state<PreviewImage[]>([]);
	let previewIndex = $state<number>(-1);

	function openImageAt(targetImg: HTMLImageElement) {
		if (!container) return;
		const imgs = Array.from(container.querySelectorAll<HTMLImageElement>('img'))
			.filter((el) => !el.closest('[data-tiptap-slider]') && !el.closest('[data-media-card-host]'))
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
			// 슬라이더/미디어 카드 내부 이미지는 자체 뷰어가 처리하므로 SafeHtml 전역 라이트박스 제외
			if (target.closest('[data-tiptap-slider]') || target.closest('[data-media-card-host]')) {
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
		let cancelled = false;

		tick().then(() => {
			if (cancelled || !container) return;

			// 본문 내 클릭 가능한 일반 이미지에 확대 커서 및 접근성 힌트 부여 (슬라이더/카드 내부 제외)
			container.querySelectorAll<HTMLImageElement>('img').forEach((img) => {
				if (img.closest('[data-tiptap-slider]') || img.closest('[data-media-card-host]')) return;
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

			// 본문 내 PDF / 동영상 링크 힌트 부여 및 PWA 새 창 열림 방지(target="_blank" 제거)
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
				const resolvedText = resolveTextFromAnchor(anchor);
				if (resolvedText?.isText && !resolvedText.isDownload) {
					if (anchor.getAttribute('target') === '_blank') {
						anchor.removeAttribute('target');
					}
					if (!anchor.title) anchor.title = '클릭하여 텍스트 미리보기';
				}
			});

			// 본문 내 [data-video-embed] 마커를 재사용 가능한 VideoCard로 하이드레이션
			container.querySelectorAll<HTMLElement>('[data-video-embed]').forEach((el) => {
				const videoUrl = (el.getAttribute('data-video-embed') || '').trim();
				if (!videoUrl) return;
				el.innerHTML = '';
				el.setAttribute('data-media-card-host', 'video');
				const instance = mount(VideoCard, {
					target: el,
					props: {
						url: videoUrl,
						title: el.getAttribute('data-title') || '',
						downloadUrl: el.getAttribute('data-download-url') || '',
						subtitle: el.getAttribute('data-subtitle') || '동영상'
					}
				});
				mountedComponents.push(instance);
			});

			// 본문 내 [data-pdf-embed] 마커를 재사용 가능한 PdfCard로 하이드레이션
			container.querySelectorAll<HTMLElement>('[data-pdf-embed]').forEach((el) => {
				const pdfUrl = (el.getAttribute('data-pdf-embed') || '').trim();
				if (!pdfUrl) return;
				el.innerHTML = '';
				el.setAttribute('data-media-card-host', 'pdf');
				const instance = mount(PdfCard, {
					target: el,
					props: {
						url: pdfUrl,
						title: el.getAttribute('data-title') || '',
						downloadUrl: el.getAttribute('data-download-url') || '',
						subtitle: el.getAttribute('data-subtitle') || 'PDF 문서'
					}
				});
				mountedComponents.push(instance);
			});

			// 📎 Gmail 첨부 트레이 스타일: 연속된 PDF/동영상 카드들을 반응형 가로(flex-wrap) 컨테이너로 자동 그룹화
			const cardHosts = Array.from(container.querySelectorAll<HTMLElement>('[data-media-card-host]'));
			const visitedHosts = new Set<HTMLElement>();
			for (const host of cardHosts) {
				if (visitedHosts.has(host) || !host.parentNode) continue;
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
				tray.className = 'not-prose my-4 flex flex-wrap items-start gap-3';
				host.parentNode.insertBefore(tray, host);
				for (const item of group) {
					item.className = 'w-full sm:w-auto';
					tray.appendChild(item);
				}
			}

			// 본문 내 [data-tiptap-slider] 마커를 반응형 ImageSlider 컴포넌트로 하이드레이션
			container.querySelectorAll<HTMLElement>('[data-tiptap-slider]').forEach((el) => {
				const images = parseSliderImages(el.getAttribute('data-images'));
				if (images.length === 0) return;
				el.innerHTML = '';
				const instance = mount(ImageSlider, {
					target: el,
					props: {
						images,
						title: el.getAttribute('data-title') || '',
						aspect: el.getAttribute('data-aspect') || '16/9',
						autoplay: el.getAttribute('data-autoplay') === 'true',
						intervalMs: Number(el.getAttribute('data-interval') || '4000') || 4000,
						showThumbs: el.getAttribute('data-show-thumbs') !== 'false',
						enableLightbox: true
					}
				});
				mountedComponents.push(instance);
			});

			const chartNodes = container.querySelectorAll<HTMLElement>('[data-tiptap-chart]');
			chartNodes.forEach((el) => {
				el.innerHTML = '';
				const canvasBox = document.createElement('div');
				canvasBox.className = 'tiptap-chart-canvas';
				el.appendChild(canvasBox);

				const instance = mount(Chart, {
					target: canvasBox,
					props: buildChartProps({
						chartType: el.getAttribute('data-chart-type') || 'bar',
						title: el.getAttribute('data-title') || '',
						labels: el.getAttribute('data-labels') || '',
						values: el.getAttribute('data-values') || '',
						datasets: el.getAttribute('data-datasets') || '',
						horizontal: el.getAttribute('data-horizontal') === 'true',
						stacked: el.getAttribute('data-stacked') === 'true',
						showLegend: el.getAttribute('data-show-legend') !== 'false'
					})
				});
				mountedComponents.push(instance);
			});
		});

		return () => {
			cancelled = true;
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
