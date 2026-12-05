<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from '@iconify/svelte';
	import { fastApi } from '$lib/api';
	import { toast } from '$lib/runes/toast.svelte';

	let { key = '', label = '오류/신고 접수', user = null }: { key?: string; label?: string; user?: any } = $props();
	let resolvedKey = $state('');
	let openForm = $state(false);
	let busy = $state(false);
	let reason = $state('내용 오류 / 수정 요청');
	let detail = $state('');
	let summary = $state<any>({ reported: false });

	const reasons = ['내용 오류 / 수정 요청', '링크·파일 깨짐', '부적절한 내용', '개인정보·기밀 노출', '기타'];

	function deriveKey() {
		if (key && key.trim()) return key.trim();
		if (typeof window !== 'undefined') {
			const slug = window.location.pathname.replace(/^\/+|\/+$/g, '').replace(/\//g, '_');
			if (slug) return `report_${slug}`;
		}
		return 'page-report-default';
	}

	async function load() {
		try {
			summary = await fastApi('GET', `/api/v1/page/widget-entry/report/${encodeURIComponent(resolvedKey)}`, {}, { offline: false });
		} catch {
			// ignore
		}
	}

	async function submitReport() {
		if (busy) return;
		if (!user) {
			toast.warning('신고를 접수하려면 먼저 로그인해 주세요.');
			return;
		}
		busy = true;
		try {
			summary = await fastApi(
				'POST',
				`/api/v1/page/widget-entry/report/${encodeURIComponent(resolvedKey)}`,
				{ value_str: reason, title: label, payload: { detail: detail.trim() } },
				{ offline: false }
			);
			openForm = false;
			detail = '';
			toast.success('신고가 정상 접수되어 관리자에게 전달되었습니다.');
		} catch (e: any) {
			toast.error(e?.detail || '신고 접수에 실패했습니다.');
		} finally {
			busy = false;
		}
	}

	onMount(() => {
		resolvedKey = deriveKey();
		load();
	});
</script>

<div class="not-prose my-3">
	{#if summary.reported}
		<span class="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-black text-rose-700">
			<Icon icon="ph:flag-fill" class="h-4 w-4" />
			<span>신고 접수됨</span>
		</span>
	{:else}
		<button
			type="button"
			onclick={() => (openForm = !openForm)}
			class="inline-flex items-center gap-1.5 rounded-xl border-2 border-slate-200 bg-white px-3.5 py-2 text-xs font-black text-slate-600 transition hover:border-rose-300 hover:text-rose-600"
		>
			<Icon icon="ph:flag-bold" class="h-4 w-4" />
			<span>{label}</span>
		</button>
	{/if}

	{#if openForm && !summary.reported}
		<div class="mt-2.5 max-w-md rounded-2xl border border-rose-200 bg-rose-50/50 p-3.5 text-xs">
			<p class="mb-2 font-black text-rose-900">오류 / 신고 사유 선택</p>
			<select bind:value={reason} class="mb-2 w-full rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-bold">
				{#each reasons as r}
					<option value={r}>{r}</option>
				{/each}
			</select>
			<textarea rows="2" bind:value={detail} placeholder="상세 내용을 입력해 주세요 (선택)" class="mb-2 w-full rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs outline-none"></textarea>
			<div class="flex justify-end gap-1.5">
				<button type="button" onclick={() => (openForm = false)} class="rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-600">취소</button>
				<button type="button" disabled={busy} onclick={submitReport} class="rounded-lg bg-rose-600 px-3 py-1 text-xs font-black text-white hover:bg-rose-700 disabled:opacity-50">
					{busy ? '접수 중...' : '신고 접수'}
				</button>
			</div>
		</div>
	{/if}
</div>
