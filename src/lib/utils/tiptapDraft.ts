/**
 * ============================================================================
 * [Tiptap 에디터 자동 임시저장 (localStorage) 유틸 (src/lib/utils/tiptapDraft.ts)]
 * ============================================================================
 */
import { browser } from '$app/environment';

export interface TiptapDraftPayload {
	html: string;
	savedAt: string;
}

const PREFIX = 'tiptap_draft:';

export function loadTiptapDraft(draftKey: string): TiptapDraftPayload | null {
	if (!browser || !draftKey) return null;
	try {
		const raw = localStorage.getItem(PREFIX + draftKey);
		if (!raw) return null;
		const parsed = JSON.parse(raw);
		if (parsed && typeof parsed.html === 'string' && parsed.html.trim().length > 0) {
			return {
				html: parsed.html,
				savedAt: String(parsed.savedAt || '')
			};
		}
		return null;
	} catch {
		return null;
	}
}

export function saveTiptapDraft(draftKey: string, html: string): string | null {
	if (!browser || !draftKey) return null;
	const cleaned = (html || '').trim();
	if (!cleaned || cleaned === '<p></p>') {
		clearTiptapDraft(draftKey);
		return null;
	}
	const savedAt = new Date().toISOString();
	try {
		localStorage.setItem(PREFIX + draftKey, JSON.stringify({ html, savedAt }));
		return savedAt;
	} catch {
		return null;
	}
}

export function clearTiptapDraft(draftKey: string): void {
	if (!browser || !draftKey) return;
	try {
		localStorage.removeItem(PREFIX + draftKey);
	} catch {
		// ignore
	}
}
