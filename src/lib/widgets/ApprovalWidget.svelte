<script lang="ts">
	/**
	 * ============================================================================
	 * [페이지 내 승인 · 결재 위젯 (src/lib/widgets/ApprovalWidget.svelte)]
	 * ============================================================================
	 * 사용 예시:
	 *   <div data-widget="approval" data-key="doc-approval-2026" data-title="📋 운영안 결재" data-approve-rank="4"></div>
	 */
	import { onMount } from 'svelte';
	import Icon from '@iconify/svelte';
	import { fastApi } from '$lib/api';
	import { toast } from '$lib/runes/toast.svelte';
	import { formatDateTime } from '$lib/utils';

	let {
		key = '',
		title = '📋 문서 승인 · 결재',
		approveRank = 4,
		user = null
	}: {
		key?: string;
		title?: string;
		approveRank?: number;
		user?: any;
	} = $props();

	let resolvedKey = $state('');
	let loading = $state(true);
	let busy = $state(false);
	let comment = $state('');
	let summary = $state<any>({
		latest_status: 'PENDING',
		counts: { APPROVED: 0, REJECTED: 0, PENDING: 0 },
		entries: [],
		my_entry: null
	});

	const reqRank = $derived(Math.max(1, Math.min(9, Number(approveRank) || 4)));
	const canApprove = $derived(Boolean(user && Number(user.rank_level ?? 0) >= reqRank));

	const statusBadge = $derived.by(() => {
		const st = summary?.latest_status || 'PENDING';
		if (st === 'APPROVED') return { text: '승인 완료', cls: 'bg-emerald-100 text-emerald-700' };
		if (st === 'REJECTED') return { text: '반려됨', cls: 'bg-rose-100 text-rose-700' };
		return { text: '결재 대기', cls: 'bg-amber-100 text-amber-700' };
	});

	function deriveDefaultKey(): string {
		if (key && key.trim()) return key.trim();
		if (typeof window !== 'undefined') {
			const slug = window.location.pathname.replace(/^\/+|\/+$/g, '').replace(/\//g, '_');
			if (slug) return `approval_${slug}`;
		}
		return 'page-approval-default';
	}

	async function loadStatus() {
		loading = true;
		try {
			const res = await fastApi<any>(
				'GET',
				`/api/v1/page/approval/${encodeURIComponent(resolvedKey)}`,
				{},
				{ offline: false }
			);
			if (res) {
				summary = res;
				comment = res?.my_entry?.comment || '';
			}
		} catch {
			// ignore silent load error
		} finally {
			loading = false;
		}
	}

	async function decide(status: 'APPROVED' | 'REJECTED' | 'PENDING') {
		if (busy || !resolvedKey) return;
		if (!canApprove) {
			toast.warning(`결재 권한이 없습니다. (최소 Lv.${reqRank} 이상 필요)`);
			return;
		}
		busy = true;
		try {
			const res = await fastApi<any>(
				'POST',
				`/api/v1/page/approval/${encodeURIComponent(resolvedKey)}`,
				{
					status,
					comment: comment.trim(),
					title,
					min_approve_rank: reqRank
				},
				{ offline: false }
			);
			summary = res;
			toast.success(
				status === 'APPROVED'
					? '승인 처리되었습니다.'
					: status === 'REJECTED'
						? '반려 처리되었습니다.'
						: '보류 처리되었습니다.'
			);
		} catch (err: any) {
			toast.error(err?.detail || err?.message || '결재 처리에 실패했습니다.');
		} finally {
			busy = false;
		}
	}

	onMount(() => {
		resolvedKey = deriveDefaultKey();
		loadStatus();
	});
</script>

<div class="not-prose my-5 rounded-2xl border border-violet-200 bg-gradient-to-br from-violet-50/40 to-white p-5 shadow-xs">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div class="flex flex-wrap items-center gap-2">
			<div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white">
				<Icon icon="ph:stamp-bold" class="h-5 w-5" />
			</div>
			<div>
				<div class="flex flex-wrap items-center gap-2">
					<h4 class="text-sm font-black text-slate-900">{title}</h4>
					<span class="rounded-full px-2.5 py-0.5 text-[11px] font-black {statusBadge.cls}">
						{statusBadge.text}
					</span>
				</div>
				<p class="mt-0.5 text-[11px] font-bold text-slate-500">
					승인 {summary.counts?.APPROVED ?? 0} · 반려 {summary.counts?.REJECTED ?? 0} · 결재 권한 Lv.{reqRank}+
				</p>
			</div>
		</div>
	</div>

	{#if canApprove}
		<div class="mt-4 space-y-2.5">
			<input
				type="text"
				bind:value={comment}
				placeholder="결재 의견 (선택 입력)"
				class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-violet-400"
			/>
			<div class="flex flex-wrap gap-2">
				<button
					type="button"
					disabled={busy}
					onclick={() => decide('APPROVED')}
					class="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-black text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-50"
				>
					✅ 승인
				</button>
				<button
					type="button"
					disabled={busy}
					onclick={() => decide('REJECTED')}
					class="rounded-xl bg-rose-600 px-4 py-2 text-xs font-black text-white shadow-xs transition hover:bg-rose-700 disabled:opacity-50"
				>
					❌ 반려
				</button>
				<button
					type="button"
					disabled={busy}
					onclick={() => decide('PENDING')}
					class="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-black text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
				>
					⏳ 보류
				</button>
			</div>
		</div>
	{:else}
		<p class="mt-3 rounded-xl bg-slate-100/80 px-3 py-2 text-[11px] font-bold text-slate-500">
			🔒 결재 권한(Lv.{reqRank} 이상) 보유자만 승인·반려·보류 처리가 가능합니다.
		</p>
	{/if}

	{#if !loading && (summary.entries || []).length > 0}
		<div class="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white p-3 text-xs">
			{#each summary.entries as row (row.id)}
				<div class="flex flex-wrap items-center justify-between gap-2 py-1.5">
					<div class="flex flex-wrap items-center gap-2">
						<span class="font-black text-slate-800">{row.display_name}</span>
						<span
							class="rounded px-1.5 py-0.5 text-[10px] font-black {row.status === 'APPROVED'
								? 'bg-emerald-100 text-emerald-700'
								: row.status === 'REJECTED'
									? 'bg-rose-100 text-rose-700'
									: 'bg-amber-100 text-amber-700'}"
						>
							{row.status === 'APPROVED' ? '승인' : row.status === 'REJECTED' ? '반려' : '보류'}
						</span>
						{#if row.comment}
							<span class="text-slate-600">— {row.comment}</span>
						{/if}
					</div>
					<span class="font-mono text-[10px] text-slate-400">
						{row.decided_at ? formatDateTime(row.decided_at) : '-'}
					</span>
				</div>
			{/each}
		</div>
	{/if}
</div>
