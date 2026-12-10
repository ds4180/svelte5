<script lang="ts">
	/**
	 * PageInfoModals.svelte
	 * @description PageEngine 보조 모달 3종 (수정 이력 롤백 · 열람자 현황 · QR 공유)
	 */
	import SafeHtml from '$lib/components/SafeHtml.svelte';
	import QrCodeCard from '$lib/components/qr/QrCodeCard.svelte';
	import { toast } from '$lib/runes/toast.svelte';
	import type { PageItem, PageRevisionItem } from '$lib/api/page';
	import Icon from '@iconify/svelte';

	interface ViewerEntry {
		username?: string;
		real_name?: string;
		viewed_at?: string;
		created_at?: string;
	}

	let {
		page = null,
		pageShareUrl = '',
		showRevisionsModal = $bindable(false),
		loadingRevisions = false,
		revisions = [],
		restoringRevId = null,
		onRestoreRevision,
		showViewersModal = $bindable(false),
		loadingViewers = false,
		viewersList = [],
		showPageQrModal = $bindable(false)
	}: {
		page?: PageItem | null;
		pageShareUrl?: string;
		showRevisionsModal?: boolean;
		loadingRevisions?: boolean;
		revisions?: PageRevisionItem[];
		restoringRevId?: number | null;
		onRestoreRevision?: (rev: PageRevisionItem) => void;
		showViewersModal?: boolean;
		loadingViewers?: boolean;
		viewersList?: ViewerEntry[];
		showPageQrModal?: boolean;
	} = $props();

	let previewRevision = $state<PageRevisionItem | null>(null);
</script>

<!-- 🕒 수정 이력(버전 히스토리) & 1클릭 롤백 모달 -->
{#if showRevisionsModal}
	<div
		class="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
		role="dialog"
		aria-modal="true"
	>
		<div class="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-3xl border-2 border-slate-200 bg-white p-6 shadow-2xl">
			<div class="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
				<h3 class="flex items-center gap-2 text-base font-black text-slate-900">
					<Icon icon="ph:clock-counter-clockwise-bold" class="text-indigo-600" />
					<span>페이지 수정 이력 · 1클릭 롤백 ({revisions.length}건)</span>
				</h3>
				<button
					type="button"
					onclick={() => (showRevisionsModal = false)}
					class="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
				>
					<Icon icon="ph:x-bold" class="h-5 w-5" />
				</button>
			</div>

			<div class="flex-1 space-y-3 overflow-y-auto">
				{#if loadingRevisions}
					<div class="py-12 text-center text-xs font-bold text-slate-400">수정 이력을 불러오는 중...</div>
				{:else if revisions.length === 0}
					<div class="rounded-2xl border-2 border-dashed border-slate-200 py-12 text-center text-xs font-bold text-slate-400">
						저장된 이전 버전 이력이 아직 없습니다. 페이지를 수정하면 이전 버전이 자동 스냅샷됩니다.
					</div>
				{:else}
					{#each revisions as rev (rev.id)}
						<div class="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
							<div class="flex flex-wrap items-center justify-between gap-2">
								<div class="flex flex-wrap items-center gap-2">
									<span class="rounded-md bg-indigo-100 px-2 py-0.5 text-[10px] font-black text-indigo-700">
										{rev.reason}
									</span>
									<span class="text-xs font-black text-slate-900">{rev.title}</span>
									<span class="text-[11px] font-bold text-slate-400">
										{rev.editor_name} · {rev.created_at ? new Date(rev.created_at).toLocaleString('ko-KR') : '-'}
									</span>
								</div>
								<div class="flex items-center gap-1.5">
									<button
										type="button"
										onclick={() => (previewRevision = previewRevision?.id === rev.id ? null : rev)}
										class="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
									>
										{previewRevision?.id === rev.id ? '미리보기 닫기' : '내용 보기'}
									</button>
									<button
										type="button"
										disabled={restoringRevId !== null}
										onclick={() => onRestoreRevision?.(rev)}
										class="rounded-lg bg-indigo-600 px-3 py-1 text-[11px] font-black text-white hover:bg-indigo-700 disabled:opacity-40"
									>
										{restoringRevId === rev.id ? '복원 중...' : '이 버전으로 롤백'}
									</button>
								</div>
							</div>
							{#if rev.content_preview}
								<p class="line-clamp-2 text-[11px] text-slate-500">{rev.content_preview}</p>
							{/if}
							{#if previewRevision?.id === rev.id}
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

<!-- 👥 열람자 현황판 모달 -->
{#if showViewersModal}
	<div
		class="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
		role="dialog"
		aria-modal="true"
	>
		<div class="flex max-h-[80vh] w-full max-w-lg flex-col rounded-3xl border-2 border-slate-200 bg-white p-6 shadow-2xl">
			<div class="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
				<h3 class="flex items-center gap-2 text-base font-black text-slate-900">
					<Icon icon="ph:users-three-bold" class="text-blue-600" />
					<span>열람 확인 (log) · {viewersList.length}건</span>
				</h3>
				<button
					type="button"
					onclick={() => (showViewersModal = false)}
					class="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100"
				>
					<Icon icon="ph:x-bold" class="h-5 w-5" />
				</button>
			</div>
			<div class="flex-1 space-y-2 overflow-y-auto">
				{#if loadingViewers}
					<div class="py-10 text-center text-xs font-bold text-slate-400">열람자 이력을 불러오는 중...</div>
				{:else if viewersList.length === 0}
					<div class="py-10 text-center text-xs font-bold text-slate-400">기록된 열람자 이력이 아직 없습니다.</div>
				{:else}
					{#each viewersList as v, idx (`${v.username || idx}-${v.viewed_at || v.created_at || idx}`)}
						<div class="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
							<span class="font-black text-slate-800">{v.real_name || v.username || '방문자'}</span>
							<span class="font-mono text-[11px] font-bold text-slate-500">
								{v.viewed_at || v.created_at ? new Date(v.viewed_at || v.created_at || '').toLocaleString('ko-KR') : '-'}
							</span>
						</div>
					{/each}
				{/if}
			</div>
		</div>
	</div>
{/if}

<!-- 🔲 페이지 공유 QR 코드 모달 -->
{#if showPageQrModal && page}
	<div
		class="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
		role="dialog"
		aria-modal="true"
	>
		<div class="w-full max-w-sm space-y-4 rounded-3xl border-2 border-slate-200 bg-white p-6 shadow-2xl">
			<div class="flex items-center justify-between border-b border-slate-100 pb-3">
				<h3 class="flex items-center gap-2 text-base font-black text-slate-900">
					<Icon icon="ph:qr-code-bold" class="text-emerald-600" />
					<span>페이지 QR 공유</span>
				</h3>
				<button
					type="button"
					onclick={() => (showPageQrModal = false)}
					class="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100"
				>
					<Icon icon="ph:x-bold" class="h-5 w-5" />
				</button>
			</div>
			<div class="flex justify-center">
				<QrCodeCard
					value={pageShareUrl}
					title={page.title}
					subtitle="스캔하여 안내 페이지 열기"
					size={220}
					centerText="PAGE"
					downloadName={`page_${page.slug}_qr`}
				/>
			</div>
			<div class="flex items-center gap-2">
				<input
					type="text"
					readonly
					value={pageShareUrl}
					class="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[11px] font-bold text-slate-600"
				/>
				<button
					type="button"
					onclick={() => {
						if (navigator.clipboard && pageShareUrl) {
							navigator.clipboard.writeText(pageShareUrl);
							toast.success('페이지 주소가 복사되었습니다.');
						}
					}}
					class="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-black text-white hover:bg-blue-600"
				>
					복사
				</button>
			</div>
		</div>
	</div>
{/if}
