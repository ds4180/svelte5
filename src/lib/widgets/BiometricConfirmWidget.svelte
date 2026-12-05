<script lang="ts">
	import { onMount } from 'svelte';
	import { browserSupportsWebAuthn, startAuthentication } from '@simplewebauthn/browser';
	import { fastApi } from '$lib/api';
	import { getAuthContext } from '$lib/runes/auth.svelte';
	import { toast } from '$lib/runes/toast.svelte';
	import Icon from '@iconify/svelte';

	let {
		key = '',
		title = '지문인식 필독 전자서명',
		description = '중요 규정·안전지침 확인을 위해 등록된 기기의 지문(생체인증)으로 서명해 주세요.',
		buttonText = '지문인식으로 확인 서명',
		user = null
	}: {
		key?: string;
		title?: string;
		description?: string;
		buttonText?: string;
		user?: any;
	} = $props();

	let resolvedKey = $state('');
	let loading = $state(true);
	let busy = $state(false);
	let webauthnSupported = $state(false);
	let confirmed = $state(false);
	let confirmedMethod = $state<string | null>(null);
	let deviceName = $state<string | null>(null);
	let confirmedAt = $state<string | null>(null);
	let totalCount = $state(0);
	let needsRegistration = $state(false);

	let auth: ReturnType<typeof getAuthContext> | null = null;
	try {
		auth = getAuthContext();
	} catch {
		auth = null;
	}
	const isAdminViewer = $derived(
		Boolean(auth?.canAccess?.({ action: 'read', minReadRank: 8 }) || Number(user?.rank_level ?? 0) >= 8)
	);
	let showConfirmers = $state(false);
	let loadingConfirmers = $state(false);
	let confirmers = $state<any[]>([]);

	async function loadConfirmers() {
		if (!resolvedKey || loadingConfirmers) return;
		loadingConfirmers = true;
		try {
			const res = await fastApi<any>(
				'GET',
				`/api/v1/page/admin/confirmers/${encodeURIComponent(resolvedKey)}`,
				{},
				{ offline: false }
			);
			confirmers = Array.isArray(res?.confirmers) ? res.confirmers : [];
			totalCount = Number(res?.total_count ?? confirmers.length);
		} catch (err: any) {
			toast.error(err?.detail || '서명자 명단을 불러오지 못했습니다.');
		} finally {
			loadingConfirmers = false;
		}
	}

	async function toggleConfirmers() {
		showConfirmers = !showConfirmers;
		if (showConfirmers) {
			await loadConfirmers();
		}
	}

	function deriveDefaultKey(): string {
		if (key && key.trim()) return key.trim();
		if (typeof window !== 'undefined') {
			const slug = window.location.pathname.replace(/^\/+|\/+$/g, '').replace(/\//g, '_');
			if (slug) return `bio_${slug}`;
		}
		return 'bio_page_default';
	}

	function formatTime(iso?: string | null): string {
		if (!iso) return '';
		try {
			const d = new Date(iso);
			if (Number.isNaN(d.getTime())) return iso;
			return d.toLocaleString('ko-KR', {
				year: 'numeric',
				month: '2-digit',
				day: '2-digit',
				hour: '2-digit',
				minute: '2-digit'
			});
		} catch {
			return iso;
		}
	}

	async function loadStatus() {
		loading = true;
		try {
			const res = await fastApi<any>(
				'GET',
				`/api/v1/page/confirm/${encodeURIComponent(resolvedKey)}`,
				{},
				{ offline: false }
			);
			confirmed = Boolean(res?.confirmed && res?.method === 'biometric');
			confirmedMethod = res?.method || null;
			deviceName = res?.device_name || null;
			confirmedAt = res?.confirmed_at || null;
			totalCount = Number(res?.total_count || 0);
		} catch {
			// ignore
		} finally {
			loading = false;
		}
	}

	async function handleBiometricConfirm() {
		if (busy || confirmed) return;
		if (!user) {
			toast.warning('지문 서명을 진행하려면 먼저 로그인해 주세요.');
			return;
		}
		if (!webauthnSupported) {
			toast.error('현재 브라우저는 생체인증(WebAuthn)을 지원하지 않습니다.');
			return;
		}

		busy = true;
		needsRegistration = false;
		try {
			// 1단계: WebAuthn 챌린지 발급
			const optionsJSON = await fastApi<any>(
				'POST',
				'/api/v1/biometric/authenticate/options',
				{},
				{ offline: false }
			);

			// 2단계: 기기 지문/Face ID 서명
			const credential = await startAuthentication({ optionsJSON });

			// 3단계: 백엔드 공개키 서명 검증 (BiometricAuthLog SUCCESS 기록)
			const bioRes = await fastApi<{
				verified?: boolean;
				device_name?: string;
				sign_count?: number;
			}>(
				'POST',
				'/api/v1/biometric/authenticate/verify',
				{
					credential,
					action: 'PAGE_READ_CONFIRM',
					detail: `필독 지문서명: ${title} (${resolvedKey})`
				},
				{ offline: false }
			);

			if (!bioRes?.verified) {
				toast.error('지문 서명 검증에 실패했습니다.');
				return;
			}

			// 4단계: 페이지 필독 확인 AuditLog 기록 (서버측 120초 이내 BiometricAuthLog 교차 검증)
			const res = await fastApi<any>(
				'POST',
				`/api/v1/page/confirm/${encodeURIComponent(resolvedKey)}`,
				{
					method: 'biometric',
					title,
					device_name: bioRes.device_name || ''
				},
				{ offline: false }
			);

			confirmed = Boolean(res?.confirmed);
			confirmedMethod = res?.method || 'biometric';
			deviceName = res?.device_name || bioRes.device_name || null;
			confirmedAt = res?.confirmed_at || new Date().toISOString();
			totalCount = Number(res?.total_count || totalCount + 1);
			toast.success(
				`지문인식 필독 서명이 완료되었습니다.${deviceName ? ` (${deviceName})` : ''}`
			);
			if (showConfirmers) {
				await loadConfirmers();
			}
		} catch (err: any) {
			const msg = err?.detail || err?.message || '';
			if (err?.name === 'NotAllowedError') {
				toast.warning('지문인식 서명이 취소되었습니다.');
			} else if (err?.status === 404 || msg.includes('등록된 Passkey')) {
				needsRegistration = true;
				toast.warning('등록된 지문 기기가 없습니다. 먼저 지문 기기를 등록해 주세요.');
			} else {
				toast.error(msg || '지문인식 서명 중 오류가 발생했습니다.');
			}
		} finally {
			busy = false;
		}
	}

	onMount(() => {
		webauthnSupported = browserSupportsWebAuthn();
		resolvedKey = deriveDefaultKey();
		loadStatus();
	});
</script>

<div
	class="not-prose my-5 rounded-2xl border p-5 shadow-xs transition-colors {confirmed
		? 'border-emerald-200 bg-gradient-to-br from-emerald-50/90 to-teal-50/50'
		: 'border-indigo-200 bg-gradient-to-br from-indigo-50/60 to-white'}"
>
	<div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
		<div class="flex items-start gap-3">
			<div
				class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl {confirmed
					? 'bg-emerald-600 text-white shadow-xs'
					: 'bg-indigo-600 text-white shadow-xs'}"
			>
				<Icon icon="ph:fingerprint-bold" class="h-6 w-6" />
			</div>
			<div class="min-w-0">
				<div class="flex flex-wrap items-center gap-2">
					<h4 class="text-sm font-black text-slate-900">{title}</h4>
					<span
						class="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-black text-indigo-700"
					>
						WebAuthn 생체서명
					</span>
					{#if isAdminViewer}
						<button
							type="button"
							onclick={toggleConfirmers}
							class="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-white px-2.5 py-0.5 text-[11px] font-black text-indigo-700 transition hover:bg-indigo-50"
						>
							<Icon icon="ph:users-three-bold" class="h-3.5 w-3.5" />
							서명자 확인 ({totalCount}명)
						</button>
					{:else if totalCount > 0}
						<span
							class="inline-flex items-center rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-bold text-slate-600 ring-1 ring-slate-200"
						>
							누적 {totalCount}명 서명
						</span>
					{/if}
				</div>
				{#if confirmed}
					<p class="mt-1 text-xs font-bold text-emerald-700">
						✅ 지문 서명 완료
						{#if deviceName}
							· [{deviceName}]
						{/if}
						{#if confirmedAt}
							· {formatTime(confirmedAt)}
						{/if}
					</p>
				{:else}
					<p class="mt-1 text-xs text-slate-600">{description}</p>
					{#if needsRegistration}
						<div class="mt-2">
							<a
								href="/v1/pages/profile/biometric"
								class="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 text-[11px] font-black text-amber-800 hover:bg-amber-200"
							>
								<Icon icon="ph:key-bold" class="h-3.5 w-3.5" />
								지문 기기 등록하러 가기 →
							</a>
						</div>
					{/if}
				{/if}
			</div>
		</div>

		<div class="shrink-0">
			{#if loading}
				<span class="text-xs font-bold text-slate-400">서명 상태 확인 중...</span>
			{:else if confirmed}
				<span
					class="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-4 py-2 text-xs font-black text-emerald-700"
				>
					<Icon icon="ph:shield-check-bold" class="h-4 w-4" />
					지문 서명 완료
				</span>
			{:else}
				<button
					type="button"
					onclick={handleBiometricConfirm}
					disabled={busy || !webauthnSupported}
					class="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-black text-white shadow-xs transition hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-50 sm:w-auto"
				>
					<Icon icon="ph:fingerprint-bold" class="h-4 w-4" />
					{busy ? '지문 인증 대기 중...' : buttonText}
				</button>
			{/if}
		</div>
	</div>

	{#if isAdminViewer && showConfirmers}
		<div class="mt-4 rounded-xl border border-indigo-200/80 bg-white p-3.5">
			<div class="mb-2.5 flex items-center justify-between">
				<span class="text-xs font-black text-slate-800">
					지문인식 서명자 명단 (총 {confirmers.length}명)
				</span>
				<button
					type="button"
					onclick={loadConfirmers}
					disabled={loadingConfirmers}
					class="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-50"
				>
					<Icon icon="ph:arrows-clockwise-bold" class="h-3.5 w-3.5" />
					새로고침
				</button>
			</div>

			{#if loadingConfirmers}
				<p class="py-3 text-center text-xs text-slate-400">서명자 명단을 불러오는 중...</p>
			{:else if confirmers.length === 0}
				<p class="py-3 text-center text-xs text-slate-400">아직 서명한 사용자가 없습니다.</p>
			{:else}
				<div class="max-h-60 overflow-y-auto divide-y divide-slate-100">
					{#each confirmers as item (item.id)}
						<div class="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
							<div class="flex items-center gap-2">
								<span class="font-black text-slate-800">{item.user_summary || item.real_name}</span>
								{#if item.username}
									<span class="text-[11px] text-slate-400">@{item.username}</span>
								{/if}
								{#if item.method === 'biometric'}
									<span class="rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-black text-indigo-700">
										🔐 지문서명{item.device_name ? ` · ${item.device_name}` : ''}
									</span>
								{:else}
									<span class="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-black text-emerald-700">
										일반확인
									</span>
								{/if}
							</div>
							<span class="text-[11px] font-medium text-slate-500">{formatTime(item.confirmed_at)}</span>
						</div>
					{/each}
				</div>
			{/if}
		</div>
	{/if}
</div>
