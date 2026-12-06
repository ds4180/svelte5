<script lang="ts">
	/**
	 * ============================================================================
	 * [단기 시한부 QR 토큰 3대 실전 시나리오 탭 (QrTokenTab.svelte)]
	 * ============================================================================
	 * 1) 태블릿 출석 키오스크: 차고지 비치용 — 1명씩 [출석 확인 요청] -> 1회용 QR -> 완료 후 자동 리셋
	 * 2) PC -> 모바일 화면 이어보기: 데스크톱 화면을 모바일로 넘기고 WebSocket으로 이동 완료 실시간 확인
	 * 3) 지문(Passkey) 2중 승인 · 다중 체크인: 고보안 지문 서명 필수 QR 또는 교육/회의 다중 출석 + 검증기
	 */
	import { onDestroy, onMount } from 'svelte';
	import { browser } from '$app/environment';
	import { goto } from '$app/navigation';
	import Icon from '@iconify/svelte';
	import QrCodeCard from '$lib/components/qr/QrCodeCard.svelte';
	import {
		getQrTokenStatus,
		issueQrToken,
		requestBiometricProofForQr,
		revokeQrToken,
		verifyQrToken,
		type QrTokenScanRecord,
		type QrTokenStatus,
		type QrTokenVerifyResult
	} from '$lib/api/qr';
	import { toast } from '$lib/runes/toast.svelte';
	import { websocket } from '$lib/runes/websocket.svelte';
	import { formatApiError } from '$lib/utils/error';

	interface Props {
		incomingToken?: string;
		autoVerify?: boolean;
	}

	let { incomingToken = '', autoVerify = false }: Props = $props();

	type ScenarioTab = 'kiosk' | 'handoff' | 'approval';
	let scenario = $state<ScenarioTab>('kiosk');

	// ---------------- [1] 태블릿 출석 키오스크 상태 ----------------
	let kioskTtl = $state(60);
	let kioskState = $state<'IDLE' | 'SHOWING_QR' | 'SUCCESS_BANNER'>('IDLE');
	let kioskToken = $state<QrTokenStatus | null>(null);
	let kioskLastAttendee = $state<QrTokenScanRecord | null>(null);
	let kioskAttendees = $state<QrTokenScanRecord[]>([]);
	let kioskBusy = $state(false);
	let kioskResetTimer: ReturnType<typeof setTimeout> | null = null;

	// ---------------- [2] PC -> 모바일 화면 이어보기 (WebSocket Handoff) 상태 ----------------
	let handoffPath = $state('/v1/custom/dispatch');
	let handoffLabel = $state('배차표 확인');
	let handoffToken = $state<QrTokenStatus | null>(null);
	let handoffBusy = $state(false);
	let handoffConfirmed = $state<{
		scannerName: string;
		device: string;
		nextUrl: string;
		at: string;
	} | null>(null);

	// ---------------- [3] 지문(Passkey) 2중 승인 · 다중 체크인 상태 ----------------
	let approvalPreset = $state<'biometric' | 'education'>('biometric');
	let title = $state('차량 열쇠 · 중요 문서 지문 2중 승인');
	let ttlSeconds = $state(180);
	let maxUses = $state(1);
	let requireBiometric = $state(true);
	let issuing = $state(false);
	let revoking = $state(false);
	let activeToken = $state<QrTokenStatus | null>(null);

	// ---------------- [공통] 스캔 진입(?token=...) · 검증기 상태 ----------------
	let verifyInput = $state('');
	let incomingMeta = $state<QrTokenStatus | null>(null);
	let incomingLoading = $state(false);
	let incomingDismissed = $state(false);
	let verifying = $state(false);
	let verifyResult = $state<QrTokenVerifyResult | null>(null);
	let verifyError = $state('');
	let autoTriggeredFor = '';

	let pollTimer: ReturnType<typeof setInterval> | null = null;
	let countdownTimer: ReturnType<typeof setInterval> | null = null;

	const origin = $derived(browser ? window.location.origin : 'https://jeju.live');

	function buildVerifyUrl(tok: QrTokenStatus | null): string {
		if (!tok) return '';
		const auto = tok.require_biometric ? '' : '&auto=1';
		const nextPart = tok.next_url ? `&next=${encodeURIComponent(tok.next_url)}` : '';
		return `${origin}/v1/pages/qrcode?token=${encodeURIComponent(tok.token)}${auto}${nextPart}`;
	}

	const kioskQrUrl = $derived(buildVerifyUrl(kioskToken));
	const handoffQrUrl = $derived(buildVerifyUrl(handoffToken));
	const activeQrUrl = $derived(buildVerifyUrl(activeToken));

	// ?token=... QR 스캔 진입 시 자동 처리
	$effect(() => {
		const tok = (incomingToken || '').trim();
		if (!tok || tok === autoTriggeredFor) return;
		autoTriggeredFor = tok;
		verifyInput = tok;
		incomingDismissed = false;
		incomingLoading = true;
		verifyError = '';
		verifyResult = null;
		scenario = 'approval';

		getQrTokenStatus(tok)
			.then((meta) => {
				incomingMeta = meta;
				if (autoVerify && meta.status === 'ACTIVE' && !meta.require_biometric) {
					handleVerify(tok, false);
				}
			})
			.catch((e) => {
				incomingMeta = null;
				verifyError = formatApiError(e);
			})
			.finally(() => {
				incomingLoading = false;
			});
	});

	function stopTimers() {
		if (pollTimer) {
			clearInterval(pollTimer);
			pollTimer = null;
		}
		if (countdownTimer) {
			clearInterval(countdownTimer);
			countdownTimer = null;
		}
		if (kioskResetTimer) {
			clearTimeout(kioskResetTimer);
			kioskResetTimer = null;
		}
	}

	function triggerKioskSuccess(attendee: QrTokenScanRecord) {
		stopTimers();
		kioskLastAttendee = attendee;
		if (!kioskAttendees.some((a) => a.user_id === attendee.user_id && a.scanned_at === attendee.scanned_at)) {
			kioskAttendees = [attendee, ...kioskAttendees].slice(0, 50);
		}
		kioskState = 'SUCCESS_BANNER';
		if (navigator.vibrate) navigator.vibrate([60, 40, 80]);
		kioskResetTimer = setTimeout(() => {
			kioskState = 'IDLE';
			kioskToken = null;
		}, 3500);
	}

	// 🌐 실시간 WebSocket 수신 리스너 (모바일 스캔 -> 데스크톱/태블릿 0.1초 즉시 반응)
	onMount(() => {
		const unsubscribe = websocket.addMessageListener((msg: Record<string, any>) => {
			if (!msg || msg.type !== 'QR_TOKEN_SCANNED') return;
			const scannedTok = String(msg.token || '');
			const scanner = msg.scanner as QrTokenScanRecord | undefined;
			const freshStatus = msg.token_status as QrTokenStatus | undefined;
			const movedUrl = String(msg.next_url || '');

			if (kioskToken && kioskToken.token === scannedTok && kioskState === 'SHOWING_QR' && scanner) {
				if (freshStatus) kioskToken = freshStatus;
				triggerKioskSuccess(scanner);
				toast.success(`✅ [키오스크] ${scanner.real_name}님 출석 확인!`);
				return;
			}

			if (handoffToken && handoffToken.token === scannedTok && scanner) {
				if (freshStatus) handoffToken = freshStatus;
				stopTimers();
				handoffConfirmed = {
					scannerName: scanner.real_name || scanner.username,
					device: scanner.device_category || 'MOBILE',
					nextUrl: movedUrl || handoffPath,
					at: new Date(scanner.scanned_at || Date.now()).toLocaleTimeString('ko-KR')
				};
				toast.success(`📱 ${handoffConfirmed.scannerName}(${handoffConfirmed.device})에서 '${handoffConfirmed.nextUrl}' 화면 이동 완료!`);
				return;
			}

			if (activeToken && activeToken.token === scannedTok && freshStatus) {
				activeToken = freshStatus;
				if (scanner) {
					toast.success(
						scanner.biometric_verified
							? `🛡️ ${scanner.real_name}님 지문 2중 승인 완료!`
							: `✅ ${scanner.real_name}님 체크인 완료!`
					);
				}
			}
		});

		return () => unsubscribe();
	});

	// ---------------- [1] 키오스크 액션 ----------------
	async function handleKioskRequest() {
		if (kioskBusy) return;
		kioskBusy = true;
		stopTimers();
		try {
			const res = await issueQrToken({
				purpose: 'KIOSK_ATTENDANCE',
				title: '사내 출석 체크인',
				ttl_seconds: Number(kioskTtl),
				max_uses: 1,
				note: '휴대폰 카메라로 스캔하면 즉시 출석 처리됩니다',
				require_biometric: false
			});
			kioskToken = res;
			kioskState = 'SHOWING_QR';

			countdownTimer = setInterval(() => {
				if (kioskToken && kioskToken.status === 'ACTIVE' && kioskToken.ttl_remaining > 0) {
					kioskToken = { ...kioskToken, ttl_remaining: kioskToken.ttl_remaining - 1 };
					if (kioskToken.ttl_remaining <= 0) {
						stopTimers();
						kioskState = 'IDLE';
						kioskToken = null;
					}
				}
			}, 1000);

			// WebSocket 백업 폴링 (네트워크 순단 대비)
			pollTimer = setInterval(async () => {
				if (!kioskToken || kioskState !== 'SHOWING_QR') return;
				try {
					const fresh = await getQrTokenStatus(kioskToken.token);
					if (fresh.status === 'CONSUMED' && fresh.scans.length > 0) {
						triggerKioskSuccess(fresh.scans[0]);
					} else if (fresh.status === 'EXPIRED') {
						stopTimers();
						kioskState = 'IDLE';
						kioskToken = null;
					}
				} catch {
					// ignore
				}
			}, 3000);
		} catch (e) {
			toast.error('키오스크 QR 발급 실패: ' + formatApiError(e));
		} finally {
			kioskBusy = false;
		}
	}

	async function handleKioskCancel() {
		if (kioskToken?.token) await revokeQrToken(kioskToken.token).catch(() => {});
		stopTimers();
		kioskToken = null;
		kioskState = 'IDLE';
	}

	// ---------------- [2] PC -> 모바일 이어보기 액션 ----------------
	async function handleIssueHandoff(targetPath?: string, targetLabel?: string) {
		if (handoffBusy) return;
		if (targetPath !== undefined) handoffPath = targetPath;
		if (targetLabel !== undefined) handoffLabel = targetLabel;
		const cleanPath = handoffPath.trim();
		if (!cleanPath.startsWith('/v1/')) {
			toast.warning('사내 경로(/v1/...)를 입력해 주세요.');
			return;
		}
		handoffBusy = true;
		handoffConfirmed = null;
		stopTimers();
		try {
			const res = await issueQrToken({
				purpose: 'MOBILE_HANDOFF',
				title: `${handoffLabel || cleanPath} 모바일 이어보기`,
				ttl_seconds: 180,
				max_uses: 1,
				note: `스캔 시 '${cleanPath}' 화면으로 자동 이동`,
				require_biometric: false,
				next_url: cleanPath
			});
			handoffToken = res;
			countdownTimer = setInterval(() => {
				if (handoffToken && handoffToken.status === 'ACTIVE' && handoffToken.ttl_remaining > 0) {
					handoffToken = { ...handoffToken, ttl_remaining: handoffToken.ttl_remaining - 1 };
				}
			}, 1000);
			pollTimer = setInterval(async () => {
				if (!handoffToken || handoffToken.status !== 'ACTIVE') return;
				try {
					const fresh = await getQrTokenStatus(handoffToken.token);
					handoffToken = fresh;
					if (fresh.status !== 'ACTIVE') {
						if (fresh.scans.length > 0 && !handoffConfirmed) {
							const sc = fresh.scans[0];
							handoffConfirmed = {
								scannerName: sc.real_name || sc.username,
								device: sc.device_category || 'MOBILE',
								nextUrl: fresh.next_url || handoffPath,
								at: new Date(sc.scanned_at || Date.now()).toLocaleTimeString('ko-KR')
							};
						}
						stopTimers();
					}
				} catch {
					// ignore
				}
			}, 2500);
		} catch (e) {
			toast.error('이어보기 QR 발급 실패: ' + formatApiError(e));
		} finally {
			handoffBusy = false;
		}
	}

	// ---------------- [3] 지문 2중 승인 / 다중 체크인 액션 ----------------
	function selectApprovalPreset(next: 'biometric' | 'education') {
		approvalPreset = next;
		if (next === 'biometric') {
			title = '차량 열쇠 · 중요 문서 지문 2중 승인';
			ttlSeconds = 180;
			maxUses = 1;
			requireBiometric = true;
		} else {
			title = '안전교육 · 회의 다중 출석 체크인';
			ttlSeconds = 600;
			maxUses = 0;
			requireBiometric = false;
		}
	}

	async function handleIssueApproval() {
		if (issuing) return;
		issuing = true;
		stopTimers();
		try {
			const res = await issueQrToken({
				purpose: requireBiometric ? 'BIOMETRIC_APPROVAL' : 'MULTI_CHECKIN',
				title: title.trim() || '단기 QR 토큰',
				ttl_seconds: Number(ttlSeconds),
				max_uses: Number(maxUses),
				note: requireBiometric
					? '휴대폰 스캔 + 지문(Passkey) 서명 필수'
					: '스캔 시 1인 1회 출석 자동 기록',
				require_biometric: requireBiometric
			});
			activeToken = res;
			incomingMeta = res;
			verifyInput = res.token;
			verifyResult = null;
			verifyError = '';

			countdownTimer = setInterval(() => {
				if (activeToken && activeToken.status === 'ACTIVE' && activeToken.ttl_remaining > 0) {
					activeToken = { ...activeToken, ttl_remaining: activeToken.ttl_remaining - 1 };
				}
			}, 1000);

			// WebSocket 백업 폴링 (모바일 지문 승인 완료 시 데스크톱 즉시 반영 보장)
			pollTimer = setInterval(async () => {
				if (!activeToken || activeToken.status !== 'ACTIVE') return;
				try {
					const fresh = await getQrTokenStatus(activeToken.token);
					const prevCount = activeToken.use_count;
					activeToken = fresh;
					if (fresh.use_count > prevCount && fresh.scans.length > 0) {
						const latest = fresh.scans[fresh.scans.length - 1];
						toast.success(
							latest.biometric_verified
								? `🛡️ ${latest.real_name}님 지문 2중 승인 완료!`
								: `✅ ${latest.real_name}님 체크인 완료!`
						);
					}
					if (fresh.status !== 'ACTIVE') {
						stopTimers();
					}
				} catch {
					// ignore
				}
			}, 2500);
		} catch (e) {
			toast.error('토큰 발급 실패: ' + formatApiError(e));
		} finally {
			issuing = false;
		}
	}

	async function handleRevokeApproval() {
		if (!activeToken || revoking) return;
		revoking = true;
		try {
			await revokeQrToken(activeToken.token);
			stopTimers();
			activeToken = { ...activeToken, status: 'EXPIRED', ttl_remaining: 0 };
			toast.info('토큰이 즉시 폐기되었습니다.');
		} catch (e) {
			toast.error('토큰 폐기 실패: ' + formatApiError(e));
		} finally {
			revoking = false;
		}
	}

	async function handleVerify(tokenOverride?: string, withBiometric = false) {
		const raw = (tokenOverride ?? verifyInput).trim();
		if (!raw || verifying) return;
		let cleanToken = raw;
		try {
			if (raw.includes('token=')) {
				const u = new URL(raw, origin);
				cleanToken = u.searchParams.get('token') || raw;
			}
		} catch {
			// use raw
		}

		verifying = true;
		verifyError = '';
		verifyResult = null;
		try {
			let bioProof: string | undefined;
			if (withBiometric) {
				bioProof = await requestBiometricProofForQr(
					`${incomingMeta?.title || '단기 QR 토큰'} 지문 2중 승인`
				);
			}
			const res = await verifyQrToken(cleanToken, bioProof);
			verifyResult = res;
			incomingMeta = res.token_status;
			if (activeToken?.token === cleanToken) activeToken = res.token_status;
			if (kioskToken?.token === cleanToken && res.token_status.scans.length > 0) {
				triggerKioskSuccess(res.token_status.scans[0]);
			}
			if (handoffToken?.token === cleanToken) {
				handoffToken = res.token_status;
			}
			toast.success(res.message);

			if (incomingToken && res.next_url && res.next_url.startsWith('/v1/')) {
				toast.info(`'${res.next_url}' 화면으로 이동합니다...`);
				setTimeout(() => goto(res.next_url!), 650);
			}
		} catch (e) {
			verifyError = formatApiError(e);
			toast.error(verifyError);
		} finally {
			verifying = false;
		}
	}

	function formatRemain(sec: number): string {
		const s = Math.max(0, Math.floor(sec));
		return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
	}

	onDestroy(() => stopTimers());
</script>

<div class="space-y-6">
	<!-- 🛡️ 모바일 QR 스캔 진입(?token=...) 전용 최상단 집중 승인 카드 (스크롤 없이 바로 터치) -->
	{#if incomingToken && !incomingDismissed}
		<div class="rounded-3xl border-4 {verifyResult ? 'border-emerald-500 bg-emerald-50' : incomingMeta?.require_biometric ? 'border-purple-600 bg-gradient-to-br from-purple-50 via-white to-indigo-50' : 'border-blue-600 bg-blue-50/70'} p-5 shadow-xl sm:p-7">
			<div class="flex flex-wrap items-start justify-between gap-3">
				<div class="space-y-1">
					<span class="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-black text-white {verifyResult ? 'bg-emerald-600' : incomingMeta?.require_biometric ? 'bg-purple-600' : 'bg-blue-600'}">
						<Icon icon={verifyResult ? 'solar:check-circle-bold' : 'solar:shield-keyhole-bold-duotone'} class="text-sm" />
						{verifyResult
							? '승인 · 체크인 완료'
							: incomingMeta?.require_biometric
								? '고보안 지문(Passkey) 2중 승인 요청'
								: '단기 QR 토큰 확인'}
					</span>
					<h2 class="text-xl font-black text-slate-900 sm:text-2xl">
						{incomingMeta?.title || '단기 QR 토큰 검증'}
					</h2>
					{#if incomingMeta?.note}
						<p class="text-xs font-medium text-slate-600">{incomingMeta.note}</p>
					{/if}
					{#if incomingMeta?.issuer_name}
						<p class="text-[11px] font-bold text-slate-500">
							발급자: {incomingMeta.issuer_name}
							{#if incomingMeta.status === 'ACTIVE'}
								· 남은 시간 <span class="font-mono text-purple-700">{formatRemain(incomingMeta.ttl_remaining)}</span>
							{/if}
						</p>
					{/if}
				</div>
				<button
					type="button"
					onclick={() => (incomingDismissed = true)}
					class="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100"
				>
					닫기
				</button>
			</div>

			{#if incomingLoading}
				<div class="mt-5 rounded-2xl bg-white/80 p-5 text-center text-sm font-bold text-slate-500">
					토큰 상태를 확인하는 중...
				</div>
			{:else if verifyResult}
				<div class="mt-5 rounded-2xl border-2 border-emerald-400 bg-white p-5 text-center">
					<div class="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
						<Icon icon="solar:check-circle-bold" class="text-4xl" />
					</div>
					<p class="mt-3 text-lg font-black text-emerald-800">{verifyResult.message}</p>
					<p class="mt-1 text-xs font-bold text-slate-600">
						{verifyResult.scanner.real_name}님
						{verifyResult.scanner.biometric_verified ? ' · 🛡️ 지문(Passkey) 생체 서명 검증 완료' : ''}
					</p>
				</div>
			{:else if incomingMeta && incomingMeta.status !== 'ACTIVE'}
				<div class="mt-5 rounded-2xl border-2 border-slate-300 bg-white p-5 text-center">
					<p class="text-base font-black text-slate-700">
						{incomingMeta.status === 'CONSUMED'
							? '이미 사용(승인)이 완료된 1회용 QR 토큰입니다.'
							: '유효 시간이 만료되었거나 폐기된 QR 토큰입니다.'}
					</p>
				</div>
			{:else if incomingMeta?.require_biometric}
				<div class="mt-5 space-y-3">
					<p class="text-xs font-bold text-purple-900">
						보안 정책상 브라우저 자동 실행이 차단되므로, 아래 버튼을 눌러 <strong>휴대폰 지문(또는 FaceID)</strong>으로 2중 승인을 완료해 주세요.
					</p>
					<button
						type="button"
						disabled={verifying}
						onclick={() => handleVerify(incomingToken, true)}
						class="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-purple-600 px-6 py-4 text-base font-black text-white shadow-lg transition hover:bg-purple-700 active:scale-[0.98] disabled:opacity-50"
					>
						<Icon icon="solar:shield-keyhole-bold-duotone" class="text-2xl" />
						<span>{verifying ? '지문(Passkey) 서명 확인 중...' : '🛡️ 지문(Passkey)으로 즉시 승인하기'}</span>
					</button>
				</div>
			{:else}
				<div class="mt-5">
					<button
						type="button"
						disabled={verifying}
						onclick={() => handleVerify(incomingToken, false)}
						class="flex w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 px-6 py-4 text-base font-black text-white shadow-lg transition hover:bg-blue-700 active:scale-[0.98] disabled:opacity-50"
					>
						<Icon icon="solar:check-circle-bold" class="text-2xl" />
						<span>{verifying ? '처리 중...' : '지금 체크인 · 확인 완료하기'}</span>
					</button>
				</div>
			{/if}

			{#if verifyError}
				<div class="mt-4 space-y-2 rounded-2xl border-2 border-rose-300 bg-rose-50 p-4 text-xs font-bold text-rose-800">
					<div>🚫 {verifyError}</div>
					{#if verifyError.includes('Passkey') || verifyError.includes('패스키') || verifyError.includes('지문') || verifyError.includes('생체')}
						<a
							href="/v1/pages/biometric"
							class="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-black text-white hover:bg-rose-700"
						>
							<Icon icon="solar:shield-keyhole-bold-duotone" class="text-sm" />
							<span>이 기기에 지문(Passkey) 등록하러 가기 →</span>
						</a>
					{/if}
				</div>
			{/if}
		</div>
	{/if}

	<!-- 3대 실전 시나리오 선택 카드 (역할이 한눈에 구분되도록 설계) -->
	<div class="grid grid-cols-1 gap-3 md:grid-cols-3">
		<button
			type="button"
			onclick={() => {
				stopTimers();
				scenario = 'kiosk';
			}}
			class="flex flex-col items-start rounded-2xl border-2 p-4 text-left transition {scenario === 'kiosk'
				? 'border-slate-900 bg-slate-900 text-white shadow-md'
				: 'border-slate-200 bg-white text-slate-800 hover:border-slate-400'}"
		>
			<div class="flex w-full items-center justify-between">
				<span class="rounded-full px-2 py-0.5 text-[10px] font-black {scenario === 'kiosk' ? 'bg-blue-500 text-white' : 'bg-slate-100 text-slate-600'}">
					시나리오 1 · 현장 비치 태블릿
				</span>
				<Icon icon="solar:tablet-bold-duotone" class="text-xl {scenario === 'kiosk' ? 'text-blue-400' : 'text-slate-400'}" />
			</div>
			<div class="mt-2 text-sm font-black">태블릿 출석 키오스크</div>
			<p class="mt-1 text-[11px] {scenario === 'kiosk' ? 'text-slate-300' : 'text-slate-500'}">
				1명씩 버튼 클릭 → 60초 1회용 QR → 스캔 즉시 출석 완료 후 자동 초기화
			</p>
		</button>

		<button
			type="button"
			onclick={() => {
				stopTimers();
				scenario = 'handoff';
			}}
			class="flex flex-col items-start rounded-2xl border-2 p-4 text-left transition {scenario === 'handoff'
				? 'border-emerald-600 bg-emerald-600 text-white shadow-md'
				: 'border-slate-200 bg-white text-slate-800 hover:border-emerald-400'}"
		>
			<div class="flex w-full items-center justify-between">
				<span class="rounded-full px-2 py-0.5 text-[10px] font-black {scenario === 'handoff' ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-700'}">
					시나리오 2 · WebSocket 실시간
				</span>
				<Icon icon="solar:arrow-right-up-bold" class="text-xl {scenario === 'handoff' ? 'text-white' : 'text-emerald-600'}" />
			</div>
			<div class="mt-2 text-sm font-black">PC → 모바일 화면 이어보기</div>
			<p class="mt-1 text-[11px] {scenario === 'handoff' ? 'text-emerald-50' : 'text-slate-500'}">
				PC QR 스캔 → 휴대폰이 목적지 페이지로 자동 이동 → PC에서 0.1초 확인
			</p>
		</button>

		<button
			type="button"
			onclick={() => {
				stopTimers();
				scenario = 'approval';
			}}
			class="flex flex-col items-start rounded-2xl border-2 p-4 text-left transition {scenario === 'approval'
				? 'border-purple-600 bg-purple-600 text-white shadow-md'
				: 'border-slate-200 bg-white text-slate-800 hover:border-purple-400'}"
		>
			<div class="flex w-full items-center justify-between">
				<span class="rounded-full px-2 py-0.5 text-[10px] font-black {scenario === 'approval' ? 'bg-white/20 text-white' : 'bg-purple-50 text-purple-700'}">
					시나리오 3 · 고보안 · 다중
				</span>
				<Icon icon="solar:shield-keyhole-bold-duotone" class="text-xl {scenario === 'approval' ? 'text-white' : 'text-purple-600'}" />
			</div>
			<div class="mt-2 text-sm font-black">지문(Passkey) 2중 승인 · 다중 출석</div>
			<p class="mt-1 text-[11px] {scenario === 'approval' ? 'text-purple-50' : 'text-slate-500'}">
				휴대폰 지문 서명 필수 1회 승인 · 교육/회의 다중 체크인 · 수동 검증기
			</p>
		</button>
	</div>

	{#if scenario === 'kiosk'}
		<!-- ================================================================= -->
		<!-- [시나리오 1] 태블릿 출석 키오스크 (단순·대형·자동회전) -->
		<!-- ================================================================= -->
		<div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
			<div class="lg:col-span-7">
				<div class="flex min-h-[430px] flex-col items-center justify-center rounded-3xl border-4 border-slate-900 bg-white p-8 text-center shadow-lg">
					{#if kioskState === 'IDLE'}
						<div class="flex h-20 w-20 items-center justify-center rounded-3xl bg-blue-100 text-blue-600">
							<Icon icon="solar:qr-code-bold-duotone" class="text-5xl" />
						</div>
						<h2 class="mt-5 text-2xl font-black text-slate-900 sm:text-3xl">사내 출석 체크인</h2>
						<p class="mt-2 max-w-md text-sm font-medium text-slate-500">
							아래 버튼을 누르면 <strong>{kioskTtl}초간 유효한 1회용 QR</strong>이 표시됩니다.
							휴대폰으로 스캔하면 출석이 즉시 기록됩니다.
						</p>
						<button
							type="button"
							disabled={kioskBusy}
							onclick={handleKioskRequest}
							class="mt-7 inline-flex items-center gap-3 rounded-2xl bg-blue-600 px-8 py-4 text-lg font-black text-white shadow-lg transition hover:bg-blue-700 active:scale-95 disabled:opacity-50"
						>
							<Icon icon="solar:qr-code-bold-duotone" class="text-2xl" />
							<span>{kioskBusy ? 'QR 생성 중...' : '출석 확인 요청'}</span>
						</button>
						<div class="mt-5 flex items-center gap-2 text-xs font-bold text-slate-400">
							<span>유효시간:</span>
							{#each [30, 60, 120] as sec (sec)}
								<button
									type="button"
									onclick={() => (kioskTtl = sec)}
									class="rounded-lg border px-2.5 py-1 text-xs font-bold {kioskTtl === sec ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-slate-50 text-slate-600'}"
								>
									{sec}초
								</button>
							{/each}
						</div>
					{:else if kioskState === 'SHOWING_QR' && kioskToken}
						<div class="mb-3 flex items-center gap-3">
							<span class="rounded-full bg-blue-600 px-3 py-1 text-xs font-black text-white">1회용 출석 QR</span>
							<span class="font-mono text-2xl font-black {kioskToken.ttl_remaining <= 15 ? 'animate-pulse text-rose-600' : 'text-slate-900'}">
								⏱ {formatRemain(kioskToken.ttl_remaining)}
							</span>
						</div>
						<QrCodeCard
							value={kioskQrUrl}
							title="휴대폰 카메라로 스캔하세요"
							subtitle="스캔 즉시 자동 출석 완료"
							size={260}
							centerText="출석"
							showActions={false}
						/>
						<div class="mt-5 flex flex-wrap justify-center gap-2">
							<button
								type="button"
								onclick={() => handleVerify(kioskToken?.token, false)}
								disabled={verifying}
								class="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-black text-white hover:bg-emerald-700 disabled:opacity-50"
							>
								현재 기기에서 즉시 출석 테스트
							</button>
							<button
								type="button"
								onclick={handleKioskCancel}
								class="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
							>
								취소
							</button>
						</div>
					{:else if kioskState === 'SUCCESS_BANNER' && kioskLastAttendee}
						<div class="flex h-24 w-24 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
							<Icon icon="solar:check-circle-bold" class="text-6xl" />
						</div>
						<h2 class="mt-5 text-3xl font-black text-emerald-700">{kioskLastAttendee.real_name}님 출석 완료!</h2>
						<p class="mt-2 text-sm font-bold text-slate-500">
							{new Date(kioskLastAttendee.scanned_at).toLocaleTimeString('ko-KR')} · WebSocket 실시간 확인
						</p>
						<p class="mt-4 text-xs text-slate-400">3초 후 다음 사원 대기 화면으로 자동 전환됩니다...</p>
					{/if}
				</div>
			</div>

			<div class="space-y-4 lg:col-span-5">
				<div class="rounded-2xl border-2 border-slate-200 bg-white p-5 shadow-xs">
					<div class="mb-3 flex items-center justify-between">
						<h3 class="text-sm font-black text-slate-900">금일 키오스크 출석 명단</h3>
						<span class="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-black text-emerald-700">{kioskAttendees.length}명</span>
					</div>
					{#if kioskAttendees.length === 0}
						<p class="py-10 text-center text-xs text-slate-400">출석 기록이 아직 없습니다.</p>
					{:else}
						<div class="max-h-72 space-y-2 overflow-y-auto">
							{#each kioskAttendees as att (`${att.user_id}-${att.scanned_at}`)}
								<div class="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs">
									<span class="font-black text-slate-900">{att.real_name} <span class="font-normal text-slate-400">(@{att.username})</span></span>
									<span class="font-mono font-bold text-emerald-700">{new Date(att.scanned_at).toLocaleTimeString('ko-KR')}</span>
								</div>
							{/each}
						</div>
					{/if}
				</div>
			</div>
		</div>
	{:else if scenario === 'handoff'}
		<!-- ================================================================= -->
		<!-- [시나리오 2] PC -> 모바일 화면 이어보기 (WebSocket 실시간 확인 전용) -->
		<!-- ================================================================= -->
		<div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
			<div class="space-y-4 lg:col-span-7">
				<div class="rounded-2xl border-2 border-emerald-200 bg-white p-5 shadow-xs space-y-4">
					<div>
						<h2 class="text-sm font-black text-slate-900">📱 PC에서 보던 화면을 휴대폰으로 넘기기 (WebSocket 실시간 확인)</h2>
						<p class="mt-1 text-xs text-slate-500">
							목적지 화면을 선택하면 1회용 이어보기 QR이 생성됩니다. 휴대폰으로 스캔하면 휴대폰은 해당 페이지로 자동 이동하고,
							<strong>이 데스크톱 화면에 0.1초 만에 이동 완료 알림</strong>이 표시됩니다.
						</p>
					</div>

					<div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
						{#each [
							{ label: '배차표 확인', path: '/v1/custom/dispatch' },
							{ label: '블랙박스 요청', path: '/v1/custom/blackbox' },
							{ label: '휴무 신청', path: '/v1/custom/dayoff' },
							{ label: '현장 설문', path: '/v1/custom/survey' }
						] as dest (dest.path)}
							<button
								type="button"
								disabled={handoffBusy}
								onclick={() => handleIssueHandoff(dest.path, dest.label)}
								class="rounded-xl border-2 px-3 py-3 text-xs font-black transition {handoffPath === dest.path && handoffToken
									? 'border-emerald-600 bg-emerald-600 text-white'
									: 'border-slate-200 bg-slate-50 text-slate-800 hover:border-emerald-400 hover:bg-emerald-50'}"
							>
								{dest.label} →
							</button>
						{/each}
					</div>

					<div class="flex flex-col gap-2 sm:flex-row">
						<input
							type="text"
							bind:value={handoffPath}
							placeholder="/v1/... 직접 경로 입력"
							class="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 font-mono text-xs font-bold"
						/>
						<button
							type="button"
							disabled={handoffBusy}
							onclick={() => handleIssueHandoff()}
							class="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-black text-white hover:bg-emerald-700 disabled:opacity-50"
						>
							<Icon icon="solar:qr-code-bold-duotone" class="text-base" />
							<span>{handoffBusy ? '생성 중...' : '이어보기 QR 생성'}</span>
						</button>
					</div>
				</div>

				<!-- 데스크톱 실시간 수신 확인 상태판 -->
				<div class="rounded-2xl border-2 {handoffConfirmed ? 'border-emerald-400 bg-emerald-50' : 'border-slate-200 bg-slate-50'} p-5">
					{#if handoffConfirmed}
						<div class="flex items-center justify-between">
							<span class="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1 text-xs font-black text-white">
								<span class="h-2 w-2 animate-ping rounded-full bg-white"></span>
								데스크톱 WebSocket 실시간 확인 완료!
							</span>
							<span class="font-mono text-xs font-bold text-emerald-800">{handoffConfirmed.at}</span>
						</div>
						<p class="mt-3 text-base font-black text-slate-900">
							📱 {handoffConfirmed.scannerName} ({handoffConfirmed.device})에서
							<span class="font-mono text-emerald-700">{handoffConfirmed.nextUrl}</span> 화면으로 이동했습니다!
						</p>
					{:else if handoffToken}
						<div class="flex items-center gap-2 text-xs font-bold text-slate-600">
							<span class="h-2.5 w-2.5 animate-pulse rounded-full bg-blue-500"></span>
							<span>WebSocket 대기 중... 휴대폰으로 우측 QR을 스캔하면 여기에 즉시 표시됩니다.</span>
						</div>
					{:else}
						<p class="text-xs font-medium text-slate-400">
							위에서 목적지 화면 버튼을 클릭하면 이어보기 QR과 WebSocket 실시간 대기가 시작됩니다.
						</p>
					{/if}
				</div>
			</div>

			<div class="lg:col-span-5">
				{#if handoffToken}
					<div class="rounded-2xl border-2 border-emerald-300 bg-white p-5 space-y-3 text-center">
						<div class="flex items-center justify-between">
							<span class="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-black text-emerald-800">
								목적지: {handoffToken.next_url}
							</span>
							<span class="font-mono text-sm font-black text-slate-700">⏱ {formatRemain(handoffToken.ttl_remaining)}</span>
						</div>
						<QrCodeCard
							value={handoffQrUrl}
							title={handoffToken.title}
							subtitle="휴대폰으로 스캔하면 바로 이동합니다"
							size={240}
							centerText="이동"
							showActions={false}
						/>
						<button
							type="button"
							onclick={() => handleVerify(handoffToken?.token, false)}
							disabled={verifying || handoffToken.status !== 'ACTIVE'}
							class="w-full rounded-xl border border-emerald-300 bg-emerald-50 py-2 text-xs font-black text-emerald-800 hover:bg-emerald-100 disabled:opacity-40"
						>
							현재 브라우저에서 WebSocket 수신 시뮬레이션
						</button>
					</div>
				{:else}
					<div class="flex h-full min-h-[300px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center">
						<Icon icon="solar:arrow-right-up-bold" class="text-5xl text-slate-300" />
						<p class="mt-3 text-sm font-black text-slate-600">이동할 화면을 선택해 주세요</p>
					</div>
				{/if}
			</div>
		</div>
	{:else}
		<!-- ================================================================= -->
		<!-- [시나리오 3] 고보안 지문(Passkey) 2중 승인 · 교육 다중 체크인 + 검증기 -->
		<!-- ================================================================= -->
		<div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
			<div class="space-y-5 lg:col-span-7">
				<!-- ?token=... 으로 스캔 진입했거나 수동 검증할 때 최상단 노출 -->
				<div class="rounded-2xl border-2 {incomingToken ? 'border-purple-400 bg-purple-50/50' : 'border-slate-200 bg-white'} p-5 shadow-xs space-y-3">
					<div class="flex items-center justify-between">
						<h2 class="text-sm font-black text-slate-900">토큰 검증 · 지문(Passkey) 2중 서명 실행</h2>
						{#if incomingMeta?.require_biometric}
							<span class="rounded-full bg-purple-600 px-2.5 py-0.5 text-[10px] font-black text-white">🛡️ 지문 서명 필수</span>
						{/if}
					</div>
					<input
						type="text"
						bind:value={verifyInput}
						placeholder="발급된 토큰 또는 ?token=... URL 입력"
						class="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 font-mono text-xs font-bold"
					/>
					<div class="flex flex-wrap gap-2">
						<button
							type="button"
							disabled={verifying || !verifyInput.trim()}
							onclick={() => handleVerify(undefined, true)}
							class="inline-flex items-center gap-1.5 rounded-xl bg-purple-600 px-4 py-2 text-xs font-black text-white hover:bg-purple-700 disabled:opacity-40"
						>
							<Icon icon="solar:shield-keyhole-bold-duotone" class="text-base" />
							<span>{verifying ? '지문 검증 중...' : '🛡️ 지문(Passkey) 서명 후 승인'}</span>
						</button>
						<button
							type="button"
							disabled={verifying || !verifyInput.trim()}
							onclick={() => handleVerify(undefined, false)}
							class="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
						>
							<span>일반 검증 (지문 없이 테스트)</span>
						</button>
					</div>
					{#if verifyResult}
						<div class="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs font-bold text-emerald-900">
							✅ {verifyResult.message} ({verifyResult.scanner.real_name}{verifyResult.scanner.biometric_verified ? ' · 🛡️ 지문 서명 검증됨' : ''})
						</div>
					{/if}
					{#if verifyError}
						<div class="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-700">
							🚫 {verifyError}
						</div>
					{/if}
				</div>

				<!-- 고보안 / 다중 체크인 발급 폼 -->
				<div class="rounded-2xl border-2 border-slate-200 bg-white p-5 shadow-xs space-y-4">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<h2 class="text-sm font-black text-slate-900">고보안 승인 · 다중 출석 QR 발급</h2>
						<div class="flex gap-1.5">
							<button
								type="button"
								onclick={() => selectApprovalPreset('biometric')}
								class="rounded-lg border px-2.5 py-1 text-[11px] font-black {approvalPreset === 'biometric' ? 'border-purple-600 bg-purple-600 text-white' : 'border-purple-200 bg-purple-50 text-purple-700'}"
							>
								🛡️ 지문 필수 1회 승인
							</button>
							<button
								type="button"
								onclick={() => selectApprovalPreset('education')}
								class="rounded-lg border px-2.5 py-1 text-[11px] font-black {approvalPreset === 'education' ? 'border-blue-600 bg-blue-600 text-white' : 'border-blue-200 bg-blue-50 text-blue-700'}"
							>
								👥 교육·회의 다중 출석
							</button>
						</div>
					</div>

					<div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
						<div class="sm:col-span-3">
							<label class="mb-1 block text-xs font-black text-slate-700">제목</label>
							<input type="text" bind:value={title} class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold" />
						</div>
						<div>
							<label class="mb-1 block text-xs font-black text-slate-700">유효 시간</label>
							<select bind:value={ttlSeconds} class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold">
								<option value={60}>1분</option>
								<option value={180}>3분</option>
								<option value={600}>10분</option>
								<option value={1800}>30분</option>
							</select>
						</div>
						<div>
							<label class="mb-1 block text-xs font-black text-slate-700">허용 인원</label>
							<select bind:value={maxUses} class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold">
								<option value={1}>1회용 (1명)</option>
								<option value={0}>무제한 (인당 1회)</option>
								<option value={30}>최대 30명</option>
							</select>
						</div>
						<label class="flex items-center gap-2 self-end pb-2 text-xs font-black text-purple-800">
							<input type="checkbox" bind:checked={requireBiometric} class="h-4 w-4 rounded" />
							지문 서명 필수
						</label>
					</div>

					<div class="flex gap-2">
						<button
							type="button"
							disabled={issuing}
							onclick={handleIssueApproval}
							class="inline-flex items-center gap-1.5 rounded-xl bg-purple-600 px-5 py-2.5 text-xs font-black text-white hover:bg-purple-700 disabled:opacity-50"
						>
							<Icon icon="solar:qr-code-bold-duotone" class="text-base" />
							<span>{issuing ? '발급 중...' : 'QR 토큰 발급'}</span>
						</button>
						{#if activeToken && activeToken.status === 'ACTIVE'}
							<button
								type="button"
								disabled={revoking}
								onclick={handleRevokeApproval}
								class="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-black text-rose-700 hover:bg-rose-600 hover:text-white"
							>
								즉시 폐기
							</button>
						{/if}
					</div>
				</div>
			</div>

			<div class="lg:col-span-5">
				{#if activeToken}
					<div class="rounded-2xl border-2 border-purple-200 bg-white p-4 space-y-3">
						<div class="flex items-center justify-between">
							<span class="rounded-full px-3 py-1 text-xs font-black {activeToken.status === 'ACTIVE' ? 'bg-purple-600 text-white' : activeToken.status === 'CONSUMED' ? 'bg-emerald-600 text-white' : 'bg-slate-400 text-white'}">
								{activeToken.status === 'ACTIVE' ? '유효' : activeToken.status === 'CONSUMED' ? '승인 완료' : '만료/폐기'}
							</span>
							<span class="font-mono text-base font-black text-slate-800">⏱ {formatRemain(activeToken.ttl_remaining)}</span>
						</div>
						<QrCodeCard
							value={activeQrUrl}
							title={activeToken.title}
							subtitle={activeToken.require_biometric ? '지문(Passkey) 서명 필수' : '1인 1회 체크인'}
							size={230}
							centerText={activeToken.require_biometric ? '지문필수' : '다중출석'}
							downloadName={`qr_${activeToken.purpose}`}
						/>
						<div class="rounded-xl border border-slate-200 bg-slate-50 p-3">
							<div class="mb-1.5 flex justify-between text-xs font-black text-slate-700">
								<span>승인 · 체크인 명단</span>
								<span class="text-purple-700">{activeToken.use_count} / {activeToken.max_uses === 0 ? '∞' : activeToken.max_uses}</span>
							</div>
							{#if activeToken.scans.length === 0}
								<p class="py-2 text-center text-[11px] text-slate-400">대기 중...</p>
							{:else}
								<div class="max-h-36 space-y-1 overflow-y-auto">
									{#each activeToken.scans as scan (`${scan.user_id}-${scan.scanned_at}`)}
										<div class="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5 text-xs">
											<span class="font-bold text-slate-800">
												{scan.real_name}
												{#if scan.biometric_verified}
													<span class="ml-1 rounded bg-purple-100 px-1.5 py-0.5 text-[10px] font-black text-purple-700">지문검증</span>
												{/if}
											</span>
											<span class="font-mono text-[11px] text-emerald-700">{new Date(scan.scanned_at).toLocaleTimeString('ko-KR')}</span>
										</div>
									{/each}
								</div>
							{/if}
						</div>
					</div>
				{:else}
					<div class="flex h-full min-h-[300px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center">
						<Icon icon="solar:shield-keyhole-bold-duotone" class="text-5xl text-slate-300" />
						<p class="mt-3 text-sm font-black text-slate-600">지문 필수 승인 또는 다중 출석 QR을 발급해 보세요</p>
					</div>
				{/if}
			</div>
		</div>
	{/if}
</div>
