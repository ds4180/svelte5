<script lang="ts">
	/**
	 * @file (app)/v1/pages/unread/+page.svelte
	 * @description 전체 게시판 통합 안 읽은 글 모아보기 (Slack Unreads 스타일)
	 */
	import { onMount } from 'svelte';
	import * as api from '$lib/api/board';
	import type { UnreadBoardCount, UnreadPostItem } from '$lib/api/board';
	import { getAuthContext } from '$lib/runes/auth.svelte';
	import { toast } from '$lib/runes/toast.svelte';
	import { getSiteTitle } from '$lib/config/site';
	import { formatDate } from '$lib/utils';
	import { formatApiError } from '$lib/utils/error';
	import { extractFirstImage, stripHtml } from '../../app/board/layouts/boardUtils';
	import Icon from '@iconify/svelte';

	const auth = getAuthContext();

	function formatLocalIsoDate(d: Date): string {
		const y = d.getFullYear();
		const m = String(d.getMonth() + 1).padStart(2, '0');
		const day = String(d.getDate()).padStart(2, '0');
		return `${y}-${m}-${day}`;
	}

	function getMonthsAgoIsoDate(months: number): string {
		const d = new Date();
		d.setMonth(d.getMonth() - months);
		return formatLocalIsoDate(d);
	}

	let items = $state<UnreadPostItem[]>([]);
	let boardCounts = $state<UnreadBoardCount[]>([]);
	let total = $state(0);
	let allTotal = $state(0);

	let selectedBoardSlug = $state('');
	const dateFrom = getMonthsAgoIsoDate(3);
	const dateTo = formatLocalIsoDate(new Date());
	let sort = $state<'latest' | 'oldest'>('latest');
	let keyword = $state('');
	let page = $state(1);
	const pageSize = 30;

	let loading = $state(true);
	let markingAll = $state(false);
	let markingPostId = $state<number | null>(null);

	const totalPages = $derived(Math.max(1, Math.ceil(total / pageSize)));

	async function loadUnread(resetPage = false) {
		if (!auth.user) {
			loading = false;
			return;
		}
		if (resetPage) page = 1;
		loading = true;
		try {
			const query: Record<string, any> = {
				page: Math.max(0, page - 1),
				size: pageSize,
				sort
			};
			if (selectedBoardSlug.trim()) query.board_slug = selectedBoardSlug.trim();
			if (dateFrom.trim()) query.date_from = dateFrom.trim();
			if (dateTo.trim()) query.date_to = dateTo.trim();
			if (keyword.trim()) query.keyword = keyword.trim();

			const res = await api.getAllUnreadPosts(query);
			items = res?.items || [];
			boardCounts = res?.board_counts || [];
			total = Number(res?.total || 0);
			allTotal = Number(res?.all_total || 0);
		} catch (e) {
			toast.error('안 읽은 글 조회 실패: ' + formatApiError(e));
		} finally {
			loading = false;
		}
	}

	async function handleMarkAllRead() {
		if (markingAll || total === 0) return;
		if (!confirm('안 읽은 게시글을 모두 읽음으로 표시할까요?')) return;
		markingAll = true;
		try {
			const body: Record<string, string> = {};
			if (selectedBoardSlug.trim()) body.board_slug = selectedBoardSlug.trim();
			if (dateFrom.trim()) body.date_from = dateFrom.trim();
			if (dateTo.trim()) body.date_to = dateTo.trim();

			const res = await api.markAllUnreadPostsRead(body);
			const cnt = Number(res?.marked_count || 0);
			if (cnt > 0) {
				toast.success(`게시글 ${cnt}건을 읽음 처리했습니다.`);
			} else {
				toast.info('읽지 않은 게시글이 없습니다.');
			}
			await loadUnread(true);
		} catch (e) {
			toast.error('일괄 읽음 처리 실패: ' + formatApiError(e));
		} finally {
			markingAll = false;
		}
	}

	async function handleMarkSingleRead(post: UnreadPostItem) {
		if (markingPostId === post.id) return;
		markingPostId = post.id;
		try {
			await api.markSinglePostRead(post.id);
			items = items.filter((item) => item.id !== post.id);
			total = Math.max(0, total - 1);
			allTotal = Math.max(0, allTotal - 1);
			boardCounts = boardCounts
				.map((b) => (b.slug === post.board_slug ? { ...b, count: Math.max(0, b.count - 1) } : b))
				.filter((b) => b.count > 0);
		} catch (e) {
			toast.error('읽음 처리 실패: ' + formatApiError(e));
		} finally {
			markingPostId = null;
		}
	}

	onMount(() => {
		loadUnread(true);
	});
</script>

<svelte:head>
	<title>{getSiteTitle('안 읽은 글 모아보기')}</title>
</svelte:head>

<div class="mx-auto max-w-6xl space-y-6 px-4 py-6 pb-28 font-['Noto_Sans_KR','Outfit'] md:px-6 md:pb-12">
	<!-- 헤더 -->
	<header class="flex flex-col justify-between gap-4 border-b-2 border-slate-900 pb-6 md:flex-row md:items-end md:border-b-4">
		<div>
			<div class="flex items-center gap-2">
				<span class="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1 text-[11px] font-black tracking-wider text-sky-400">
					<Icon icon="ph:tray-bold" class="h-3.5 w-3.5" />
					<span>통합 미열람함</span>
				</span>
				<span class="text-xs font-bold text-slate-500">총 {allTotal}건</span>
			</div>
			<h1 class="mt-2 text-2xl font-black tracking-tight text-slate-900 md:text-3xl">
				안 읽은 글 <span class="text-blue-600">모아보기</span>
			</h1>
			<p class="mt-1 text-xs font-medium text-slate-500 md:text-sm">
				접근 가능한 모든 게시판의 읽지 않은 글을 한곳에서 확인하고 읽음 처리합니다.
			</p>
		</div>

		<div class="flex flex-wrap items-center gap-2">
			<button
				type="button"
				onclick={() => loadUnread(false)}
				disabled={loading}
				class="inline-flex h-10 items-center gap-1.5 rounded-xl border-2 border-slate-200 bg-white px-3.5 text-xs font-black text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
			>
				<Icon icon="ph:arrows-clockwise-bold" class="h-4 w-4 {loading ? 'animate-spin' : ''}" />
				<span>새로고침</span>
			</button>
			<button
				type="button"
				onclick={handleMarkAllRead}
				disabled={markingAll || total === 0}
				class="inline-flex h-10 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-black text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-40"
			>
				<Icon icon="ph:checks-bold" class="h-4 w-4" />
				<span>{markingAll ? '처리 중...' : '모두 읽음 처리'}</span>
			</button>
		</div>
	</header>

	{#if !auth.user}
		<div class="rounded-3xl border-2 border-dashed border-slate-200 bg-white p-12 text-center">
			<p class="text-sm font-bold text-slate-500">로그인 후 이용 가능합니다.</p>
			<a
				href="/login?redirect=/v1/pages/unread"
				class="mt-4 inline-flex items-center rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-black text-white"
			>
				로그인하기
			</a>
		</div>
	{:else}
		<!-- 게시판별 필터 칩 + 날짜/검색 바 -->
		<section class="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
			<div class="flex flex-wrap items-center gap-1.5">
				<button
					type="button"
					onclick={() => {
						selectedBoardSlug = '';
						loadUnread(true);
					}}
					class="rounded-xl px-3 py-1.5 text-xs font-black transition {selectedBoardSlug === ''
						? 'bg-slate-900 text-white'
						: 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'}"
				>
					전체 ({allTotal})
				</button>
				{#each boardCounts as bc (bc.slug)}
					<button
						type="button"
						onclick={() => {
							selectedBoardSlug = bc.slug;
							loadUnread(true);
						}}
						class="rounded-xl px-3 py-1.5 text-xs font-bold transition {selectedBoardSlug === bc.slug
							? 'bg-blue-600 text-white'
							: 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}"
					>
						{bc.name} ({bc.count})
					</button>
				{/each}
			</div>

			<form
				onsubmit={(e) => {
					e.preventDefault();
					loadUnread(true);
				}}
				class="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs"
			>
				<div class="flex items-center gap-1.5">
					<input
						type="date"
						value={dateFrom}
						disabled
						aria-label="조회 시작일 (3개월 고정)"
						class="cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-2.5 py-1.5 text-xs font-bold text-slate-500 opacity-80"
					/>
					<span class="text-slate-400">~</span>
					<input
						type="date"
						value={dateTo}
						disabled
						aria-label="조회 종료일 (오늘 고정)"
						class="cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-2.5 py-1.5 text-xs font-bold text-slate-500 opacity-80"
					/>
				</div>

				<select
					bind:value={sort}
					onchange={() => loadUnread(true)}
					aria-label="생성일 정렬"
					class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 focus:border-blue-500 focus:bg-white focus:outline-none"
				>
					<option value="latest">생성일: 최신순</option>
					<option value="oldest">생성일: 오래된순</option>
				</select>

				<div class="relative flex-1 min-w-[180px]">
					<input
						type="text"
						bind:value={keyword}
						placeholder="제목, 내용, 작성자 검색..."
						class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
					/>
				</div>
				<button
					type="submit"
					class="rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-black text-white hover:bg-blue-600"
				>
					검색
				</button>
			</form>
		</section>

		<!-- 목록 -->
		{#if loading}
			<div class="flex h-56 flex-col items-center justify-center gap-3 rounded-3xl border border-slate-200 bg-white">
				<div class="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent"></div>
				<p class="text-xs font-bold text-slate-400">안 읽은 글을 불러오는 중...</p>
			</div>
		{:else if items.length === 0}
			<div class="flex h-60 flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-slate-200 bg-white p-8 text-center">
				<Icon icon="ph:check-circle-duotone" class="text-5xl text-emerald-500" />
				<p class="text-base font-black text-slate-700">모든 글을 확인했습니다.</p>
				<p class="text-xs text-slate-400">현재 조건에 해당하는 읽지 않은 게시글이 없습니다.</p>
			</div>
		{:else}
			<div class="flex flex-col gap-5">
				{#each items as item (item.id)}
					{@const thumb = extractFirstImage(item.content)}
					{@const excerpt = item.summary_line || stripHtml(item.content) || '본문 내용이 없습니다.'}
					<article
						class="group flex flex-col gap-4 rounded-3xl border-2 border-slate-200 bg-white p-5 shadow-2xs transition hover:border-blue-400 hover:shadow-md sm:flex-row sm:items-stretch sm:p-6"
					>
						{#if thumb}
							<a
								href="/v1/app/board/{item.board_slug}/{item.id}?from=unread"
								class="aspect-[16/10] w-full shrink-0 overflow-hidden rounded-2xl bg-slate-100 sm:aspect-square sm:w-44"
							>
								<img
									src={thumb}
									alt={item.title}
									loading="lazy"
									class="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
								/>
							</a>
						{/if}

						<div class="flex min-w-0 flex-1 flex-col justify-between">
							<a href="/v1/app/board/{item.board_slug}/{item.id}?from=unread" class="block">
								<div class="mb-2 flex flex-wrap items-center justify-between gap-2">
									<div class="flex flex-wrap items-center gap-1.5">
										<span class="rounded-lg bg-blue-50 px-2.5 py-0.5 text-[11px] font-black text-blue-700">
											{item.board_name}
										</span>
										{#if item.category}
											<span class="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
												{item.category}
											</span>
										{/if}
										{#if item.require_read_receipt}
											<span class="rounded-lg bg-purple-600 px-2 py-0.5 text-[10px] font-black text-white">
												필독
											</span>
										{/if}
										<span class="rounded-lg bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-500">
											NO.{item.board_seq ?? item.id}
										</span>
									</div>
									<span class="text-[11px] font-bold text-slate-400">
										{formatDate(item.create_date)}
									</span>
								</div>

								<h2 class="line-clamp-2 text-lg font-black tracking-tight text-slate-900 transition-colors group-hover:text-blue-600 sm:text-xl">
									{item.title}
								</h2>

								<p class="mt-2 line-clamp-3 text-sm leading-relaxed text-slate-600">
									{excerpt}
								</p>
							</a>

							<div class="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs font-bold text-slate-400">
								<div class="flex items-center gap-3">
									<span class="inline-flex items-center gap-1.5 text-slate-600">
										<Icon icon="ph:user-bold" class="h-3.5 w-3.5 text-slate-400" />
										<span>{item.user_name || '작성자'}</span>
									</span>
									<span class="inline-flex items-center gap-1">
										<Icon icon="ph:eye-bold" class="h-3.5 w-3.5" />
										<span>조회 {item.view_count || 0}</span>
									</span>
								</div>

								<div class="flex items-center gap-2">
									<a
										href="/v1/app/board/{item.board_slug}/{item.id}?from=unread"
										class="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
									>
										<span>글 보기</span>
										<Icon icon="ph:arrow-right-bold" class="h-3.5 w-3.5" />
									</a>
									<button
										type="button"
										onclick={() => handleMarkSingleRead(item)}
										disabled={markingPostId === item.id}
										class="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-black text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50"
									>
										<Icon icon="ph:check-bold" class="h-3.5 w-3.5" />
										<span>{markingPostId === item.id ? '...' : '읽음'}</span>
									</button>
								</div>
							</div>
						</div>
					</article>
				{/each}
			</div>

			{#if totalPages > 1}
				<div class="flex items-center justify-center gap-2 pt-2">
					<button
						type="button"
						disabled={page <= 1}
						onclick={() => {
							page = Math.max(1, page - 1);
							loadUnread(false);
						}}
						class="rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 disabled:opacity-40"
					>
						이전
					</button>
					<span class="px-2 text-xs font-black text-slate-600">{page} / {totalPages}</span>
					<button
						type="button"
						disabled={page >= totalPages}
						onclick={() => {
							page = Math.min(totalPages, page + 1);
							loadUnread(false);
						}}
						class="rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 disabled:opacity-40"
					>
						다음
					</button>
				</div>
			{/if}
		{/if}
	{/if}
</div>
