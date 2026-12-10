/**
 * ============================================================================
 * [Tiptap 에디터 순수 유틸 헬퍼 (src/lib/components/tiptap/editorHelpers.ts)]
 * ============================================================================
 */
import { getSecureMediaUrl } from '$lib/config/media';
import { registerPendingPrivateAsset } from '$lib/services/mediaService';

export function escapeEditorHtml(str: unknown): string {
	return String(str || '').replace(
		/[&<>"']/g,
		(ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] ?? ch
	);
}

export function normalizeUploadedAssets(newAssets: any): any[] {
	if (Array.isArray(newAssets)) return newAssets;
	if (Array.isArray(newAssets?.assets)) return newAssets.assets;
	if (Array.isArray(newAssets?.data)) return newAssets.data;
	return newAssets ? [newAssets] : [];
}

export function buildMediaInsertHtml(newAssets: any, publicServerUrl: string): { htmlParts: string[] } {
	const assets = normalizeUploadedAssets(newAssets);
	const htmlParts: string[] = [];

	for (const asset of assets) {
		if (asset?.id) {
			registerPendingPrivateAsset(asset.id);
		}
		const url =
			getSecureMediaUrl(publicServerUrl, asset) ||
			(asset?.id ? `${publicServerUrl.replace(/\/+$/, '')}/media/serve/${asset.id}` : '');
		if (!url) continue;

		const name = asset.original_name || asset.meta_info?.original_name || '첨부파일';
		const safeUrl = escapeEditorHtml(url);
		const safeName = escapeEditorHtml(name);
		const isImage = asset.category === 'image' || /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(name);
		const isPdf = asset.mime_type === 'application/pdf' || /\.pdf$/i.test(name);
		const isVideo =
			asset.category === 'video' ||
			(asset.mime_type || '').startsWith('video/') ||
			/\.(mp4|webm|mov|m4v|ogg)$/i.test(name);
		const isText =
			(asset.mime_type || '').startsWith('text/plain') ||
			(asset.mime_type || '').startsWith('text/csv') ||
			/\.(txt|csv|md|log|json)$/i.test(name);
		const downloadUrl = url.includes('?') ? `${url}&download=1` : `${url}?download=1`;
		const safeDownloadUrl = escapeEditorHtml(downloadUrl);

		if (isImage) {
			htmlParts.push(`<p><img src="${safeUrl}" alt="${safeName}" /></p>`);
		} else if (isPdf) {
			htmlParts.push(
				`<p>📄 <strong>${safeName}</strong> — <a href="${safeUrl}" data-pdf-preview="${safeUrl}" data-pdf-title="${safeName}">미리보기</a> · <a href="${safeDownloadUrl}" download="${safeName}">다운로드</a></p>`
			);
		} else if (isVideo) {
			htmlParts.push(
				`<p>🎬 <strong>${safeName}</strong> — <a href="${safeUrl}" data-video-preview="${safeUrl}" data-video-title="${safeName}">미리보기</a> · <a href="${safeDownloadUrl}" download="${safeName}">다운로드</a></p>`
			);
		} else if (isText) {
			htmlParts.push(
				`<p>📝 <strong>${safeName}</strong> — <a href="${safeUrl}" data-text-preview="${safeUrl}" data-text-title="${safeName}">미리보기</a> · <a href="${safeDownloadUrl}" download="${safeName}">다운로드</a></p>`
			);
		} else {
			htmlParts.push(
				`<p>📎 <strong>${safeName}</strong> — <a href="${safeUrl}" target="_blank" rel="noopener noreferrer">미리보기</a> · <a href="${safeDownloadUrl}" download="${safeName}">다운로드</a></p>`
			);
		}
	}

	return { htmlParts };
}

export function formatHtmlForSource(raw: string): string {
	if (!raw) return '';
	return String(raw)
		.replace(/(<\/(?:p|h[1-6]|div|ul|ol|li|blockquote|pre|table|thead|tbody|tr|details|hr)>)/gi, '$1\n')
		.replace(/\n{3,}/g, '\n\n')
		.trim();
}

export function computeEditorTextStats(rawHtml: string): {
	charsWithSpace: number;
	charsNoSpace: number;
	words: number;
	readMinutes: number;
} {
	const plain = String(rawHtml || '')
		.replace(/<[^>]+>/g, ' ')
		.replace(/&nbsp;/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
	const charsWithSpace = plain.length;
	const charsNoSpace = plain.replace(/\s+/g, '').length;
	const words = plain ? plain.split(/\s+/).length : 0;
	const readMinutes = Math.max(1, Math.ceil(charsNoSpace / 450));
	return { charsWithSpace, charsNoSpace, words, readMinutes };
}

export function replaceAllTextInHtml(
	html: string,
	findText: string,
	replaceText: string
): { nextHtml: string; count: number } {
	if (!findText) return { nextHtml: html, count: 0 };
	let count = 0;
	const escaped = findText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	const re = new RegExp(escaped, 'g');
	const nextHtml = html
		.split(/(<[^>]+>)/g)
		.map((part) => {
			if (part.startsWith('<')) return part;
			const matches = part.match(re);
			if (matches) count += matches.length;
			return part.replace(re, replaceText);
		})
		.join('');
	return { nextHtml, count };
}

export async function copyTextToClipboard(text: string): Promise<void> {
	if (navigator?.clipboard?.writeText) {
		await navigator.clipboard.writeText(text);
		return;
	}
	const ta = document.createElement('textarea');
	ta.value = text;
	ta.style.position = 'fixed';
	ta.style.opacity = '0';
	document.body.appendChild(ta);
	ta.select();
	document.execCommand('copy');
	document.body.removeChild(ta);
}
