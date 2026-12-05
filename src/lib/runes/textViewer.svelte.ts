/**
 * ============================================================================
 * [전역 텍스트 파일 미리보기 모달 상태 엔진 (src/lib/runes/textViewer.svelte.ts)]
 * ============================================================================
 */

import { buildMediaDownloadUrl, extractGenericFileTitle } from '$lib/utils/textFile';

export interface TextViewerOpenOptions {
	url: string;
	title?: string | null;
	downloadUrl?: string | null;
}

class TextViewerState {
	isOpen = $state(false);
	url = $state('');
	downloadUrl = $state('');
	title = $state('document.txt');

	open(options: TextViewerOpenOptions) {
		const cleanUrl = (options.url || '').trim();
		if (!cleanUrl) return;
		this.url = cleanUrl;
		this.title = extractGenericFileTitle(cleanUrl, options.title);
		this.downloadUrl = buildMediaDownloadUrl(options.downloadUrl || cleanUrl);
		this.isOpen = true;
	}

	close() {
		this.isOpen = false;
	}
}

export const textViewer = new TextViewerState();
