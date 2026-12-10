<script lang="ts">
	/**
	 * MobileQuickNav.svelte
	 * @description 모바일 세로 모드 전용 하단 퀵 내비게이션 바 (z-[1020])
	 */
	import { SHELL_ROUTES } from '$lib/config/navigation';
	import { miniappStore } from '$lib/runes/miniapps.svelte';
	import Icon from '@iconify/svelte';

	let {
		user = null,
		isMobile = true,
		isLeftOpen = $bindable(false),
		isRightOpen = $bindable(false),
		isActive,
		onToggleLeft,
		onToggleRight
	}: {
		user?: any;
		isMobile?: boolean;
		isLeftOpen?: boolean;
		isRightOpen?: boolean;
		isActive: (path: string, exact?: boolean) => boolean;
		onToggleLeft: () => void;
		onToggleRight: () => void;
	} = $props();

	function closeDrawersOnNavigate() {
		isRightOpen = false;
		if (isMobile) isLeftOpen = false;
	}
</script>

<nav
	class="fixed bottom-0 left-0 right-0 z-[1020] flex min-h-16 w-full items-center justify-around border-t-2 border-slate-200 bg-white/95 px-2 pt-1 pb-[calc(0.25rem+env(safe-area-inset-bottom,0px))] shadow-[0_-8px_24px_rgba(15,23,42,0.06)] backdrop-blur-md md:hidden print:hidden"
	aria-label="모바일 하단 퀵 메뉴"
>
	<a
		href="/v1"
		onclick={closeDrawersOnNavigate}
		class="group flex flex-1 flex-col items-center justify-center rounded-xl py-1.5 transition-colors {isActive('/v1', true)
			? 'bg-blue-50/70 text-blue-600'
			: 'text-slate-500 hover:text-slate-900'}"
	>
		<Icon
			icon={isActive('/v1', true) ? 'ph:house-fill' : 'ph:house-bold'}
			class="h-5 w-5 transition-transform group-active:scale-90"
		/>
		<span class="mt-0.5 text-[10px] font-black tracking-tighter">홈</span>
	</a>

	<button
		type="button"
		onclick={() => {
			isRightOpen = false;
			onToggleLeft();
		}}
		class="group flex flex-1 flex-col items-center justify-center rounded-xl py-1.5 transition-colors {isLeftOpen
			? 'bg-blue-50/70 text-blue-600'
			: 'text-slate-500 hover:text-slate-900'}"
		aria-label="전체 메뉴 열기"
	>
		<Icon icon="ph:list-bold" class="h-5 w-5 transition-transform group-active:scale-90" />
		<span class="mt-0.5 text-[10px] font-black tracking-tighter">메뉴</span>
	</button>

	<a
		href={SHELL_ROUTES.schedule}
		onclick={closeDrawersOnNavigate}
		class="group flex flex-1 flex-col items-center justify-center rounded-xl py-1.5 transition-colors {isActive(SHELL_ROUTES.schedule)
			? 'bg-blue-50/70 text-blue-600'
			: 'text-slate-500 hover:text-slate-900'}"
	>
		<Icon
			icon={isActive(SHELL_ROUTES.schedule) ? 'ph:calendar-check-fill' : 'ph:calendar-check-bold'}
			class="h-5 w-5 transition-transform group-active:scale-90"
		/>
		<span class="mt-0.5 text-[10px] font-black tracking-tighter">스케줄</span>
	</a>

	<button
		type="button"
		onclick={() => {
			if (isMobile) isLeftOpen = false;
			onToggleRight();
		}}
		class="group relative flex flex-1 flex-col items-center justify-center rounded-xl py-1.5 transition-colors {isRightOpen
			? 'bg-blue-50/70 text-blue-600'
			: 'text-slate-500 hover:text-slate-900'}"
		aria-label={isRightOpen ? '동적 폼 닫기' : '동적 폼 열기'}
	>
		<span class="relative flex items-center justify-center">
			<Icon icon="ph:magic-wand-fill" class="h-5 w-5 transition-transform group-active:scale-90" />
			{#if miniappStore.counts.TOTAL > 0}
				<span
					class="pointer-events-none absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-black text-white shadow-xs"
				>
					{miniappStore.counts.TOTAL > 99 ? '99+' : miniappStore.counts.TOTAL}
				</span>
			{/if}
		</span>
		<span class="mt-0.5 text-[10px] font-black tracking-tighter">동적 폼</span>
	</button>

	<a
		href={SHELL_ROUTES.profile}
		onclick={closeDrawersOnNavigate}
		class="group flex flex-1 flex-col items-center justify-center rounded-xl py-1.5 transition-colors {isActive(SHELL_ROUTES.profile)
			? 'bg-blue-50/70 text-blue-600'
			: 'text-slate-500 hover:text-slate-900'}"
	>
		{#if user}
			<div
				class="flex h-5 w-5 items-center justify-center rounded-lg bg-slate-900 text-[10px] font-black text-white transition-transform group-active:scale-90"
			>
				{(user.real_name || user.username || '?')[0]}
			</div>
		{:else}
			<Icon icon="ph:user-bold" class="h-5 w-5 transition-transform group-active:scale-90" />
		{/if}
		<span class="mt-0.5 text-[10px] font-black tracking-tighter">내 정보</span>
	</a>
</nav>
