/**
 * ============================================================================
 * [텍스트 파일 판별 · 인코딩 자동 복원 · 범용 PWA 안전 다운로드 (src/lib/utils/textFile.ts)]
 * ============================================================================
 * - .txt / .csv / .md / .log / .json 파일의 UTF-8 및 구형 Windows CP949(EUC-KR) 자동 디코딩
 * - 모든 일반 첨부파일의 데스크탑 · 모바일 · PWA 안전 다운로드(?download=1 / Blob / 공유 시트)
 */

import { buildPdfDownloadUrl, canUseNativeFileShare, isIosDevice, isStandalonePwa } from '$lib/utils/pdf';

const TEXT_EXT_RE = /\.(?:txt|csv|md|log|json)(?:[?#].*)?$/i;

export function isTextAsset(input: {
	url?: string | null;
	mimeType?: string | null;
	filename?: string | null;
}): boolean {
	const mime = (input.mimeType || '').toLowerCase().trim();
	if (mime.startsWith('text/plain') || mime.startsWith('text/csv') || mime.startsWith('text/markdown')) {
		return true;
	}

	const filename = (input.filename || '').trim();
	if (filename && TEXT_EXT_RE.test(filename)) return true;

	const rawUrl = (input.url || '').trim();
	if (!rawUrl) return false;
	try {
		const parsed = new URL(rawUrl, typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
		const pathname = decodeURIComponent(parsed.pathname);
		if (TEXT_EXT_RE.test(pathname)) return true;
		const nameParam = parsed.searchParams.get('name') || parsed.searchParams.get('filename') || '';
		if (nameParam && TEXT_EXT_RE.test(nameParam)) return true;
	} catch {
		if (TEXT_EXT_RE.test(rawUrl)) return true;
	}
	return false;
}

export function extractGenericFileTitle(url: string, fallback?: string | null): string {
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
	return 'file.txt';
}

export function buildMediaDownloadUrl(rawUrl: string): string {
	return buildPdfDownloadUrl(rawUrl);
}

/**
 * ArrayBuffer를 UTF-8 우선으로 디코딩하고, 실패 시 EUC-KR(CP949)로 자동 폴백합니다.
 * (기존에 업로드된 Windows ANSI 한글 .txt 파일도 깨짐 없이 표시)
 */
export function decodeTextBuffer(buffer: ArrayBuffer): { text: string; encoding: string } {
	// UTF-8 BOM 제거 포함 엄격 검증
	try {
		const text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
		return { text: text.replace(/^\uFEFF/, ''), encoding: 'UTF-8' };
	} catch {
		// Windows CP949 / EUC-KR 폴백
		try {
			const text = new TextDecoder('euc-kr').decode(buffer);
			return { text, encoding: 'EUC-KR (CP949)' };
		} catch {
			const text = new TextDecoder('utf-8').decode(buffer);
			return { text, encoding: 'UTF-8 (lossy)' };
		}
	}
}

/**
 * <a> 태그(및 Tiptap이 생성한 동일 문단 형제 요소)에서 텍스트 파일 링크 여부를 판별합니다.
 */
export function resolveTextFromAnchor(anchor: HTMLAnchorElement): {
	isText: boolean;
	isDownload: boolean;
	url: string;
	title: string;
	downloadUrl?: string;
} | null {
	if (anchor.dataset.textNative === 'true') return null;

	const explicitUrl = (anchor.dataset.textPreview || '').trim();
	const href = (anchor.getAttribute('href') || '').trim();
	const url = explicitUrl || href;
	if (!url || url.startsWith('#') || url.startsWith('javascript:')) return null;

	const downloadAttr = (anchor.getAttribute('download') || '').trim();
	const isDownload = anchor.hasAttribute('download') || anchor.dataset.textAction === 'download';
	const textLabel = (
		anchor.dataset.textTitle ||
		downloadAttr ||
		anchor.textContent ||
		anchor.getAttribute('title') ||
		''
	).trim();

	if (explicitUrl || isTextAsset({ url, filename: textLabel })) {
		return {
			isText: true,
			isDownload,
			url,
			title: extractGenericFileTitle(url, textLabel || undefined),
			downloadUrl: anchor.dataset.textDownload || undefined
		};
	}

	const isMediaServeUrl = url.includes('/media/serve/') || url.includes('/uploads/');
	if (isMediaServeUrl) {
		const block = anchor.closest('p, li, div, td');
		if (block) {
			const siblingDownload = block.querySelector<HTMLAnchorElement>('a[download]');
			const siblingDownloadName = (siblingDownload?.getAttribute('download') || '').trim();
			if (siblingDownloadName && isTextAsset({ filename: siblingDownloadName })) {
				return {
					isText: true,
					isDownload,
					url,
					title: extractGenericFileTitle(url, siblingDownloadName),
					downloadUrl: anchor.dataset.textDownload || undefined
				};
			}

			const siblingStrong = block.querySelector('strong, b');
			const strongText = (siblingStrong?.textContent || '').trim();
			if (strongText && isTextAsset({ filename: strongText })) {
				return {
					isText: true,
					isDownload,
					url,
					title: extractGenericFileTitle(url, strongText),
					downloadUrl: anchor.dataset.textDownload || undefined
				};
			}
		}
	}

	return null;
}

export async function shareGenericMediaFile(url: string, title?: string | null): Promise<boolean> {
	if (!canUseNativeFileShare()) return false;
	const fileName = extractGenericFileTitle(url, title);

	const res = await fetch(url, { credentials: 'include' });
	if (!res.ok) {
		throw new Error(`파일을 불러올 수 없습니다 (HTTP ${res.status})`);
	}
	const blob = await res.blob();
	const file = new File([blob], fileName, { type: blob.type || 'application/octet-stream' });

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

/**
 * 모든 일반 미디어 파일(.txt, .csv, .hwp, .docx, .xlsx, .zip 등)용 통합 다운로드
 * - /media/serve/ 경로에 ?download=1을 자동 부여하여 서버가 Content-Disposition: attachment 로 응답
 * - PWA Standalone에서는 새 창 이탈을 막기 위해 iOS 공유 시트 또는 Blob 다운로드 사용
 */
export async function downloadGenericMediaFile(
	url: string,
	title?: string | null,
	options?: { downloadUrl?: string; preferShareOnIos?: boolean }
): Promise<void> {
	const fileName = extractGenericFileTitle(url, title);
	const targetDownloadUrl = buildMediaDownloadUrl(options?.downloadUrl || url);
	const standalone = isStandalonePwa();

	if (options?.preferShareOnIos !== false && isIosDevice() && standalone && canUseNativeFileShare()) {
		try {
			const shared = await shareGenericMediaFile(targetDownloadUrl, fileName);
			if (shared) return;
		} catch {
			// 폴백으로 일반 다운로드 진행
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
		throw new Error(`파일 다운로드 실패 (HTTP ${res.status})`);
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
