<script lang="ts">
	import { onMount } from 'svelte';
	import { fastApi } from '$lib/api';
	import { getAuthContext } from '$lib/runes/auth.svelte';
	import { toast } from '$lib/runes/toast.svelte';
	import Icon from '@iconify/svelte';

	let {
		key = '',
		title = '공지사항 필독 확인',
		description = '위 내용을 모두 읽고 숙지하셨다면 아래 버튼을 눌러 확인을 완료해 주세요.',
		buttonText = '위 내용을 확인했습니다',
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
	let submitting = $state(false);
	let confirmed = $state(false);
	let confirmedMethod = $state<string | null>(null);
	let confirmedAt = $state<string | null>(null);
	let totalCount = $state(0);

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
			toast.error(err?.detail || '확인자 명단을 불러오지 못했습니다.');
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
			if (slug) return slug;
		}
		return 'page-default';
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
			confirmed = Boolean(res?.confirmed);
			confirmedMethod = res?.method || null;
			confirmedAt = res?.confirmed_at || null;
			totalCount = Number(res?.total_count || 0);
		} catch {
			// ignore silent load error
		} finally {
			loading = false;
		}
	}

	async function handleConfirm() {
		if (submitting || confirmed) return;
		if (!user) {
			toast.warning('필독 확인을 기록하려면 먼저 로그인해 주세요.');
			return;
		}
		submitting = true;
		try {
			const res = await fastApi<any>(
				'POST',
				`/api/v1/page/confirm/${encodeURIComponent(resolvedKey)}`,
				{ method: 'button', title },
				{ offline: false }
			);
			confirmed = Boolean(res?.confirmed);
			confirmedMethod = res?.method || 'button';
			confirmedAt = res?.confirmed_at || new Date().toISOString();
			totalCount = Number(res?.total_count || totalCount + 1);
			toast.success('필독 확인이 기록되었습니다.');
			if (showConfirmers) {
				await loadConfirmers();
			}
		} catch (err: any) {
			toast.error(err?.detail || err?.message || '확인 처리 중 오류가 발생했습니다.');
		} finally {
			submitting = false;
		}
	}

	onMount(() => {
		resolvedKey = deriveDefaultKey();
		loadStatus();
	});
</script>

<div
	class="not-prose my-5 rounded-2xl border p-5 shadow-xs transition-colors {confirmed
		? 'border-emerald-200 bg-emerald-50/70'
		: 'border-slate-200 bg-white'}"
>
	<div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
		<div class="flex items-start gap-3">
			<div
				class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl {confirmed
					? 'bg-emerald-600 text-white'
					: 'bg-blue-50 text-blue-600'}"
			>
				<Icon
					icon={confirmed ? 'ph:check-circle-bold' : 'ph:check-square-offset-bold'}
					class="h-5 w-5"
				/>
			</div>
			<div class="min-w-0">
				<div class="flex flex-wrap items-center gap-2">
					<h4 class="text-sm font-black text-slate-900">{title}</h4>
					{#if isAdminViewer}
						<button
							type="button"
							onclick={toggleConfirmers}
							class="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-black text-slate-700 transition hover:border-blue-300 hover:text-blue-600"
						>
							<Icon icon="ph:users-three-bold" class="h-3.5 w-3.5" />
							확인자 명단 ({totalCount}명)
						</button>
					{:else if totalCount > 0}
						<span
							class="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600"
						>
							누적 {totalCount}명 확인
						</span>
					{/if}
				</div>
				{#if confirmed}
					<p class="mt-1 text-xs font-bold text-emerald-700">
						✅ 확인 완료
						{#if confirmedMethod === 'biometric'}
							(지문인식 서명)
						{/if}
						{#if confirmedAt}
							· {formatTime(confirmedAt)}
						{/if}
					</p>
				{:else}
					<p class="mt-1 text-xs text-slate-600">{description}</p>
				{/if}
			</div>
		</div>

		<div class="shrink-0">
			{#if loading}
				<span class="text-xs font-bold text-slate-400">상태 확인 중...</span>
			{:else if confirmed}
				<span
					class="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-4 py-2 text-xs font-black text-emerald-700"
				>
					<Icon icon="ph:seal-check-bold" class="h-4 w-4" />
					확인 완료
				</span>
			{:else}
				<button
					type="button"
					onclick={handleConfirm}
					disabled={submitting}
					class="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-black text-white shadow-xs transition hover:bg-blue-700 active:scale-[0.98] disabled:opacity-50 sm:w-auto"
				>
					<Icon icon="ph:check-bold" class="h-4 w-4" />
					{submitting ? '기록 중...' : buttonText}
				</button>
			{/if}
		</div>
	</div>

	{#if isAdminViewer && showConfirmers}
		<div class="mt-4 rounded-xl border border-slate-200 bg-white p-3.5">
			<div class="mb-2.5 flex items-center justify-between">
				<span class="text-xs font-black text-slate-700">
					필독 확인자 명단 (총 {confirmers.length}명)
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
				<p class="py-3 text-center text-xs text-slate-400">명단을 불러오는 중...</p>
			{:else if confirmers.length === 0}
				<p class="py-3 text-center text-xs text-slate-400">아직 확인한 사용자가 없습니다.</p>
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
										지문서명{item.device_name ? ` · ${item.device_name}` : ''}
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
