/**
 * ============================================================================
 * [전역 PDF 미리보기 모달 상태 엔진 (src/lib/runes/pdfViewer.svelte.ts)]
 * ============================================================================
 * 게시판 인스턴스, custom/page/, 일반 HTML 페이지 어디서든
 * `pdfViewer.open({ url, title })` 한 줄로 데스크탑/모바일/PWA 공통 PDF 뷰어를 엽니다.
 */

import { buildPdfDownloadUrl, extractPdfTitle } from '$lib/utils/pdf';

export interface PdfViewerOpenOptions {
	url: string;
	title?: string | null;
	downloadUrl?: string | null;
}

class PdfViewerState {
	isOpen = $state(false);
	url = $state('');
	downloadUrl = $state('');
	title = $state('document.pdf');

	open(options: PdfViewerOpenOptions) {
		const cleanUrl = (options.url || '').trim();
		if (!cleanUrl) return;
		this.url = cleanUrl;
		this.title = extractPdfTitle(cleanUrl, options.title);
		this.downloadUrl = (options.downloadUrl || '').trim() || buildPdfDownloadUrl(cleanUrl);
		this.isOpen = true;
	}

	close() {
		this.isOpen = false;
	}
}

export const pdfViewer = new PdfViewerState();
