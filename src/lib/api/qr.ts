/**
 * ============================================================================
 * [단기 시한부/일회용 QR 토큰 + WebAuthn 생체 2FA API (src/lib/api/qr.ts)]
 * ============================================================================
 */

import { startAuthentication } from '@simplewebauthn/browser';
import { fastApi } from '$lib/api';

export interface QrTokenScanRecord {
	user_id: number;
	username: string;
	real_name: string;
	scanned_at: string;
	biometric_verified?: boolean;
	device_category?: string;
}

export interface QrTokenStatus {
	token: string;
	purpose?: string;
	title?: string;
	note?: string;
	next_url?: string;
	issuer_id?: number;
	issuer_name?: string;
	created_at?: string;
	ttl_seconds?: number;
	ttl_remaining: number;
	max_uses: number;
	require_biometric?: boolean;
	use_count: number;
	status: 'ACTIVE' | 'CONSUMED' | 'EXPIRED';
	scans: QrTokenScanRecord[];
	verify_path?: string;
}

export interface QrTokenVerifyResult {
	verified: boolean;
	message: string;
	next_url?: string;
	scanner: QrTokenScanRecord;
	token_status: QrTokenStatus;
}

export const issueQrToken = (payload: {
	purpose: string;
	title: string;
	ttl_seconds: number;
	max_uses: number;
	note?: string;
	require_biometric?: boolean;
	next_url?: string;
}) => fastApi<QrTokenStatus>('POST', '/api/v1/qr/tokens', payload, { offline: false });

export const getQrTokenStatus = (token: string) =>
	fastApi<QrTokenStatus>('GET', `/api/v1/qr/tokens/${encodeURIComponent(token)}`, undefined, {
		offline: false,
		silent: true
	});

export const verifyQrToken = (token: string, biometricProof?: string) =>
	fastApi<QrTokenVerifyResult>(
		'POST',
		`/api/v1/qr/tokens/${encodeURIComponent(token)}/verify`,
		biometricProof ? { biometric_proof: biometricProof } : {},
		{ offline: false }
	);

export const revokeQrToken = (token: string) =>
	fastApi<{ revoked: boolean }>(
		'DELETE',
		`/api/v1/qr/tokens/${encodeURIComponent(token)}`,
		undefined,
		{ offline: false }
	);

/**
 * 🛡️ QR + 지문(Passkey) 2중 승인용 WebAuthn 생체 서명 후 60초 1회용 biometric_proof 발급
 */
export async function requestBiometricProofForQr(detail = 'QR 단기 토큰 지문 2중 승인'): Promise<string> {
	if (typeof window === 'undefined' || !window.PublicKeyCredential) {
		throw new Error('이 브라우저는 지문(Passkey/WebAuthn) 생체 인증을 지원하지 않습니다.');
	}
	const optionsJSON = await fastApi<any>(
		'POST',
		'/api/v1/biometric/authenticate/options',
		{},
		{ offline: false }
	);
	let credential: any;
	try {
		credential = await startAuthentication({ optionsJSON });
	} catch (err: any) {
		const name = String(err?.name || '');
		if (name === 'NotAllowedError') {
			throw new Error(
				'지문(Passkey) 인증이 취소되었거나 현재 기기에 등록된 패스키가 없습니다. (/v1/pages/biometric에서 기기 등록을 확인해 주세요.)'
			);
		}
		if (name === 'SecurityError') {
			throw new Error('보안 도메인(HTTPS) 환경에서만 지문(Passkey) 인증을 사용할 수 있습니다.');
		}
		throw err;
	}
	const res = await fastApi<{ verified?: boolean; biometric_proof?: string }>(
		'POST',
		'/api/v1/biometric/authenticate/verify',
		{
			credential,
			action: 'QR_TOKEN_2FA',
			detail
		},
		{ offline: false }
	);
	if (!res?.verified || !res?.biometric_proof) {
		throw new Error('지문(Passkey) 생체 서명 검증에 실패했습니다.');
	}
	return res.biometric_proof;
}
