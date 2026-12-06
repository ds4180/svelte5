<script lang="ts">
	/**
	 * ============================================================================
	 * [공식 관리자 5단계 표준 셸 컴포넌트 (lib/components/admin/AdminPageShell.svelte)]
	 * ============================================================================
	 * [1] 헤더 & 액션바 -> [2] 4px 다크 구분선 -> [3] 요약 지표 카드 -> [4] 탭 바 -> [5] 본문(pb-24)
	 */
	import type { Snippet } from 'svelte';
	import Icon from '@iconify/svelte';

	interface Props {
		badgeLabel: string;
		badgeIcon?: string;
		routePath?: string;
		titlePrefix: string;
		titleHighlight: string;
		subtitle?: string;
		loading?: boolean;
		onRefresh?: () => void;
		showAdminHome?: boolean;
		actions?: Snippet;
		summary?: Snippet;
		tabs?: Snippet;
		children: Snippet;
	}

	let {
		badgeLabel,
		badgeIcon = 'solar:shield-keyhole-bold-duotone',
		routePath = '',
		titlePrefix,
		titleHighlight,
		subtitle = '',
		loading = false,
		onRefresh,
		showAdminHome = true,
		actions,
		summary,
		tabs,
		children
	}: Props = $props();
</script>

<div class="mx-auto max-w-7xl space-y-6 px-4 py-8 pb-24 font-['Noto_Sans_KR','Outfit'] md:space-y-8 md:px-6 lg:px-8">
	<!-- [1~2단계] 헤더 & 액션바 + 4px 다크 구분선 -->
	<div class="flex flex-col gap-4 border-b-4 border-slate-900 pb-6 md:flex-row md:items-end md:justify-between md:pb-8 print:hidden">
		<div>
			<div class="flex items-center gap-2">
				<span class="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1 text-[11px] font-black tracking-widest text-blue-400 uppercase">
					<Icon icon={badgeIcon} class="text-xs" />
					{badgeLabel}
				</span>
				{#if routePath}
					<span class="text-xs font-bold text-slate-400">{routePath}</span>
				{/if}
			</div>
			<h1 class="mt-2 text-3xl font-black tracking-tight text-slate-900 uppercase italic md:text-4xl">
				{titlePrefix}<span class="not-italic text-blue-600">{titleHighlight}</span>
			</h1>
			{#if subtitle}
				<p class="mt-1 text-sm font-medium text-slate-500">{subtitle}</p>
			{/if}
		</div>

		<div class="flex flex-wrap items-center gap-2.5">
			{#if actions}
				{@render actions()}
			{/if}

			{#if onRefresh}
				<button
					type="button"
					onclick={onRefresh}
					disabled={loading}
					class="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 shadow-xs transition hover:bg-slate-50 active:scale-95 disabled:opacity-50"
				>
					<Icon icon="solar:restart-bold" class="text-base {loading ? 'animate-spin' : ''}" />
					<span>새로고침</span>
				</button>
			{/if}

			{#if showAdminHome}
				<a
					href="/v1/admin"
					class="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 shadow-xs transition hover:bg-slate-50 active:scale-95"
				>
					<Icon icon="solar:home-smile-angle-bold-duotone" class="text-base text-slate-500" />
					<span>관리자 홈</span>
				</a>
			{/if}
		</div>
	</div>

	{#if summary}
		{@render summary()}
	{/if}

	{#if tabs}
		<div class="flex flex-wrap items-center gap-2 border-b-2 border-slate-200 print:hidden">
			{@render tabs()}
		</div>
	{/if}

	{@render children()}
</div>
