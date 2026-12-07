<script lang="ts">
	import Icon from '@iconify/svelte';
	import type { BoardItem } from './types';

	interface Props {
		boards: BoardItem[];
		editingBoardId: number | null;
		onCreate: () => void;
		onEdit: (board: BoardItem) => void;
	}

	let { boards, editingBoardId, onCreate, onEdit }: Props = $props();

	function getLayoutBadge(type?: string): { label: string; class: string } {
		switch (type) {
			case 'gallery':
				return { label: '갤러리형', class: 'bg-amber-50 text-amber-700 border-amber-200' };
			case 'blog':
				return { label: '블로그형', class: 'bg-purple-50 text-purple-700 border-purple-200' };
			default:
				return { label: '리스트형', class: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
		}
	}
</script>

<!-- 탭 1: 게시판 카드 목록 뷰 -->
<div class="space-y-4">
	{#if boards.length === 0}
		<div class="rounded-3xl border-2 border-dashed border-slate-200 bg-white p-12 text-center">
			<Icon icon="ph:clipboard-text-light" class="mx-auto mb-3 text-4xl text-slate-300" />
			<p class="text-sm font-bold text-slate-500">선택된 조건의 게시판 인스턴스가 없습니다.</p>
			<button
				onclick={onCreate}
				class="mt-4 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-blue-700"
			>
				첫 게시판 등록하기
			</button>
		</div>
	{:else}
		<!-- 반응형 카드 그리드: 모바일 세로 1열, 태블릿 2열, 데스크탑 3열 -->
		<div class="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
			{#each boards as b}
				{@const badge = getLayoutBadge(b.layout_type)}
				<div
					class="flex flex-col justify-between rounded-2xl border-2 bg-white p-6 shadow-sm transition-all hover:border-blue-400 {editingBoardId ===
					b.id
						? 'border-blue-600 ring-2 ring-blue-600/20'
						: 'border-slate-200'}"
				>
					<div>
						<div class="mb-2 flex items-center justify-between">
							<span
								class="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[11px] font-black text-slate-700 uppercase"
							>
								/{b.slug}
							</span>
							<div class="flex items-center gap-1.5">
								{#if b.is_active === false}
									<span
										class="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-black text-rose-700"
									>
										비활성
									</span>
								{/if}
								<span class="rounded-md border px-2.5 py-0.5 text-[10px] font-bold {badge.class}">
									{badge.label}
								</span>
							</div>
						</div>
						<h3 class="mt-1 text-xl font-black tracking-tight text-slate-900">{b.name}</h3>
						<p class="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-500">
							{b.description || '별도의 설명이 설정되지 않았습니다.'}
						</p>
					</div>

					<div
						class="mt-6 flex items-center justify-between gap-2 border-t border-slate-100 pt-4"
					>
						<div class="flex items-center gap-2 font-mono text-xs font-bold text-slate-400">
							<span>{b.items_per_page || 10}건</span>
							<span
								class="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-black text-slate-600"
							>
								R{b.min_read_rank ?? 0} / W{b.min_write_rank ?? 2}
							</span>
						</div>
						<div class="flex items-center gap-2">
							<button
								type="button"
								onclick={() => onEdit(b)}
								class="rounded-xl px-3 py-1.5 text-xs font-black text-blue-600 transition hover:bg-blue-50"
							>
								설정 수정
							</button>
							<a
								href="/v1/app/board/{b.slug}"
								class="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-black text-white shadow-sm transition hover:bg-blue-600"
								title="사용자 화면으로 이동"
							>
								<span>열기</span>
								<Icon icon="ph:arrow-right-bold" class="text-xs" />
							</a>
						</div>
					</div>
				</div>
			{/each}
		</div>
	{/if}
</div>
