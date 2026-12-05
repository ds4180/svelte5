/**
 * ============================================================================
 * [동영상 판별 · 다운로드 · PWA 공유 유틸리티 (src/lib/utils/video.ts)]
 * ============================================================================
 * - 데스크탑 / Android / iOS / PWA(Standalone) 환경 모두에서 안전하게 동작하는
 *   동영상 URL 판별, 다운로드 URL 생성, 네이티브 다운로드 및 Web Share API 공유 헬퍼입니다.
 */

import { canUseNativeFileShare, isIosDevice, isStandalonePwa } from '$lib/utils/pdf';

const VIDEO_EXT_RE = /\.(?:mp4|webm|mov|m4v|ogg)(?:[?#].*)?$/i;

export function isVideoAsset(input: {
	url?: string | null;
	mimeType?: string | null;
	filename?: string | null;
	category?: string | null;
}): boolean {
	if ((input.category || '').toLowerCase() === 'video') return true;

	const mime = (input.mimeType || '').toLowerCase().trim();
	if (mime.startsWith('video/')) return true;

	const filename = (input.filename || '').trim();
	if (filename && VIDEO_EXT_RE.test(filename)) return true;

	const rawUrl = (input.url || '').trim();
	if (!rawUrl) return false;
	try {
		const parsed = new URL(rawUrl, typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
		const pathname = decodeURIComponent(parsed.pathname);
		if (VIDEO_EXT_RE.test(pathname)) return true;
		const nameParam = parsed.searchParams.get('name') || parsed.searchParams.get('filename') || '';
		if (nameParam && VIDEO_EXT_RE.test(nameParam)) return true;
	} catch {
		if (VIDEO_EXT_RE.test(rawUrl)) return true;
	}
	return false;
}

export function extractVideoTitle(url: string, fallback?: string | null): string {
	const cleanedFallback = (fallback || '').trim();
	if (cleanedFallback) return cleanedFallback;
	try {
		const parsed = new URL(url, typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
		const paramName = parsed.searchParams.get('name') || parsed.searchParams.get('filename');
		if (paramName) return decodeURIComponent(paramName);
		const seg = parsed.pathname.split('/').filter(Boolean).pop();
		if (seg) return decodeURIComponent(seg);
	} catch {
		// ignore
	}
	return 'video.mp4';
}

export function buildVideoDownloadUrl(rawUrl: string): string {
	if (!rawUrl) return '';
	try {
		const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost';
		const parsed = new URL(rawUrl, origin);
		if (parsed.pathname.includes('/media/serve/') || parsed.pathname.includes('/uploadfile/files')) {
			parsed.searchParams.set('download', '1');
			return rawUrl.startsWith('http://') || rawUrl.startsWith('https://')
				? parsed.toString()
				: `${parsed.pathname}${parsed.search}${parsed.hash}`;
		}
	} catch {
		// ignore
	}
	return rawUrl;
}

/**
 * <a> 태그(및 Tiptap이 생성한 동일 문단 형제 요소)에서 동영상 링크 여부와 파일명을 추론합니다.
 */
export function resolveVideoFromAnchor(anchor: HTMLAnchorElement): {
	isVideo: boolean;
	isDownload: boolean;
	url: string;
	title: string;
	downloadUrl?: string;
} | null {
	if (anchor.dataset.videoNative === 'true') return null;

	const explicitUrl = (anchor.dataset.videoPreview || '').trim();
	const href = (anchor.getAttribute('href') || '').trim();
	const url = explicitUrl || href;
	if (!url || url.startsWith('#') || url.startsWith('javascript:')) return null;

	const downloadAttr = (anchor.getAttribute('download') || '').trim();
	const isDownload = anchor.hasAttribute('download') || anchor.dataset.videoAction === 'download';
	const textLabel = (
		anchor.dataset.videoTitle ||
		downloadAttr ||
		anchor.textContent ||
		anchor.getAttribute('title') ||
		''
	).trim();

	if (explicitUrl || isVideoAsset({ url, filename: textLabel })) {
		return {
			isVideo: true,
			isDownload,
			url,
			title: extractVideoTitle(url, textLabel || undefined),
			downloadUrl: anchor.dataset.videoDownload || undefined
		};
	}

	const isMediaServeUrl = url.includes('/media/serve/') || url.includes('/uploads/');
	if (isMediaServeUrl) {
		const block = anchor.closest('p, li, div, td');
		if (block) {
			const siblingDownload = block.querySelector<HTMLAnchorElement>('a[download]');
			const siblingDownloadName = (siblingDownload?.getAttribute('download') || '').trim();
			if (siblingDownloadName && isVideoAsset({ filename: siblingDownloadName })) {
				return {
					isVideo: true,
					isDownload,
					url,
					title: extractVideoTitle(url, siblingDownloadName),
					downloadUrl: anchor.dataset.videoDownload || undefined
				};
			}

			const siblingStrong = block.querySelector('strong, b');
			const strongText = (siblingStrong?.textContent || '').trim();
			if (strongText && isVideoAsset({ filename: strongText })) {
				return {
					isVideo: true,
					isDownload,
					url,
					title: extractVideoTitle(url, strongText),
					downloadUrl: anchor.dataset.videoDownload || undefined
				};
			}
		}
	}

	return null;
}

export async function shareVideoFile(url: string, title?: string | null): Promise<boolean> {
	if (!canUseNativeFileShare()) return false;
	const fileName = extractVideoTitle(url, title);

	const res = await fetch(url, { credentials: 'include' });
	if (!res.ok) {
		throw new Error(`동영상 파일을 불러올 수 없습니다 (HTTP ${res.status})`);
	}
	const blob = await res.blob();
	const mime = blob.type || 'video/mp4';
	const file = new File([blob], fileName, { type: mime });

	if (!navigator.canShare({ files: [file] })) {
		return false;
	}

	try {
		await navigator.share({
			title: fileName,
			files: [file]
		});
		return true;
	} catch (err) {
		if (err instanceof DOMException && err.name === 'AbortError') {
			return true;
		}
		throw err;
	}
}

export async function downloadVideoFile(
	url: string,
	title?: string | null,
	options?: { downloadUrl?: string; preferShareOnIos?: boolean }
): Promise<void> {
	const fileName = extractVideoTitle(url, title);
	const targetDownloadUrl = options?.downloadUrl || buildVideoDownloadUrl(url);
	const standalone = isStandalonePwa();

	if (options?.preferShareOnIos !== false && isIosDevice() && standalone && canUseNativeFileShare()) {
		try {
			const shared = await shareVideoFile(url, fileName);
			if (shared) return;
		} catch {
			// 폴백으로 진행
		}
	}

	if (!standalone && targetDownloadUrl.includes('download=1') && !isIosDevice()) {
		const link = document.createElement('a');
		link.href = targetDownloadUrl;
		link.download = fileName;
		link.rel = 'noopener noreferrer';
		document.body.appendChild(link);
		link.click();
		link.remove();
		return;
	}

	const res = await fetch(targetDownloadUrl, { credentials: 'include' });
	if (!res.ok) {
		throw new Error(`동영상 다운로드 실패 (HTTP ${res.status})`);
	}
	const blob = await res.blob();
	const objectUrl = URL.createObjectURL(blob);
	try {
		const link = document.createElement('a');
		link.href = objectUrl;
		link.download = fileName;
		link.rel = 'noopener noreferrer';
		document.body.appendChild(link);
		link.click();
		link.remove();
	} finally {
		setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000);
	}
}
