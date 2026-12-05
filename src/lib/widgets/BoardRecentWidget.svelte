<script lang="ts">
	/**
	 * ============================================================================
	 * [실시간 최신 게시물 위젯 (src/lib/widgets/BoardRecentWidget.svelte)]
	 * ============================================================================
	 * 사용 예시 (HTML / custom/page / 게시판 본문 어디서든):
	 *   <div data-widget="board-recent" data-slug="notice" data-limit="5" data-title="최신 공지사항"></div>
	 *   <div data-widget="board-recent" data-slug="free" data-limit="4" data-layout="card"></div>
	 */
	import { onMount } from 'svelte';
	import Icon from '@iconify/svelte';
	import { getBoardPosts } from '$lib/api/board';
	import { formatDate } from '$lib/utils';

	let {
		slug = 'notice',
		limit = 5,
		title = '',
		layout = 'list',
		category = ''
	}: {
		slug?: string;
		limit?: number;
		title?: string;
		layout?: 'list' | 'card';
		category?: string;
	} = $props();

	let loading = $state(true);
	let errorText = $state('');
	let boardName = $state('');
	let posts = $state<any[]>([]);

	const displayTitle = $derived(title || boardName || `${slug} 최신글`);

	function isRecentPost(dateStr?: string | null): boolean {
		if (!dateStr) return false;
		const ts = new Date(dateStr).getTime();
		if (Number.isNaN(ts)) return false;
		return Date.now() - ts < 48 * 60 * 60 * 1000;
	}

	async function loadPosts() {
		loading = true;
		errorText = '';
		try {
			const params: Record<string, any> = {
				page: 0,
				size: Math.max(1, Math.min(20, Number(limit) || 5))
			};
			if (category) params.category = category;

			const res = await getBoardPosts(slug, params);
			boardName = res?.board?.name || res?.board_name || '';
			posts = Array.isArray(res?.post_list)
				? res.post_list
				: Array.isArray(res?.posts)
					? res.posts
					: Array.isArray(res?.items)
						? res.items
						: [];
		} catch (err: any) {
			const status = err?.status || err?.response?.status;
			errorText =
				status === 403
					? '이 게시판의 열람 권한이 없습니다.'
					: status === 404
						? `게시판(${slug})을 찾을 수 없습니다.`
						: '최신 게시물을 불러오지 못했습니다.';
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		loadPosts();
	});
</script>

<section class="not-prose my-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
	<!-- 헤더 -->
	<header class="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-4 py-3">
		<div class="flex min-w-0 items-center gap-2">
			<span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
				<Icon icon="ph:newspaper-bold" class="h-4 w-4" />
			</span>
			<h3 class="truncate text-sm font-black text-slate-900">{displayTitle}</h3>
			<span class="hidden rounded-md bg-slate-200/70 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-500 sm:inline">
				LIVE
			</span>
		</div>
		<a
			href="/v1/app/board/{slug}"
			class="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-slate-500 transition hover:bg-white hover:text-blue-600"
		>
			<span>전체보기</span>
			<Icon icon="ph:caret-right-bold" class="h-3.5 w-3.5" />
		</a>
	</header>

	<!-- 본문 -->
	{#if loading}
		<div class="space-y-2.5 p-4">
			{#each Array(Math.min(limit, 4)) as _, i (i)}
				<div class="h-9 animate-pulse rounded-xl bg-slate-100"></div>
			{/each}
		</div>
	{:else if errorText}
		<div class="flex items-center gap-2 px-4 py-6 text-xs font-bold text-slate-400">
			<Icon icon="ph:lock-simple-bold" class="h-4 w-4 shrink-0 text-slate-300" />
			<span>{errorText}</span>
		</div>
	{:else if posts.length === 0}
		<div class="px-4 py-6 text-center text-xs font-bold text-slate-400">
			등록된 게시물이 없습니다.
		</div>
	{:else if layout === 'card'}
		<div class="grid grid-cols-1 gap-2.5 p-3.5 sm:grid-cols-2">
			{#each posts as item (item.id)}
				<a
					href="/v1/app/board/{slug}/{item.id}"
					class="group flex flex-col justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 transition hover:border-blue-300 hover:bg-white hover:shadow-xs"
				>
					<div class="space-y-1">
						<div class="flex items-center gap-1.5">
							{#if item.category}
								<span class="rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-600">
									{item.category}
								</span>
							{/if}
							{#if isRecentPost(item.create_date || item.created_at)}
								<span class="rounded-md bg-rose-500 px-1.5 py-0.5 text-[9px] font-black text-white">
									NEW
								</span>
							{/if}
						</div>
						<div class="line-clamp-2 text-xs font-black text-slate-800 group-hover:text-blue-600 sm:text-sm">
							{item.subject || item.title}
						</div>
					</div>
					<div class="flex items-center justify-between text-[11px] font-semibold text-slate-400">
						<span>{formatDate(item.create_date || item.created_at)}</span>
						<span class="inline-flex items-center gap-1">
							<Icon icon="ph:eye-bold" class="h-3 w-3" />
							{item.view_count ?? 0}
						</span>
					</div>
				</a>
			{/each}
		</div>
	{:else}
		<ul class="divide-y divide-slate-100">
			{#each posts as item (item.id)}
				<li>
					<a
						href="/v1/app/board/{slug}/{item.id}"
						class="group flex items-center justify-between gap-3 px-4 py-2.5 transition hover:bg-slate-50"
					>
						<div class="flex min-w-0 items-center gap-2">
							{#if item.category}
								<span class="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
									{item.category}
								</span>
							{/if}
							<span class="truncate text-xs font-bold text-slate-800 group-hover:text-blue-600 sm:text-sm">
								{item.subject || item.title}
							</span>
							{#if isRecentPost(item.create_date || item.created_at)}
								<span class="shrink-0 rounded-md bg-rose-500 px-1.5 py-0.5 text-[9px] font-black text-white">
									N
								</span>
							{/if}
						</div>
						<span class="shrink-0 font-mono text-[11px] font-semibold text-slate-400">
							{formatDate(item.create_date || item.created_at)}
						</span>
					</a>
				</li>
			{/each}
		</ul>
	{/if}
</section>
