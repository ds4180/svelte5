<script lang="ts">
	/**
	 * ============================================================================
	 * [이슈 · 처리 상태 트래커 서비스 엔진 (StatusTrackerEngine.svelte)]
	 * ============================================================================
	 * - 정비 요청, 장애 신고, 민원 처리 게시판에 바인딩하여
	 *   접수(OPEN) -> 진행중(IN_PROGRESS) -> 완료(DONE) / 보류(HOLD) + 담당자/마감일/처리메모 관리
	 */
	import { onMount } from 'svelte';
	import Icon from '@iconify/svelte';
	import { getAuthContext } from '$lib/runes/auth.svelte';
	import { toast } from '$lib/runes/toast.svelte';
	import { formatApiError } from '$lib/utils/error';
	import { getPostTracker, upsertPostTracker, type PostTrackerState } from '$lib/api/board';

	let { post }: { post: any; config?: any; permissions?: any } = $props();
	const auth = getAuthContext();

	let loading = $state(true);
	let saving = $state(false);
	let editing = $state(false);
	let tracker = $state<PostTrackerState>({
		status: 'OPEN',
		assignee: '',
		due_date: '',
		memo: '',
		updated_by: '',
		updated_at: null
	});

	const canEdit = $derived(
		Boolean(auth.user && (Number(auth.user.rank ?? 0) >= 4 || auth.user.id === post?.user_id))
	);

	const STATUS_META: Record<string, { label: string; badge: string }> = {
		OPEN: { label: '접수됨', badge: 'bg-blue-100 text-blue-700' },
		IN_PROGRESS: { label: '처리 중', badge: 'bg-amber-100 text-amber-800' },
		DONE: { label: '처리 완료', badge: 'bg-emerald-100 text-emerald-700' },
		HOLD: { label: '보류', badge: 'bg-slate-200 text-slate-700' }
	};

	const currentMeta = $derived(STATUS_META[tracker.status] || STATUS_META.OPEN);

	async function loadTracker() {
		if (!post?.id) return;
		loading = true;
		try {
			tracker = await getPostTracker(post.id);
		} catch {
			// ignore
		} finally {
			loading = false;
		}
	}

	async function handleSave() {
		if (!post?.id || saving) return;
		saving = true;
		try {
			tracker = await upsertPostTracker(post.id, tracker);
			editing = false;
			toast.success('처리 상태가 저장되었습니다.');
		} catch (e) {
			toast.error('상태 저장 실패: ' + formatApiError(e));
		} finally {
			saving = false;
		}
	}

	onMount(() => {
		loadTracker();
	});
</script>

<div class="rounded-2xl border-2 border-slate-200 bg-white p-5 shadow-xs space-y-3">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div class="flex items-center gap-2">
			<Icon icon="ph:kanban-bold" class="text-lg text-blue-600" />
			<h3 class="text-sm font-black text-slate-900">처리 상태 트래커</h3>
			<span class="rounded-full px-2.5 py-0.5 text-xs font-black {currentMeta.badge}">
				{currentMeta.label}
			</span>
		</div>
		{#if canEdit}
			<button
				type="button"
				onclick={() => (editing = !editing)}
				class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100"
			>
				{editing ? '닫기' : '상태 변경'}
			</button>
		{/if}
	</div>

	{#if loading}
		<p class="text-xs text-slate-400">상태를 불러오는 중...</p>
	{:else if editing}
		<div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
			<div>
				<label for="tracker-status" class="mb-1 block text-[11px] font-bold text-slate-600">진행 상태</label>
				<select id="tracker-status" bind:value={tracker.status} class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold">
					<option value="OPEN">접수됨 (OPEN)</option>
					<option value="IN_PROGRESS">처리 중 (IN_PROGRESS)</option>
					<option value="DONE">처리 완료 (DONE)</option>
					<option value="HOLD">보류 (HOLD)</option>
				</select>
			</div>
			<div>
				<label for="tracker-assignee" class="mb-1 block text-[11px] font-bold text-slate-600">담당자</label>
				<input id="tracker-assignee" type="text" bind:value={tracker.assignee} placeholder="예: 정비팀 홍길동" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold" />
			</div>
			<div>
				<label for="tracker-due" class="mb-1 block text-[11px] font-bold text-slate-600">완료 목표일</label>
				<input id="tracker-due" type="date" bind:value={tracker.due_date} class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold" />
			</div>
			<div class="sm:col-span-3">
				<label for="tracker-memo" class="mb-1 block text-[11px] font-bold text-slate-600">처리 메모</label>
				<input id="tracker-memo" type="text" bind:value={tracker.memo} placeholder="진행 경과 또는 조치 결과를 입력하세요" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold" />
			</div>
			<div class="flex justify-end sm:col-span-3">
				<button type="button" disabled={saving} onclick={handleSave} class="rounded-xl bg-blue-600 px-5 py-2 text-xs font-black text-white hover:bg-blue-700 disabled:opacity-50">
					{saving ? '저장 중...' : '상태 저장'}
				</button>
			</div>
		</div>
	{:else}
		<div class="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-slate-600">
			<span><strong>담당자:</strong> {tracker.assignee || '미지정'}</span>
			<span><strong>목표일:</strong> {tracker.due_date || '-'}</span>
			{#if tracker.updated_at}
				<span class="text-slate-400">최근 갱신: {tracker.updated_by} ({new Date(tracker.updated_at).toLocaleString('ko-KR')})</span>
			{/if}
		</div>
		{#if tracker.memo}
			<p class="rounded-xl bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700">{tracker.memo}</p>
		{/if}
	{/if}
</div>
