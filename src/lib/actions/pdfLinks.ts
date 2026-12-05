/**
 * ============================================================================
 * [범용 HTML 컨테이너 PDF 링크 가로채기 액션 (src/lib/actions/pdfLinks.ts)]
 * ============================================================================
 * 일반 Svelte/HTML 페이지의 아무 컨테이너에 `use:pdfLinks`를 부착하면
 * 내부의 PDF 링크 클릭 시 데스크탑·모바일·PWA 공통 `PdfViewerModal` 또는
 * PWA 안전 다운로드를 자동으로 실행합니다.
 */

import { pdfViewer } from '$lib/runes/pdfViewer.svelte';
import { videoViewer } from '$lib/runes/videoViewer.svelte';
import { textViewer } from '$lib/runes/textViewer.svelte';
import { toast } from '$lib/runes/toast.svelte';
import { downloadPdfFile, resolvePdfFromAnchor } from '$lib/utils/pdf';
import { downloadVideoFile, resolveVideoFromAnchor } from '$lib/utils/video';
import { downloadGenericMediaFile, resolveTextFromAnchor } from '$lib/utils/textFile';

export function pdfLinks(node: HTMLElement) {
	function handleClick(e: MouseEvent) {
		const target = e.target as HTMLElement | null;
		const anchor = target?.closest('a') as HTMLAnchorElement | null;
		if (!anchor || !node.contains(anchor)) return;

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
		}
	}

	node.addEventListener('click', handleClick);
	return {
		destroy() {
			node.removeEventListener('click', handleClick);
		}
	};
}
