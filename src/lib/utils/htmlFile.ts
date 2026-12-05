/**
 * ============================================================================
 * [HTML 첨부파일 판별 유틸리티 (src/lib/utils/htmlFile.ts)]
 * ============================================================================
 * - .html / .htm 첨부파일 및 Tiptap 형제 문단("📎 파일.html — 미리보기 · 다운로드") 자동 판별
 * - SafeHtml에서 PdfCard / VideoCard와 동일하게 Gmail 스타일 카드 + PWA 안전 모달 뷰어로 연동
 */

import { extractGenericFileTitle } from '$lib/utils/textFile';

const HTML_EXT_RE = /\.(?:html|htm)(?:[?#].*)?$/i;

export function isHtmlAsset(input: {
	url?: string | null;
	mimeType?: string | null;
	filename?: string | null;
}): boolean {
	const mime = (input.mimeType || '').toLowerCase().trim();
	if (mime.startsWith('text/html') || mime.startsWith('application/xhtml+xml')) {
		return true;
	}

	const filename = (input.filename || '').trim();
	if (filename && HTML_EXT_RE.test(filename)) return true;

	const rawUrl = (input.url || '').trim();
	if (!rawUrl) return false;
	try {
		const parsed = new URL(
			rawUrl,
			typeof window !== 'undefined' ? window.location.origin : 'http://localhost'
		);
		const pathname = decodeURIComponent(parsed.pathname);
		if (HTML_EXT_RE.test(pathname)) return true;
		const nameParam = parsed.searchParams.get('name') || parsed.searchParams.get('filename') || '';
		if (nameParam && HTML_EXT_RE.test(nameParam)) return true;
	} catch {
		if (HTML_EXT_RE.test(rawUrl)) return true;
	}
	return false;
}

/**
 * <a> 태그(및 Tiptap이 생성한 동일 문단 형제 요소)에서 HTML 첨부파일 링크 여부를 판별합니다.
 */
export function resolveHtmlFromAnchor(anchor: HTMLAnchorElement): {
	isHtml: boolean;
	isDownload: boolean;
	url: string;
	title: string;
	downloadUrl?: string;
} | null {
	if (anchor.dataset.htmlNative === 'true') return null;

	const explicitUrl = (anchor.dataset.htmlPreview || '').trim();
	const href = (anchor.getAttribute('href') || '').trim();
	const url = explicitUrl || href;
	if (!url || url.startsWith('#') || url.startsWith('javascript:')) return null;

	const downloadAttr = (anchor.getAttribute('download') || '').trim();
	const isDownload = anchor.hasAttribute('download') || anchor.dataset.htmlAction === 'download';
	const textLabel = (
		anchor.dataset.htmlTitle ||
		downloadAttr ||
		anchor.textContent ||
		anchor.getAttribute('title') ||
		''
	).trim();

	if (explicitUrl || isHtmlAsset({ url, filename: textLabel })) {
		return {
			isHtml: true,
			isDownload,
			url,
			title: extractGenericFileTitle(url, textLabel || 'document.html'),
			downloadUrl: anchor.dataset.htmlDownload || undefined
		};
	}

	// /media/serve/{id} 처럼 URL에 확장자가 없는 경우, 같은 문단(<p>)의 <strong> 또는 형제 <a download>에서 .html/.htm 판별
	const isMediaServeUrl = url.includes('/media/serve/') || url.includes('/uploads/');
	if (isMediaServeUrl) {
		const block = anchor.closest('p, li, div, td');
		if (block) {
			const strongName = (block.querySelector('strong, b')?.textContent || '').trim();
			const siblingDownloadName = Array.from(block.querySelectorAll('a[download]'))
				.map((a) => (a.getAttribute('download') || '').trim())
				.find((n) => HTML_EXT_RE.test(n));
			const inferredName = HTML_EXT_RE.test(strongName)
				? strongName
				: siblingDownloadName || '';

			if (inferredName) {
				const siblingDownloadHref =
					Array.from(block.querySelectorAll<HTMLAnchorElement>('a[download]'))
						.map((a) => (a.getAttribute('href') || '').trim())
						.find(Boolean) || undefined;
				return {
					isHtml: true,
					isDownload,
					url,
					title: inferredName,
					downloadUrl: anchor.dataset.htmlDownload || siblingDownloadHref
				};
			}
		}
	}

	return null;
}
