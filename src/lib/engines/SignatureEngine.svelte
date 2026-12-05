<script lang="ts">
	/**
	 * @file SignatureEngine.svelte
	 * @description 게시글 전자서명(일반 확인 / WebAuthn 지문 서명) + 서명자·미서명자 명단 서비스 엔진
	 */
	import { onMount } from 'svelte';
	import { browserSupportsWebAuthn, startAuthentication } from '@simplewebauthn/browser';
	import Icon from '@iconify/svelte';
	import { fastApi } from '$lib/api';
	import * as entryApi from '$lib/api/serviceEntry';
	import { getAuthContext } from '$lib/runes/auth.svelte';
	import { toast } from '$lib/runes/toast.svelte';
	import { formatApiError } from '$lib/utils/error';
	import { formatDateTime } from '$lib/utils';
	import ServiceLockNotice from '$lib/components/ServiceLockNotice.svelte';
	import { resolveServicePermission } from '$lib/utils/servicePermission';

	let {
		post,
		config = {},
		permissions = null
	}: {
		post: any;
		config?: Record<string, any>;
		permissions?: any;
	} = $props();

	const auth = getAuthContext();
	const perm = $derived(resolveServicePermission(permissions, auth.user));
	const requireBiometric = $derived(Boolean(config?.require_biometric));
	const title = $derived(config?.title || (requireBiometric ? '지문인식 전자서명' : '전자 서명 확인'));

	let loading = $state(true);
	let busy = $state(false);
	let webauthnSupported = $state(false);
	let needsRegistration = $state(false);
	let activeTab = $state<'none' | 'signers' | 'unsigned'>('none');

	let summary = $state<any>({
		signed_count: 0,
		unsigned_count: 0,
		sign_rate: 0,
		signers: [],
		unsigned_users: [],
		my_entry: null
	});

	const mySigned = $derived(Boolean(summary?.my_entry));
	const myMethod = $derived(summary?.my_entry?.payload?.method || 'button');
	const myDevice = $derived(summary?.my_entry?.payload?.device_name || '');

	async function loadSummary() {
		if (!post?.id) return;
		loading = true;
		try {
			summary = await entryApi.getServiceEntry('signature', post.id);
		} catch (e) {
			console.error('[SignatureEngine] 로드 실패:', e);
		} finally {
			loading = false;
		}
	}

	async function handleNormalSign() {
		if (busy || !post?.id) return;
		if (!perm.can_write) {
			toast.warning('서명 권한이 없습니다.');
			return;
		}
		busy = true;
		try {
			summary = await entryApi.upsertServiceEntry('signature', post.id, {
				value_str: 'SIGNED',
				payload: { method: 'button' }
			});
			toast.success('전자 서명이 완료되었습니다.');
		} catch (e) {
			toast.error(formatApiError(e, '서명 처리에 실패했습니다.'));
		} finally {
			busy = false;
		}
	}

	async function handleBiometricSign() {
		if (busy || !post?.id) return;
		if (!perm.can_write) {
			toast.warning('서명 권한이 없습니다.');
			return;
		}
		if (!webauthnSupported) {
			toast.error('현재 브라우저는 지문인식(WebAuthn)을 지원하지 않습니다.');
			return;
		}
		busy = true;
		needsRegistration = false;
		try {
			const optionsJSON = await fastApi<any>('POST', '/api/v1/biometric/authenticate/options', {}, { offline: false });
			const credential = await startAuthentication({ optionsJSON });
			const bioRes = await fastApi<{ verified?: boolean; device_name?: string }>(
				'POST',
				'/api/v1/biometric/authenticate/verify',
				{
					credential,
					action: 'POST_SIGNATURE',
					detail: `게시글 #${post.id} 지문 전자서명`
				},
				{ offline: false }
			);
			if (!bioRes?.verified) {
				toast.error('지문 서명 검증에 실패했습니다.');
				return;
			}
			summary = await entryApi.upsertServiceEntry('signature', post.id, {
				value_str: 'BIOMETRIC',
				payload: { method: 'biometric', device_name: bioRes.device_name || '' }
			});
			toast.success(`지문 전자서명이 완료되었습니다.${bioRes.device_name ? ` (${bioRes.device_name})` : ''}`);
		} catch (err: any) {
			const msg = err?.detail || err?.message || '';
			if (err?.name === 'NotAllowedError') {
				toast.warning('지문 서명이 취소되었습니다.');
			} else if (err?.status === 404 || msg.includes('Passkey')) {
				needsRegistration = true;
				toast.warning('등록된 지문 기기가 없습니다. 먼저 기기를 등록해 주세요.');
			} else {
				toast.error(msg || '지문 서명 중 오류가 발생했습니다.');
			}
		} finally {
			busy = false;
		}
	}

	$effect(() => {
		if (post?.id) loadSummary();
	});

	onMount(() => {
		webauthnSupported = browserSupportsWebAuthn();
	});
</script>

<div class="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/50 to-white p-4 sm:p-5">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div class="flex items-center gap-3">
			<div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl {mySigned ? 'bg-emerald-600' : 'bg-indigo-600'} text-white">
				<Icon icon={mySigned ? 'ph:seal-check-bold' : 'ph:fingerprint-bold'} class="h-5 w-5" />
			</div>
			<div>
				<div class="flex flex-wrap items-center gap-2">
					<h4 class="text-sm font-black text-slate-900">{title}</h4>
					<span class="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-black text-indigo-700">
						서명률 {summary.sign_rate ?? 0}% ({summary.signed_count ?? 0}명 완료 / {summary.unsigned_count ?? 0}명 미서명)
					</span>
				</div>
				{#if mySigned}
					<p class="mt-0.5 text-xs font-bold text-emerald-700">
						✅ 서명 완료 ({myMethod === 'biometric' ? `지문서명${myDevice ? ` · ${myDevice}` : ''}` : '일반서명'})
						{#if summary.my_entry?.updated_at}
							· {formatDateTime(summary.my_entry.updated_at)}
						{/if}
					</p>
				{:else}
					<p class="mt-0.5 text-xs text-slate-500">
						{requireBiometric ? '등록된 기기의 지문/생체인증으로 서명을 완료해 주세요.' : '내용을 숙지한 뒤 일반 서명 또는 지문 서명으로 확인을 완료하세요.'}
					</p>
				{/if}
			</div>
		</div>

		<div class="flex flex-wrap items-center gap-2">
			{#if perm.can_write && !mySigned}
				{#if !requireBiometric}
					<button
						type="button"
						onclick={handleNormalSign}
						disabled={busy}
						class="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-black text-white hover:bg-slate-700 disabled:opacity-50"
					>
						<Icon icon="ph:pen-nib-bold" class="h-4 w-4" />
						<span>일반 서명</span>
					</button>
				{/if}
				<button
					type="button"
					onclick={handleBiometricSign}
					disabled={busy || !webauthnSupported}
					class="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-black text-white hover:bg-indigo-700 disabled:opacity-50"
				>
					<Icon icon="ph:fingerprint-bold" class="h-4 w-4" />
					<span>{busy ? '인증 대기...' : '지문 서명'}</span>
				</button>
			{/if}
		</div>
	</div>

	{#if needsRegistration}
		<div class="mt-3">
			<a href="/v1/pages/profile/biometric" class="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-black text-amber-800 hover:bg-amber-200">
				<Icon icon="ph:key-bold" class="h-3.5 w-3.5" />
				지문 기기 등록하러 가기 →
			</a>
		</div>
	{/if}

	{#if !perm.can_write}
		<div class="mt-3">
			<ServiceLockNotice permission={perm} serviceLabel="전자 서명" compact />
		</div>
	{/if}

	<!-- 진행률 바 -->
	<div class="mt-3.5 h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
		<div class="h-full rounded-full bg-indigo-600 transition-all" style="width: {summary.sign_rate ?? 0}%"></div>
	</div>

	<!-- 서명자 / 미서명자 토글 탭 -->
	<div class="mt-3 flex flex-wrap items-center gap-2">
		<button
			type="button"
			onclick={() => (activeTab = activeTab === 'signers' ? 'none' : 'signers')}
			class="rounded-lg border px-2.5 py-1 text-[11px] font-black transition {activeTab === 'signers'
				? 'border-indigo-400 bg-indigo-600 text-white'
				: 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}"
		>
			서명자 ({summary.signed_count ?? 0})
		</button>
		<button
			type="button"
			onclick={() => (activeTab = activeTab === 'unsigned' ? 'none' : 'unsigned')}
			class="rounded-lg border px-2.5 py-1 text-[11px] font-black transition {activeTab === 'unsigned'
				? 'border-rose-400 bg-rose-600 text-white'
				: 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}"
		>
			미서명자 ({summary.unsigned_count ?? 0})
		</button>
	</div>

	{#if !loading && activeTab === 'signers'}
		<div class="mt-3 max-h-52 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2.5 text-xs">
			{#if (summary.signers || []).length === 0}
				<p class="py-2 text-center text-slate-400">아직 서명한 사용자가 없습니다.</p>
			{:else}
				{#each summary.signers as s (s.id)}
					<div class="flex items-center justify-between gap-2 py-1.5">
						<div class="flex items-center gap-2">
							<span class="font-black text-slate-800">{s.display_name}</span>
							<span class="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-black text-indigo-700">
								{s.payload?.method === 'biometric' ? `지문${s.payload?.device_name ? ` · ${s.payload.device_name}` : ''}` : '일반'}
							</span>
						</div>
						<span class="font-mono text-[10px] text-slate-400">{s.updated_at ? formatDateTime(s.updated_at) : '-'}</span>
					</div>
				{/each}
			{/if}
		</div>
	{:else if !loading && activeTab === 'unsigned'}
		<div class="mt-3 flex max-h-44 flex-wrap gap-1.5 overflow-y-auto rounded-xl border border-rose-100 bg-rose-50/40 p-3 text-xs">
			{#if (summary.unsigned_users || []).length === 0}
				<p class="w-full text-center font-bold text-emerald-700">전원 서명을 완료했습니다!</p>
			{:else}
				{#each summary.unsigned_users as u (u.user_id)}
					<span class="rounded-lg border border-rose-200 bg-white px-2 py-0.5 text-[11px] font-bold text-rose-700">
						{u.display_name}
					</span>
				{/each}
			{/if}
		</div>
	{/if}
</div>
