<script lang="ts">
	/**
	 * ============================================================================
	 * [공용 네이버 밴드형 표정짓기 바 (src/lib/components/ReactionPickerBar.svelte)]
	 * ============================================================================
	 * - 게시판(ReactionEngine)과 CMS 페이지(ReactionWidget)가 공유하는 단일 UI 컴포넌트
	 * - 8종 표정짓기(👍 좋아요 · 👌 OK · ❤️ 최고예요 · 😂 웃겨요 · 👏 박수 · 😢 슬퍼요 · 😠 화나요 · 👎 싫어요)
	 * - 표정짓기 피커 + 눌린 표정 실시간 칩 원클릭 토글 + 표정 남긴 사람 명단(이모지별 필터) 지원
	 */
	import Icon from '@iconify/svelte';
	import { REACTION_EMOJIS, type ReactionEmojiOption } from '$lib/config/widgets';
	import type { ReactorItem } from '$lib/api/reaction';

	let {
		title = '',
		mode = 'emoji',
		showDislike = true,
		counts = {},
		myReaction = null,
		total = 0,
		reactors = [],
		disabled = false,
		loading = false,
		onSelect
	}: {
		title?: string;
		mode?: 'emoji' | 'basic';
		showDislike?: boolean;
		counts?: Record<string, number>;
		myReaction?: string | null;
		total?: number;
		reactors?: ReactorItem[];
		disabled?: boolean;
		loading?: boolean;
		onSelect: (reactionType: string) => void;
	} = $props();

	let pickerOpen = $state(false);
	let showReactors = $state(false);
	let reactorFilter = $state<string>('ALL');

	const availableOptions = $derived.by<ReactionEmojiOption[]>(() => {
		const base =
			mode === 'basic'
				? REACTION_EMOJIS.filter((r) => r.id === 'like' || r.id === 'dislike')
				: REACTION_EMOJIS;
		return showDislike ? base : base.filter((r) => r.id !== 'dislike');
	});

	const optionMap = $derived(new Map(REACTION_EMOJIS.map((r) => [r.id, r])));

	const myOption = $derived(myReaction ? optionMap.get(myReaction) || null : null);

	/** 카운트가 1 이상인 표정 칩 목록 (인기순) */
	const activeChips = $derived.by(() => {
		return Object.entries(counts || {})
			.filter(([, cnt]) => Number(cnt) > 0)
			.map(([id, cnt]) => {
				const meta = optionMap.get(id) || {
					id,
					emoji: '😊',
					label: id,
					activeClass: 'border-blue-500 bg-blue-50 text-blue-700'
				};
				return { ...meta, count: Number(cnt) };
			})
			.sort((a, b) => b.count - a.count);
	});

	const filteredReactors = $derived(
		reactorFilter === 'ALL'
			? reactors
			: reactors.filter((r) => r.reaction_type === reactorFilter)
	);

	function handlePick(id: string) {
		pickerOpen = false;
		onSelect(id);
	}
</script>

<div class="space-y-2.5">
	{#if title}
		<div class="text-xs font-black text-slate-800 sm:text-sm">{title}</div>
	{/if}

	<div class="flex flex-wrap items-center justify-between gap-2">
		<div class="flex flex-wrap items-center gap-1.5">
			{#if mode === 'basic'}
				{#each availableOptions as opt (opt.id)}
					{@const active = myReaction === opt.id}
					<button
						type="button"
						disabled={loading || disabled}
						onclick={() => onSelect(opt.id)}
						class="inline-flex items-center gap-1.5 rounded-xl border-2 px-3.5 py-1.5 text-xs font-black transition active:scale-95 disabled:opacity-50 {active
							? opt.activeClass
							: 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'}"
					>
						<span class="text-sm leading-none">{opt.emoji}</span>
						<span>{opt.label}</span>
						<span class="rounded-full bg-slate-100/90 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
							{counts?.[opt.id] ?? 0}
						</span>
					</button>
				{/each}
			{:else}
				<!-- 밴드형 표정짓기 메인 버튼 -->
				<button
					type="button"
					disabled={loading || disabled}
					onclick={() => (pickerOpen = !pickerOpen)}
					class="inline-flex items-center gap-1.5 rounded-xl border-2 px-3.5 py-1.5 text-xs font-black transition active:scale-95 disabled:opacity-50 {myOption
						? myOption.activeClass
						: 'border-slate-200 bg-white text-slate-700 hover:border-blue-400 hover:text-blue-600'}"
				>
					{#if myOption}
						<span class="text-base leading-none">{myOption.emoji}</span>
						<span>{myOption.label}</span>
					{:else}
						<Icon icon="ph:smiley-bold" class="h-4 w-4 text-amber-500" />
						<span>표정짓기</span>
					{/if}
					<Icon icon={pickerOpen ? 'ph:caret-up-bold' : 'ph:caret-down-bold'} class="h-3 w-3 opacity-60" />
				</button>

				<!-- 이미 눌린 표정 요약 칩 (클릭 시 동일 표정 즉시 공감/취소) -->
				{#each activeChips as chip (chip.id)}
					{@const isMine = myReaction === chip.id}
					<button
						type="button"
						disabled={loading || disabled}
						onclick={() => onSelect(chip.id)}
						title="{chip.label} ({chip.count}명)"
						class="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold transition active:scale-95 disabled:opacity-50 {isMine
							? chip.activeClass
							: 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white'}"
					>
						<span class="text-sm leading-none">{chip.emoji}</span>
						<span class="tabular-nums">{chip.count}</span>
					</button>
				{/each}
			{/if}
		</div>

		<!-- 우측: 총 참여 인원 / 명단 보기 토글 -->
		{#if total > 0}
			<button
				type="button"
				onclick={() => {
					showReactors = !showReactors;
					if (showReactors) reactorFilter = 'ALL';
				}}
				class="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-600 transition hover:border-blue-300 hover:text-blue-600"
			>
				<span>표정 {total}명</span>
				<Icon icon={showReactors ? 'ph:caret-up-bold' : 'ph:caret-down-bold'} class="h-3 w-3" />
			</button>
		{/if}
	</div>

	<!-- 표정 선택 피커 바 (8종 이모지) -->
	{#if mode === 'emoji' && pickerOpen}
		<div class="flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
			{#each availableOptions as opt (opt.id)}
				{@const active = myReaction === opt.id}
				<button
					type="button"
					disabled={loading || disabled}
					onclick={() => handlePick(opt.id)}
					class="flex flex-col items-center gap-0.5 rounded-xl border px-2.5 py-1.5 text-[10px] font-black transition hover:-translate-y-0.5 active:scale-95 disabled:opacity-50 {active
						? opt.activeClass
						: 'border-transparent bg-slate-50/80 text-slate-700 hover:border-slate-200 hover:bg-white'}"
				>
					<span class="text-xl leading-none">{opt.emoji}</span>
					<span>{opt.label}</span>
				</button>
			{/each}
		</div>
	{/if}

	<!-- 표정 남긴 사람 명단 패널 (이모지별 필터) -->
	{#if showReactors && reactors.length > 0}
		<div class="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs">
			<div class="mb-2 flex flex-wrap items-center gap-1">
				<button
					type="button"
					onclick={() => (reactorFilter = 'ALL')}
					class="rounded-lg px-2 py-0.5 text-[11px] font-black transition {reactorFilter === 'ALL'
						? 'bg-slate-900 text-white'
						: 'bg-white text-slate-600 ring-1 ring-slate-200'}"
				>
					전체 {reactors.length}
				</button>
				{#each activeChips as chip (chip.id)}
					<button
						type="button"
						onclick={() => (reactorFilter = chip.id)}
						class="rounded-lg px-2 py-0.5 text-[11px] font-black transition {reactorFilter === chip.id
							? 'bg-blue-600 text-white'
							: 'bg-white text-slate-600 ring-1 ring-slate-200'}"
					>
						{chip.emoji} {chip.count}
					</button>
				{/each}
			</div>

			<div class="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
				{#each filteredReactors as r (`${r.user_id}-${r.reaction_type}`)}
					{@const meta = optionMap.get(r.reaction_type)}
					<span class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-bold text-slate-700">
						<span>{meta?.emoji || '😊'}</span>
						<span>{r.display_name}</span>
					</span>
				{/each}
			</div>
		</div>
	{/if}
</div>
