/**
 * ============================================================================
 * [전역 동영상 플레이어 모달 상태 엔진 (src/lib/runes/videoViewer.svelte.ts)]
 * ============================================================================
 * 게시판 인스턴스, custom/page/, 일반 HTML 페이지 어디서든
 * `videoViewer.open({ url, title })` 한 줄로 데스크탑/모바일/PWA 공통 동영상 모달을 엽니다.
 */

import { buildVideoDownloadUrl, extractVideoTitle } from '$lib/utils/video';

export interface VideoViewerOpenOptions {
	url: string;
	title?: string | null;
	downloadUrl?: string | null;
}

class VideoViewerState {
	isOpen = $state(false);
	url = $state('');
	downloadUrl = $state('');
	title = $state('video.mp4');

	open(options: VideoViewerOpenOptions) {
		const cleanUrl = (options.url || '').trim();
		if (!cleanUrl) return;
		this.url = cleanUrl;
		this.title = extractVideoTitle(cleanUrl, options.title);
		this.downloadUrl = (options.downloadUrl || '').trim() || buildVideoDownloadUrl(cleanUrl);
		this.isOpen = true;
	}

	close() {
		this.isOpen = false;
	}
}

export const videoViewer = new VideoViewerState();
