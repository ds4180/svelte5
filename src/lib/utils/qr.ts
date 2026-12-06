/**
 * ============================================================================
 * [전사 공용 QR 코드 생성 · 포맷 빌더 · 디코딩 유틸 (src/lib/utils/qr.ts)]
 * ============================================================================
 * - 100% 셀프호스팅 (qrcode + jsqr npm, 외부 CDN 무의존, 오프라인/PWA 지원)
 * - 어느 도메인(survey, blackbox, dispatch, board, page 등)에서든 직접 import해 재사용할 수 있습니다.
 */

import QRCode from 'qrcode';
import jsQR from 'jsqr';

export type QrErrorCorrectionLevel = 'L' | 'M' | 'Q' | 'H';

export interface QrRenderOptions {
	size?: number;
	margin?: number;
	errorCorrectionLevel?: QrErrorCorrectionLevel;
	fgColor?: string;
	bgColor?: string;
	centerText?: string;
	centerBgColor?: string;
	centerTextColor?: string;
}

export interface WifiPayloadInput {
	ssid: string;
	password?: string;
	encryption?: 'WPA' | 'WEP' | 'nopass';
	hidden?: boolean;
}

export interface VCardPayloadInput {
	name: string;
	org?: string;
	title?: string;
	phone?: string;
	email?: string;
	url?: string;
	note?: string;
}

export interface ScannedQrMeta {
	kind: 'INTERNAL_ROUTE' | 'URL' | 'WIFI' | 'VCARD' | 'TEL' | 'SMS' | 'MAILTO' | 'GEO' | 'TEXT';
	label: string;
	raw: string;
	internalPath?: string;
	summary?: string;
}

function escapeWifiField(val: string): string {
	return val.replace(/([\\;,:"])/g, '\\$1');
}

export function buildUrlPayload(rawUrl: string, origin = ''): string {
	const trimmed = (rawUrl || '').trim();
	if (!trimmed) return '';
	if (trimmed.startsWith('/')) {
		return origin ? `${origin.replace(/\/$/, '')}${trimmed}` : trimmed;
	}
	if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
		return trimmed;
	}
	return `https://${trimmed}`;
}

export function buildWifiPayload(input: WifiPayloadInput): string {
	const ssid = escapeWifiField((input.ssid || '').trim());
	if (!ssid) return '';
	const enc = input.encryption || 'WPA';
	const pwd = enc === 'nopass' ? '' : escapeWifiField(input.password || '');
	const hidden = input.hidden ? 'H:true;' : '';
	return `WIFI:T:${enc};S:${ssid};P:${pwd};${hidden};`;
}

export function buildVCardPayload(input: VCardPayloadInput): string {
	const name = (input.name || '').trim();
	if (!name) return '';
	const lines = ['BEGIN:VCARD', 'VERSION:3.0', `FN:${name}`, `N:${name};;;;`];
	if (input.org?.trim()) lines.push(`ORG:${input.org.trim()}`);
	if (input.title?.trim()) lines.push(`TITLE:${input.title.trim()}`);
	if (input.phone?.trim()) lines.push(`TEL;TYPE=CELL:${input.phone.trim()}`);
	if (input.email?.trim()) lines.push(`EMAIL:${input.email.trim()}`);
	if (input.url?.trim()) lines.push(`URL:${input.url.trim()}`);
	if (input.note?.trim()) lines.push(`NOTE:${input.note.trim()}`);
	lines.push('END:VCARD');
	return lines.join('\n');
}

export function buildTelPayload(phone: string): string {
	const clean = (phone || '').trim();
	return clean ? `tel:${clean}` : '';
}

export function buildSmsPayload(phone: string, body = ''): string {
	const clean = (phone || '').trim();
	if (!clean) return '';
	const msg = body.trim();
	return msg ? `sms:${clean}?body=${encodeURIComponent(msg)}` : `sms:${clean}`;
}

export function buildEmailPayload(to: string, subject = '', body = ''): string {
	const clean = (to || '').trim();
	if (!clean) return '';
	const params = new URLSearchParams();
	if (subject.trim()) params.set('subject', subject.trim());
	if (body.trim()) params.set('body', body.trim());
	const qs = params.toString();
	return qs ? `mailto:${clean}?${qs}` : `mailto:${clean}`;
}

export function buildGeoPayload(lat: string | number, lng: string | number, label = ''): string {
	const latStr = String(lat ?? '').trim();
	const lngStr = String(lng ?? '').trim();
	if (!latStr || !lngStr) return '';
	const q = label.trim() ? `?q=${encodeURIComponent(`${latStr},${lngStr}(${label.trim()})`)}` : '';
	return `geo:${latStr},${lngStr}${q}`;
}

export async function renderQrToCanvas(
	canvas: HTMLCanvasElement,
	text: string,
	options: QrRenderOptions = {}
): Promise<void> {
	const size = options.size ?? 240;
	const margin = options.margin ?? 2;
	const hasCenterBadge = Boolean(options.centerText && options.centerText.trim());
	// 중앙 배지가 있을 때는 스캔 안정성을 위해 최소 Q/H 복원등급 자동 보장
	const ecc: QrErrorCorrectionLevel = hasCenterBadge
		? options.errorCorrectionLevel === 'H'
			? 'H'
			: 'Q'
		: options.errorCorrectionLevel || 'M';

	await QRCode.toCanvas(canvas, text, {
		width: size,
		margin,
		errorCorrectionLevel: ecc,
		color: {
			dark: options.fgColor || '#0f172a',
			light: options.bgColor || '#ffffff'
		}
	});

	if (hasCenterBadge) {
		const ctx = canvas.getContext('2d');
		if (ctx) {
			const badgeText = options.centerText!.trim().slice(0, 10);
			const boxH = Math.max(24, Math.round(size * 0.14));
			const fontSize = Math.max(11, Math.round(boxH * 0.56));
			ctx.font = `900 ${fontSize}px "Noto Sans KR", sans-serif`;
			const measured = ctx.measureText(badgeText).width;
			const boxW = Math.min(Math.round(size * 0.44), Math.max(boxH * 1.4, measured + 16));
			const x = (canvas.width - boxW) / 2;
			const y = (canvas.height - boxH) / 2;
			const r = 8;

			ctx.save();
			ctx.fillStyle = options.centerBgColor || '#ffffff';
			ctx.strokeStyle = options.fgColor || '#0f172a';
			ctx.lineWidth = 2;
			ctx.beginPath();
			ctx.moveTo(x + r, y);
			ctx.lineTo(x + boxW - r, y);
			ctx.quadraticCurveTo(x + boxW, y, x + boxW, y + r);
			ctx.lineTo(x + boxW, y + boxH - r);
			ctx.quadraticCurveTo(x + boxW, y + boxH, x + boxW - r, y + boxH);
			ctx.lineTo(x + r, y + boxH);
			ctx.quadraticCurveTo(x, y + boxH, x, y + boxH - r);
			ctx.lineTo(x, y + r);
			ctx.quadraticCurveTo(x, y, x + r, y);
			ctx.closePath();
			ctx.fill();
			ctx.stroke();

			ctx.fillStyle = options.centerTextColor || options.fgColor || '#0f172a';
			ctx.textAlign = 'center';
			ctx.textBaseline = 'middle';
			ctx.fillText(badgeText, canvas.width / 2, canvas.height / 2 + 0.5, boxW - 10);
			ctx.restore();
		}
	}
}

export async function generateQrDataUrl(text: string, options: QrRenderOptions = {}): Promise<string> {
	return QRCode.toDataURL(text, {
		width: options.size ?? 240,
		margin: options.margin ?? 2,
		errorCorrectionLevel: options.errorCorrectionLevel || 'M',
		color: {
			dark: options.fgColor || '#0f172a',
			light: options.bgColor || '#ffffff'
		}
	});
}

export async function generateQrSvg(text: string, options: QrRenderOptions = {}): Promise<string> {
	return QRCode.toString(text, {
		type: 'svg',
		width: options.size ?? 240,
		margin: options.margin ?? 2,
		errorCorrectionLevel: options.errorCorrectionLevel || 'M',
		color: {
			dark: options.fgColor || '#0f172a',
			light: options.bgColor || '#ffffff'
		}
	});
}

export function downloadQrCanvasPng(canvas: HTMLCanvasElement, filename = 'qrcode.png'): void {
	const safeName = filename.endsWith('.png') ? filename : `${filename}.png`;
	const link = document.createElement('a');
	link.download = safeName;
	link.href = canvas.toDataURL('image/png');
	link.click();
}

export function downloadQrSvgFile(svgMarkup: string, filename = 'qrcode.svg'): void {
	const safeName = filename.endsWith('.svg') ? filename : `${filename}.svg`;
	const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
	const url = URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.download = safeName;
	link.href = url;
	link.click();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyQrCanvasToClipboard(canvas: HTMLCanvasElement): Promise<boolean> {
	if (!navigator.clipboard || typeof ClipboardItem === 'undefined') return false;
	const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
	if (!blob) return false;
	await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
	return true;
}

export async function decodeQrFromImageFile(file: File): Promise<string | null> {
	const bitmapUrl = URL.createObjectURL(file);
	try {
		const img = await new Promise<HTMLImageElement>((resolve, reject) => {
			const el = new Image();
			el.onload = () => resolve(el);
			el.onerror = () => reject(new Error('이미지를 불러올 수 없습니다.'));
			el.src = bitmapUrl;
		});

		const maxDim = 1600;
		const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
		const w = Math.max(1, Math.round(img.width * scale));
		const h = Math.max(1, Math.round(img.height * scale));

		const canvas = document.createElement('canvas');
		canvas.width = w;
		canvas.height = h;
		const ctx = canvas.getContext('2d', { willReadFrequently: true });
		if (!ctx) return null;
		ctx.drawImage(img, 0, 0, w, h);
		const imgData = ctx.getImageData(0, 0, w, h);
		const decoded = jsQR(imgData.data, imgData.width, imgData.height, {
			inversionAttempts: 'attemptBoth'
		});
		return decoded?.data || null;
	} finally {
		URL.revokeObjectURL(bitmapUrl);
	}
}

export function classifyScannedPayload(raw: string, currentOrigin = ''): ScannedQrMeta {
	const text = (raw || '').trim();
	if (!text) return { kind: 'TEXT', label: '텍스트', raw: text };

	if (text.startsWith('WIFI:')) {
		const ssidMatch = text.match(/S:([^;]*)/);
		return {
			kind: 'WIFI',
			label: 'Wi-Fi 접속',
			raw: text,
			summary: ssidMatch?.[1] ? `SSID: ${ssidMatch[1]}` : '무선 네트워크 설정'
		};
	}
	if (text.startsWith('BEGIN:VCARD')) {
		const fnMatch = text.match(/FN:([^\r\n]*)/);
		return {
			kind: 'VCARD',
			label: '연락처 (vCard)',
			raw: text,
			summary: fnMatch?.[1] || '연락처 카드'
		};
	}
	if (/^tel:/i.test(text)) {
		return { kind: 'TEL', label: '전화번호', raw: text, summary: text.replace(/^tel:/i, '') };
	}
	if (/^sms:/i.test(text)) {
		return { kind: 'SMS', label: '문자 메시지', raw: text, summary: text.replace(/^sms:/i, '') };
	}
	if (/^mailto:/i.test(text)) {
		return { kind: 'MAILTO', label: '이메일', raw: text, summary: text.replace(/^mailto:/i, '') };
	}
	if (/^geo:/i.test(text)) {
		return { kind: 'GEO', label: '위치 좌표', raw: text, summary: text.replace(/^geo:/i, '') };
	}
	if (text.startsWith('/v1/')) {
		return { kind: 'INTERNAL_ROUTE', label: '사내 페이지', raw: text, internalPath: text };
	}
	if (/^https?:\/\//i.test(text)) {
		try {
			const parsed = new URL(text);
			if (currentOrigin && parsed.origin === currentOrigin && parsed.pathname.startsWith('/v1/')) {
				return {
					kind: 'INTERNAL_ROUTE',
					label: '사내 페이지',
					raw: text,
					internalPath: `${parsed.pathname}${parsed.search}${parsed.hash}`
				};
			}
		} catch {
			// fall through
		}
		return { kind: 'URL', label: '웹 링크', raw: text };
	}

	return { kind: 'TEXT', label: '일반 텍스트', raw: text };
}
