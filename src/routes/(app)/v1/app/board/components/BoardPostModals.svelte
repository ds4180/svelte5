<script lang="ts">
	/**
	 * ============================================================================
	 * [게시글 상세 도구 모달 (수정 이력·1클릭 롤백 + QR 공유)]
	 * ============================================================================
	 */
	import { browser } from '$app/environment';
	import Icon from '@iconify/svelte';
	import QrCodeCard from '$lib/components/qr/QrCodeCard.svelte';
	import SafeHtml from '$lib/components/SafeHtml.svelte';
	import { toast } from '$lib/runes/toast.svelte';
	import { formatApiError } from '$lib/utils/error';
	import { getPostRevisions, restorePostRevision, type PostRevisionItem } from '$lib/api/board';

	interface Props {
		postId: number | string;
		postTitle: string;
		boardSlug: string;
		showRevisions: boolean;
		showQrModal: boolean;
		onRestored?: () => void;
	}

	let {
		postId,
		postTitle,
		boardSlug,
		showRevisions = $bindable(false),
		showQrModal = $bindable(false),
		onRestored
	}: Props = $props();

	let loadingRevs = $state(false);
	let restoringId = $state<number | null>(null);
	let revisions = $state<PostRevisionItem[]>([]);
	let previewRev = $state<PostRevisionItem | null>(null);

	const shareUrl = $derived(
		browser ? `${window.location.origin}/v1/app/board/${boardSlug}/${postId}` : ''
	);

	$effect(() => {
		if (showRevisions && postId) {
			previewRev = null;
			loadingRevs = true;
			getPostRevisions(postId)
				.then((res) => {
					revisions = res.revisions || [];
				})
				.catch((e) => {
					toast.error('수정 이력 조회 실패: ' + formatApiError(e));
				})
				.finally(() => {
					loadingRevs = false;
				});
		}
	});

	async function handleRestore(rev: PostRevisionItem) {
		if (restoringId !== null) return;
		if (
			!confirm(
				`이 버전(${rev.created_at ? new Date(rev.created_at).toLocaleString('ko-KR') : '#' + rev.id})으로 롤백하시겠습니까?\n(현재 글도 자동으로 이력에 백업됩니다.)`
			)
		) {
			return;
		}
		restoringId = rev.id;
		try {
			await restorePostRevision(postId, rev.id);
			toast.success('선택한 버전으로 복원되었습니다.');
			showRevisions = false;
			onRestored?.();
		} catch (e) {
			toast.error('롤백 실패: ' + formatApiError(e));
		} finally {
			restoringId = null;
		}
	}

	function copyShareLink() {
		if (!shareUrl || !navigator.clipboard) return;
		navigator.clipboard.writeText(shareUrl);
		toast.success('게시글 주소가 복사되었습니다.');
	}
</script>

<!-- 🕒 게시글 수정 이력 · 1클릭 롤백 모달 -->
{#if showRevisions}
	<div class="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs" role="dialog" aria-modal="true">
		<div class="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-3xl border-2 border-slate-200 bg-white p-6 shadow-2xl">
			<div class="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
				<h3 class="flex items-center gap-2 text-base font-black text-slate-900">
					<Icon icon="ph:clock-counter-clockwise-bold" class="text-indigo-600" />
					<span>게시글 수정 이력 · 1클릭 롤백 ({revisions.length}건)</span>
				</h3>
				<button type="button" onclick={() => (showRevisions = false)} class="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
					<Icon icon="ph:x-bold" class="h-5 w-5" />
				</button>
			</div>

			<div class="flex-1 overflow-y-auto space-y-3">
				{#if loadingRevs}
					<div class="py-12 text-center text-xs font-bold text-slate-400">수정 이력을 불러오는 중...</div>
				{:else if revisions.length === 0}
					<div class="rounded-2xl border-2 border-dashed border-slate-200 py-12 text-center text-xs font-bold text-slate-400">
						저장된 이전 버전이 아직 없습니다. 글을 수정하면 이전 버전이 자동 스냅샷됩니다.
					</div>
				{:else}
					{#each revisions as rev (rev.id)}
						<div class="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
							<div class="flex flex-wrap items-center justify-between gap-2">
								<div class="flex flex-wrap items-center gap-2">
									<span class="rounded-md bg-indigo-100 px-2 py-0.5 text-[10px] font-black text-indigo-700">{rev.reason}</span>
									<span class="text-xs font-black text-slate-900">{rev.title}</span>
									<span class="text-[11px] font-bold text-slate-400">
										{rev.editor_name} · {rev.created_at ? new Date(rev.created_at).toLocaleString('ko-KR') : '-'}
									</span>
								</div>
								<div class="flex items-center gap-1.5">
									<button
										type="button"
										onclick={() => (previewRev = previewRev?.id === rev.id ? null : rev)}
										class="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
									>
										{previewRev?.id === rev.id ? '미리보기 닫기' : '내용 보기'}
									</button>
									<button
										type="button"
										disabled={restoringId !== null}
										onclick={() => handleRestore(rev)}
										class="rounded-lg bg-indigo-600 px-3 py-1 text-[11px] font-black text-white hover:bg-indigo-700 disabled:opacity-40"
									>
										{restoringId === rev.id ? '복원 중...' : '이 버전으로 롤백'}
									</button>
								</div>
							</div>
							{#if rev.content_preview}
								<p class="text-[11px] text-slate-500 line-clamp-2">{rev.content_preview}</p>
							{/if}
							{#if previewRev?.id === rev.id}
								<div class="mt-2 max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white p-4">
									<SafeHtml html={rev.content} class="prose prose-sm prose-slate max-w-none" />
								</div>
							{/if}
						</div>
					{/each}
				{/if}
			</div>
		</div>
	</div>
{/if}

<!-- 🔲 게시글 공유 QR 코드 모달 -->
{#if showQrModal}
	<div class="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs" role="dialog" aria-modal="true">
		<div class="w-full max-w-sm rounded-3xl border-2 border-slate-200 bg-white p-6 shadow-2xl space-y-4">
			<div class="flex items-center justify-between border-b border-slate-100 pb-3">
				<h3 class="flex items-center gap-2 text-base font-black text-slate-900">
					<Icon icon="ph:qr-code-bold" class="text-emerald-600" />
					<span>게시글 QR 공유</span>
				</h3>
				<button type="button" onclick={() => (showQrModal = false)} class="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
					<Icon icon="ph:x-bold" class="h-5 w-5" />
				</button>
			</div>

			<div class="flex justify-center">
				<QrCodeCard
					value={shareUrl}
					title={postTitle}
					subtitle="스캔하여 게시글 바로 열기"
					size={220}
					centerText="POST"
					downloadName={`post_${postId}_qr`}
				/>
			</div>

			<div class="flex items-center gap-2">
				<input type="text" readonly value={shareUrl} class="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[11px] font-bold text-slate-600" />
				<button type="button" onclick={copyShareLink} class="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-black text-white hover:bg-blue-600">
					복사
				</button>
			</div>
		</div>
	</div>
{/if}
