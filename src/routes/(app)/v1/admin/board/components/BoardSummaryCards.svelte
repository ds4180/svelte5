<script lang="ts">
	import Icon from '@iconify/svelte';

	interface Props {
		loading: boolean;
		filterLayout: 'ALL' | 'list' | 'gallery' | 'blog';
		countTotal: number;
		countList: number;
		countGallery: number;
		countBlog: number;
		onSelectFilter: (layout: 'ALL' | 'list' | 'gallery' | 'blog') => void;
	}

	let {
		loading,
		filterLayout,
		countTotal,
		countList,
		countGallery,
		countBlog,
		onSelectFilter
	}: Props = $props();
</script>

<!-- 2. 알림/요약 지표 카드 (최대 4개, 최소 1개 규격) -->
<section class="grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-5 xl:grid-cols-4">
	<!-- 카드 1: 전체 게시판 -->
	<button
		onclick={() => onSelectFilter('ALL')}
		class="group relative w-full overflow-hidden rounded-[1.75rem] border-2 bg-white p-5 text-left shadow-sm transition {filterLayout ===
		'ALL'
			? 'border-blue-500 bg-blue-50/20 ring-2 ring-blue-500/20'
			: 'border-slate-100 hover:border-blue-300'}"
	>
		<div class="mb-3 flex w-full items-center justify-between gap-2">
			<span
				class="min-w-0 truncate text-xs font-black tracking-widest text-slate-400 uppercase group-hover:text-blue-600"
				>Total Boards</span
			>
			<div
				class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 transition-transform group-hover:scale-110"
			>
				<Icon icon="ph:squares-four-bold" class="text-2xl" />
			</div>
		</div>
		<div class="text-3xl font-black tracking-tight text-slate-900">
			{loading ? '...' : countTotal}
			<span class="ml-1 text-sm font-bold text-slate-400">개 인스턴스</span>
		</div>
		<div class="mt-2 flex items-center gap-2 text-xs font-bold text-blue-600">
			<span class="rounded-lg bg-blue-50 px-2 py-0.5 font-mono">가동률 100%</span>
			<span class="font-normal text-slate-400">전체 클러스터</span>
		</div>
	</button>

	<!-- 카드 2: 표준 리스트형 -->
	<button
		onclick={() => onSelectFilter('list')}
		class="group relative w-full overflow-hidden rounded-[1.75rem] border-2 bg-white p-5 text-left shadow-sm transition {filterLayout ===
		'list'
			? 'border-emerald-500 bg-emerald-50/20 ring-2 ring-emerald-500/20'
			: 'border-slate-100 hover:border-emerald-300'}"
	>
		<div class="mb-3 flex w-full items-center justify-between gap-2">
			<span
				class="min-w-0 truncate text-xs font-black tracking-widest text-slate-400 uppercase group-hover:text-emerald-600"
				>List Layout</span
			>
			<div
				class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 transition-transform group-hover:scale-110"
			>
				<Icon icon="ph:list-bullets-bold" class="text-2xl" />
			</div>
		</div>
		<div class="text-3xl font-black tracking-tight text-slate-900">
			{loading ? '...' : countList}
			<span class="ml-1 text-sm font-bold text-slate-400">개 목록형</span>
		</div>
		<div class="mt-2 flex items-center gap-2 text-xs font-bold text-emerald-600">
			<span class="rounded-lg bg-emerald-50 px-2 py-0.5 font-mono">공지·사내게시</span>
			<span class="font-normal text-slate-400">표준 목록</span>
		</div>
	</button>

	<!-- 카드 3: 갤러리/사진형 -->
	<button
		onclick={() => onSelectFilter('gallery')}
		class="group relative w-full overflow-hidden rounded-[1.75rem] border-2 bg-white p-5 text-left shadow-sm transition {filterLayout ===
		'gallery'
			? 'border-amber-500 bg-amber-50/20 ring-2 ring-amber-500/20'
			: 'border-slate-100 hover:border-amber-300'}"
	>
		<div class="mb-3 flex w-full items-center justify-between gap-2">
			<span
				class="min-w-0 truncate text-xs font-black tracking-widest text-slate-400 uppercase group-hover:text-amber-600"
				>Gallery Layout</span
			>
			<div
				class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 transition-transform group-hover:scale-110"
			>
				<Icon icon="ph:image-square-bold" class="text-2xl" />
			</div>
		</div>
		<div class="text-3xl font-black tracking-tight text-slate-900">
			{loading ? '...' : countGallery}
			<span class="ml-1 text-sm font-bold text-slate-400">개 갤러리</span>
		</div>
		<div class="mt-2 flex items-center gap-2 text-xs font-bold text-amber-600">
			<span class="rounded-lg bg-amber-50 px-2 py-0.5 font-mono">현장 사진·미디어</span>
			<span class="font-normal text-slate-400">카드 뷰</span>
		</div>
	</button>

	<!-- 카드 4: 블로그/피드형 -->
	<button
		onclick={() => onSelectFilter('blog')}
		class="group relative w-full overflow-hidden rounded-[1.75rem] border-2 bg-white p-5 text-left shadow-sm transition {filterLayout ===
		'blog'
			? 'border-purple-500 bg-purple-50/20 ring-2 ring-purple-500/20'
			: 'border-slate-100 hover:border-purple-300'}"
	>
		<div class="mb-3 flex w-full items-center justify-between gap-2">
			<span
				class="min-w-0 truncate text-xs font-black tracking-widest text-slate-400 uppercase group-hover:text-purple-600"
				>Blog Layout</span
			>
			<div
				class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-purple-50 text-purple-600 transition-transform group-hover:scale-110"
			>
				<Icon icon="ph:article-medium-bold" class="text-2xl" />
			</div>
		</div>
		<div class="text-3xl font-black tracking-tight text-slate-900">
			{loading ? '...' : countBlog}
			<span class="ml-1 text-sm font-bold text-slate-400">개 피드형</span>
		</div>
		<div class="mt-2 flex items-center gap-2 text-xs font-bold text-purple-600">
			<span class="rounded-lg bg-purple-50 px-2 py-0.5 font-mono">주간 보고서</span>
			<span class="font-normal text-slate-400">본문 요약</span>
		</div>
	</button>
</section>
