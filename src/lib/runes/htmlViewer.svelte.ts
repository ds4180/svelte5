/**
 * ============================================================================
 * [전역 HTML 문서 미리보기 모달 상태 엔진 (src/lib/runes/htmlViewer.svelte.ts)]
 * ============================================================================
 */

import { buildMediaDownloadUrl, extractGenericFileTitle } from '$lib/utils/textFile';

export interface HtmlViewerOpenOptions {
	url: string;
	title?: string | null;
	downloadUrl?: string | null;
}

class HtmlViewerState {
	isOpen = $state(false);
	url = $state('');
	downloadUrl = $state('');
	title = $state('document.html');

	open(options: HtmlViewerOpenOptions) {
		const cleanUrl = (options.url || '').trim();
		if (!cleanUrl) return;
		this.url = cleanUrl;
		this.title = extractGenericFileTitle(cleanUrl, options.title || 'document.html');
		this.downloadUrl = buildMediaDownloadUrl(options.downloadUrl || cleanUrl);
		this.isOpen = true;
	}

	close() {
		this.isOpen = false;
	}
}

export const htmlViewer = new HtmlViewerState();
