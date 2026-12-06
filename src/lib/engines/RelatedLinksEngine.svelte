<script lang="ts">
	/**
	 * ============================================================================
	 * [관련 게시글 · 문서 링크 묶기 서비스 엔진 (RelatedLinksEngine.svelte)]
	 * ============================================================================
	 */
	import { onMount } from 'svelte';
	import Icon from '@iconify/svelte';
	import { getAuthContext } from '$lib/runes/auth.svelte';
	import { toast } from '$lib/runes/toast.svelte';
	import { formatApiError } from '$lib/utils/error';
	import { getPostRelatedLinks, upsertPostRelatedLinks, type RelatedLinkItem } from '$lib/api/board';

	let { post }: { post: any; config?: any; permissions?: any } = $props();
	const auth = getAuthContext();

	let links = $state<RelatedLinkItem[]>([]);
	let editing = $state(false);
	let saving = $state(false);
	let newTitle = $state('');
	let newUrl = $state('');
	let newNote = $state('');

	const canEdit = $derived(
		Boolean(auth.user && (Number(auth.user.rank ?? 0) >= 4 || auth.user.id === post?.user_id))
	);

	async function loadLinks() {
		if (!post?.id) return;
		try {
			const res = await getPostRelatedLinks(post.id);
			links = res?.links || [];
		} catch {
			// ignore
		}
	}

	async function saveLinks(next: RelatedLinkItem[]) {
		if (!post?.id || saving) return;
		saving = true;
		try {
			const res = await upsertPostRelatedLinks(post.id, next);
			links = res.links || [];
			toast.success('관련 링크가 저장되었습니다.');
		} catch (e) {
			toast.error('관련 링크 저장 실패: ' + formatApiError(e));
		} finally {
			saving = false;
		}
	}

	async function handleAdd() {
		if (!newTitle.trim() || !newUrl.trim()) {
			toast.warning('제목과 URL을 입력해 주세요.');
			return;
		}
		const next = [...links, { title: newTitle.trim(), url: newUrl.trim(), note: newNote.trim() }];
		await saveLinks(next);
		newTitle = '';
		newUrl = '';
		newNote = '';
	}

	async function handleRemove(idx: number) {
		await saveLinks(links.filter((_, i) => i !== idx));
	}

	onMount(() => {
		loadLinks();
	});
</script>

{#if links.length > 0 || canEdit}
	<div class="rounded-2xl border-2 border-slate-200 bg-white p-5 shadow-xs space-y-3">
		<div class="flex items-center justify-between">
			<h3 class="flex items-center gap-2 text-sm font-black text-slate-900">
				<Icon icon="ph:link-bold" class="text-indigo-600" />
				<span>관련 문서 · 게시글 링크 ({links.length})</span>
			</h3>
			{#if canEdit}
				<button
					type="button"
					onclick={() => (editing = !editing)}
					class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100"
				>
					{editing ? '완료' : '링크 편집'}
				</button>
			{/if}
		</div>

		{#if links.length > 0}
			<div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
				{#each links as item, idx (`${item.url}-${idx}`)}
					<div class="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
						<a href={item.url} class="min-w-0 flex-1 group">
							<div class="truncate text-xs font-black text-slate-800 group-hover:text-blue-600">{item.title}</div>
							{#if item.note}
								<div class="truncate text-[11px] text-slate-500">{item.note}</div>
							{/if}
						</a>
						{#if editing}
							<button type="button" onclick={() => handleRemove(idx)} class="text-xs font-bold text-rose-500 hover:text-rose-700">삭제</button>
						{:else}
							<Icon icon="ph:arrow-up-right-bold" class="h-4 w-4 shrink-0 text-slate-400" />
						{/if}
					</div>
				{/each}
			</div>
		{:else}
			<p class="text-xs text-slate-400">연결된 관련 문서가 없습니다.</p>
		{/if}

		{#if editing}
			<div class="grid grid-cols-1 gap-2 rounded-xl border border-indigo-100 bg-indigo-50/50 p-3 sm:grid-cols-3">
				<input type="text" bind:value={newTitle} placeholder="문서 제목" class="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold" />
				<input type="text" bind:value={newUrl} placeholder="/v1/... 또는 https://..." class="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-bold" />
				<div class="flex gap-1.5">
					<input type="text" bind:value={newNote} placeholder="간단 설명 (선택)" class="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold" />
					<button type="button" disabled={saving} onclick={handleAdd} class="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-black text-white hover:bg-indigo-700">추가</button>
				</div>
			</div>
		{/if}
	</div>
{/if}
