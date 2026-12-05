/**
 * ============================================================================
 * [PDF 판별 · 다운로드 · PWA 공유 유틸리티 (src/lib/utils/pdf.ts)]
 * ============================================================================
 * - 데스크탑 / Android / iOS / PWA(Standalone) 환경 모두에서 안전하게 동작하는
 *   PDF URL 판별, 다운로드 URL 생성, 네이티브 다운로드 및 Web Share API 공유 헬퍼입니다.
 */

export function isPdfAsset(input: {
	url?: string | null;
	mimeType?: string | null;
	filename?: string | null;
}): boolean {
	const mime = (input.mimeType || '').toLowerCase().trim();
	if (mime === 'application/pdf' || mime.endsWith('/pdf')) return true;

	const filename = (input.filename || '').toLowerCase().trim();
	if (filename.endsWith('.pdf')) return true;

	const rawUrl = (input.url || '').trim();
	if (!rawUrl) return false;
	try {
		const parsed = new URL(rawUrl, typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
		const pathname = decodeURIComponent(parsed.pathname).toLowerCase();
		if (pathname.endsWith('.pdf')) return true;
		const nameParam = (parsed.searchParams.get('name') || parsed.searchParams.get('filename') || '').toLowerCase();
		if (nameParam.endsWith('.pdf')) return true;
	} catch {
		if (/\.pdf(?:[?#].*)?$/i.test(rawUrl)) return true;
	}
	return false;
}

export function extractPdfTitle(url: string, fallback?: string | null): string {
	const cleanedFallback = (fallback || '').trim();
	if (cleanedFallback) {
		return cleanedFallback.toLowerCase().endsWith('.pdf') ? cleanedFallback : `${cleanedFallback}.pdf`;
	}
	try {
		const parsed = new URL(url, typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
		const paramName = parsed.searchParams.get('name') || parsed.searchParams.get('filename');
		if (paramName) return decodeURIComponent(paramName);
		const seg = parsed.pathname.split('/').filter(Boolean).pop();
		if (seg) {
			const decoded = decodeURIComponent(seg);
			return decoded.toLowerCase().endsWith('.pdf') ? decoded : `${decoded}.pdf`;
		}
	} catch {
		// ignore
	}
	return 'document.pdf';
}

export function buildPdfDownloadUrl(rawUrl: string): string {
	if (!rawUrl) return '';
	try {
		const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost';
		const parsed = new URL(rawUrl, origin);
		// 백엔드 보안 미디어 서빙(/api/media/serve/{id}) 또는 파일 엔드포인트에 download=1 부여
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

export function isStandalonePwa(): boolean {
	if (typeof window === 'undefined') return false;
	return (
		window.matchMedia?.('(display-mode: standalone)').matches ||
		Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone)
	);
}

export function isIosDevice(): boolean {
	if (typeof navigator === 'undefined') return false;
	return (
		/iPad|iPhone|iPod/.test(navigator.userAgent) ||
		(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
	);
}

export function canUseNativeFileShare(): boolean {
	if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return false;
	return typeof navigator.canShare === 'function';
}

/**
 * PDF 공유 (iOS/Android 모바일 PWA에서 '파일에 저장 / 공유 / 프린트' 시트 호출)
 * 성공 시 true, 미지원 시 false 반환 (사용자 취소는 에러 없이 true 처리)
 */
export async function sharePdfFile(url: string, title?: string | null): Promise<boolean> {
	if (!canUseNativeFileShare()) return false;
	const fileName = extractPdfTitle(url, title);

	const res = await fetch(url, { credentials: 'include' });
	if (!res.ok) {
		throw new Error(`PDF 파일을 불러올 수 없습니다 (HTTP ${res.status})`);
	}
	const blob = await res.blob();
	const file = new File([blob], fileName, { type: 'application/pdf' });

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
			return true; // 사용자가 공유 시트를 닫은 경우 정상 종료
		}
		throw err;
	}
}

/**
 * <a> 태그(및 Tiptap이 생성한 동일 문단 형제 요소)에서 PDF 링크 여부와 파일명을 추론합니다.
 * 예: <p>📎 <strong>안내문.pdf</strong> — <a href="/api/media/serve/123" target="_blank">미리보기</a> · <a href="/api/media/serve/123" download="안내문.pdf">다운로드</a></p>
 */
export function resolvePdfFromAnchor(anchor: HTMLAnchorElement): {
	isPdf: boolean;
	isDownload: boolean;
	url: string;
	title: string;
	downloadUrl?: string;
} | null {
	if (anchor.dataset.pdfNative === 'true') return null;

	const explicitUrl = (anchor.dataset.pdfPreview || '').trim();
	const href = (anchor.getAttribute('href') || '').trim();
	const url = explicitUrl || href;
	if (!url || url.startsWith('#') || url.startsWith('javascript:')) return null;

	const downloadAttr = (anchor.getAttribute('download') || '').trim();
	const isDownload = anchor.hasAttribute('download') || anchor.dataset.pdfAction === 'download';
	const textLabel = (anchor.dataset.pdfTitle || downloadAttr || anchor.textContent || anchor.getAttribute('title') || '').trim();

	// 1) 링크 자체(data-pdf-preview / URL / download 속성 / 링크 텍스트)로 PDF 판별
	if (explicitUrl || isPdfAsset({ url, filename: textLabel })) {
		return {
			isPdf: true,
			isDownload,
			url,
			title: extractPdfTitle(url, textLabel || undefined),
			downloadUrl: anchor.dataset.pdfDownload || undefined
		};
	}

	// 2) /media/serve/{id} 처럼 URL에 확장자가 없는 경우, 같은 문단(<p>/<li>/<div>) 내 형제 요소에서 .pdf 파일명 탐색
	const isMediaServeUrl = url.includes('/media/serve/') || url.includes('/uploads/');
	if (isMediaServeUrl) {
		const block = anchor.closest('p, li, div, td');
		if (block) {
			const siblingDownload = block.querySelector<HTMLAnchorElement>('a[download]');
			const siblingDownloadName = (siblingDownload?.getAttribute('download') || '').trim();
			if (siblingDownloadName && isPdfAsset({ filename: siblingDownloadName })) {
				return {
					isPdf: true,
					isDownload,
					url,
					title: extractPdfTitle(url, siblingDownloadName),
					downloadUrl: anchor.dataset.pdfDownload || undefined
				};
			}

			const siblingStrong = block.querySelector('strong, b');
			const strongText = (siblingStrong?.textContent || '').trim();
			if (strongText && isPdfAsset({ filename: strongText })) {
				return {
					isPdf: true,
					isDownload,
					url,
					title: extractPdfTitle(url, strongText),
					downloadUrl: anchor.dataset.pdfDownload || undefined
				};
			}
		}
	}

	return null;
}

/**
 * 데스크탑 · 모바일 · PWA 통합 PDF 다운로드
 * - iOS PWA에서는 공유 시트(파일에 저장) 우선 시도 후 폴백
 * - Android PWA(Standalone)에서는 새 창/커스텀 탭이 뜨지 않도록 Blob 다운로드 사용
 * - 일반 데스크탑/모바일 웹은 Content-Disposition: attachment 또는 Blob 다운로드 수행
 */
export async function downloadPdfFile(
	url: string,
	title?: string | null,
	options?: { downloadUrl?: string; preferShareOnIos?: boolean }
): Promise<void> {
	const fileName = extractPdfTitle(url, title);
	const targetDownloadUrl = options?.downloadUrl || buildPdfDownloadUrl(url);
	const standalone = isStandalonePwa();

	// iOS PWA Standalone 모드에서는 직접 다운로드보다 Web Share API('파일에 저장')가 가장 안전함
	if (options?.preferShareOnIos !== false && isIosDevice() && standalone && canUseNativeFileShare()) {
		try {
			const shared = await sharePdfFile(url, fileName);
			if (shared) return;
		} catch {
			// 폴백으로 일반 다운로드 시도
		}
	}

	// 일반 데스크탑 / 모바일 브라우저(비-PWA)에서는 서버 attachment 직통 다운로드 사용 (메모리 절약)
	// 💡 PWA Standalone에서는 <a href="..."> 네비게이션이 외부 브라우저/커스텀 탭 새 창을 띄울 수 있으므로 아래 Blob 경로 사용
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

	// PWA Standalone / 정적 PDF / iOS 폴백: credentials 포함 fetch -> Blob URL 다운로드 (새 창 이탈 원천 차단)
	const res = await fetch(targetDownloadUrl, { credentials: 'include' });
	if (!res.ok) {
		throw new Error(`PDF 다운로드 실패 (HTTP ${res.status})`);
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
