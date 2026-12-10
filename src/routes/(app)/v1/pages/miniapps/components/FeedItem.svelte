<script>
	/**
	 * ============================================================================
	 * [미니앱 통합 액션 아이템 컴포넌트 (FeedItem.svelte)]
	 * ============================================================================
	 */
	import Icon from '@iconify/svelte';
	import { fly, fade } from 'svelte/transition';
	import { formatDateTime, toLocalISOString } from '$lib/utils';

	let { 
		item = {
			id: null,
			type: 'MEMO',
			title: null,
			content: '',
			status: 'PENDING',
			sender: null,
			sender_name: null,
			created_at: toLocalISOString(new Date()),
			target_time: null,
			link: null,
			is_done: false
		},
		onAction = () => {},
		swipeToRead = false
	} = $props();

	let dragX = $state(0);
	let dragging = $state(false);
	let dismissed = $state(false);
	let startX = 0;
	let startY = 0;
	let horizontalLocked = false;
	const SWIPE_READ_THRESHOLD = 84;
	const SWIPE_MAX_DRAG = 180;
	const SWIPE_EXIT_X = 320;
	const SWIPE_EXIT_DELAY_MS = 180;
	/** @type {ReturnType<typeof setTimeout> | null} */
	let dismissTimer = null;

	$effect(() => {
		return () => {
			if (dismissTimer) {
				clearTimeout(dismissTimer);
				dismissTimer = null;
			}
		};
	});

	/** @param {TouchEvent} e */
	function handleCardTouchStart(e) {
		if (!swipeToRead || dismissed || e.touches.length !== 1) return;
		if (e.target instanceof Element && e.target.closest('button, a, input, textarea, select')) return;
		dragging = true;
		horizontalLocked = false;
		startX = e.touches[0].clientX;
		startY = e.touches[0].clientY;
	}

	/** @param {TouchEvent} e */
	function handleCardTouchMove(e) {
		if (!dragging || e.touches.length !== 1) return;
		const dx = e.touches[0].clientX - startX;
		const dy = e.touches[0].clientY - startY;

		if (!horizontalLocked) {
			if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
				dragging = false;
				dragX = 0;
				return;
			}
			if (dx > 10 && dx > Math.abs(dy) * 1.2) {
				horizontalLocked = true;
			}
		}

		if (horizontalLocked) {
			dragX = Math.max(0, Math.min(SWIPE_MAX_DRAG, dx));
		}
	}

	function handleCardTouchEnd() {
		if (!dragging) return;
		dragging = false;
		if (dragX >= SWIPE_READ_THRESHOLD) {
			dismissed = true;
			dragX = SWIPE_EXIT_X;
			if (dismissTimer) clearTimeout(dismissTimer);
			dismissTimer = setTimeout(() => {
				dismissTimer = null;
				onAction('swipe_read', item.status);
			}, SWIPE_EXIT_DELAY_MS);
		} else {
			dragX = 0;
		}
		horizontalLocked = false;
	}

	// 타입별 테마 설정
	/** @type {Record<string, any>} */
	const typeConfig = {
		MEMO: {
			icon: 'ph:notepad-fill',
			label: '메모',
			color: 'text-amber-600',
			bgColor: 'bg-amber-50/60',
			borderColor: 'border-amber-200',
			badgeClass: 'bg-amber-100 text-amber-800'
		},
		ALARM: {
			icon: 'ph:alarm-fill',
			label: '알람',
			color: 'text-rose-600',
			bgColor: 'bg-rose-50/60',
			borderColor: 'border-rose-200',
			badgeClass: 'bg-rose-100 text-rose-800'
		},
		INSTRUCTION: {
			icon: 'ph:info-fill',
			label: '지시사항',
			color: 'text-indigo-600',
			bgColor: 'bg-indigo-50/60',
			borderColor: 'border-indigo-200',
			badgeClass: 'bg-indigo-100 text-indigo-800'
		},
		MESSAGE: {
			icon: 'ph:paper-plane-tilt-fill',
			label: '메시지',
			color: 'text-blue-600',
			bgColor: 'bg-blue-50/60',
			borderColor: 'border-blue-200',
			badgeClass: 'bg-blue-100 text-blue-800'
		},
		NOTICE: {
			icon: 'ph:megaphone-simple-fill',
			label: '📢 공지',
			color: 'text-blue-600',
			bgColor: 'bg-blue-50/60',
			borderColor: 'border-blue-200',
			badgeClass: 'bg-blue-100 text-blue-800 font-bold'
		},
		URGENT_NOTICE: {
			icon: 'ph:warning-octagon-fill',
			label: '🚨 중요 공지',
			color: 'text-rose-600',
			bgColor: 'bg-rose-50/80',
			borderColor: 'border-rose-500 border-l-4',
			badgeClass: 'bg-rose-600 text-white font-black animate-pulse shadow-sm'
		},
		NOTIFICATION: {
			icon: 'ph:bell-ringing-fill',
			label: '📢 공지',
			color: 'text-blue-600',
			bgColor: 'bg-blue-50/60',
			borderColor: 'border-blue-200',
			badgeClass: 'bg-blue-100 text-blue-800 font-bold'
		}
	};

	const config = $derived(typeConfig[item.category] || typeConfig[item.type] || typeConfig.MEMO);
	const isUrgent = $derived(item.category === 'URGENT_NOTICE' || item.type === 'URGENT_NOTICE');

	function handleStatusToggle() {
		/** @type {Record<string, string>} */
		const nextStatus = {
			'PENDING': 'ONGOING',
			'ONGOING': 'COMPLETED',
			'COMPLETED': 'PENDING'
		};
		const key = String(item.status || 'PENDING');
		onAction('status', nextStatus[key] || 'COMPLETED');
	}
</script>

<div
	role="group"
	in:fly={{ y: 15, duration: 300 }}
	out:fade={{ duration: 150 }}
	data-no-swipe={swipeToRead ? 'true' : undefined}
	ontouchstart={handleCardTouchStart}
	ontouchmove={handleCardTouchMove}
	ontouchend={handleCardTouchEnd}
	ontouchcancel={handleCardTouchEnd}
	class="relative overflow-hidden rounded-2xl"
>
	{#if swipeToRead}
		<div
			class="pointer-events-none absolute inset-0 flex items-center justify-start rounded-2xl px-5 transition-colors {dragX >= SWIPE_READ_THRESHOLD
				? 'bg-emerald-600 text-white'
				: 'bg-emerald-100 text-emerald-800'}"
			style="opacity: {dragX > 4 ? Math.min(1, 0.25 + dragX / SWIPE_READ_THRESHOLD) : 0};"
		>
			<div class="flex items-center gap-2 text-xs font-black">
				<Icon icon="ph:check-circle-bold" class="h-5 w-5" />
				<span>{dragX >= SWIPE_READ_THRESHOLD ? '놓으면 읽음 처리' : '밀어서 읽음 처리'}</span>
			</div>
		</div>
	{/if}

	<div
		style={swipeToRead && (dragX > 0 || dismissed)
			? `transform: translate3d(${dragX}px, 0, 0); opacity: ${dismissed ? 0 : 1}; transition: ${dragging ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease'};`
			: undefined}
		class="group relative flex flex-col justify-between rounded-2xl border-2 p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg {config.bgColor} {config.borderColor} {isUrgent ? 'ring-2 ring-rose-500/40 shadow-md' : ''}"
	>
	<!-- 카드 상단: 아이콘, 카테고리 뱃지, 상태 버튼 -->
	<div class="flex items-center justify-between mb-3">
		<div class="flex items-center gap-2">
			<div class="flex h-8 w-8 items-center justify-center rounded-xl bg-white shadow-sm border border-slate-100">
				<Icon icon={config.icon} class="h-4 w-4 {config.color}" />
			</div>
			<span class="rounded-md px-2 py-0.5 text-[10px] font-black uppercase tracking-wider {config.badgeClass}">
				{config.label}
			</span>
			{#if item.sender_name || item.sender}
				<span class="text-[11px] font-bold text-slate-500">
					From: <strong class="text-slate-800">{item.sender_name || item.sender}</strong>
				</span>
			{/if}
		</div>

		<!-- 상태 뱃지 및 제어 -->
		{#if item.type === 'INSTRUCTION' || item.category === 'INSTRUCTION'}
			{#if item.status === 'CONFIRMED' || item.status === 'COMPLETED'}
				<span class="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-black text-white shadow-sm flex items-center gap-1">
					<Icon icon="mdi:check-circle" class="w-3.5 h-3.5" /> 확인 완료
				</span>
			{:else}
				<button 
					type="button"
					class="rounded-lg bg-indigo-600 hover:bg-indigo-700 px-3 py-1 text-[11px] font-black text-white transition active:scale-95 shadow-sm flex items-center gap-1"
					onclick={() => onAction('status', 'CONFIRMED')}
					title="지시사항 인지 및 수신 확인"
				>
					<Icon icon="mdi:checkbox-marked-circle-outline" class="w-3.5 h-3.5" /> 지시 확인
				</button>
			{/if}
		{:else if item.type === 'NOTIFICATION' || item.category === 'NOTIFICATION' || item.type === 'NOTICE' || item.category === 'NOTICE' || isUrgent}
			{#if item.status === 'PENDING'}
				<button
					type="button"
					class="rounded-lg {isUrgent ? 'bg-rose-600 hover:bg-rose-700' : 'bg-blue-600 hover:bg-blue-700'} px-2.5 py-1 text-[10px] font-black text-white shadow-sm transition active:scale-95"
					onclick={() => onAction('status', 'READ')}
				>
					확인 완료 ✓
				</button>
			{:else}
				<span
					class="rounded-lg bg-slate-200/80 px-2 py-0.5 text-[10px] font-bold text-slate-500"
					title={item.extra_payload?.confirmed_at ? `확인 시각: ${formatDateTime(item.extra_payload.confirmed_at)}` : '확인 완료'}
				>
					확인됨 ✓
				</span>
			{/if}
		{:else if item.type === 'ALARM' || item.category === 'ALARM'}
			{#if item.is_done || item.status === 'COMPLETED'}
				<span class="rounded-lg bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px] font-bold">
					완료됨 ✓
				</span>
			{:else}
				<span class="rounded-lg bg-rose-100 text-rose-800 px-2 py-0.5 text-[10px] font-bold flex items-center gap-1">
					<span class="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping"></span> 리마인더 대기
				</span>
			{/if}
		{/if}
	</div>

	<!-- 카드 본문: 제목 및 내용 -->
	<div class="flex-1 space-y-1.5 my-1">
		{#if item.title}
			<h4 class="text-sm font-black text-slate-900 leading-tight">
				{item.title}
			</h4>
		{/if}
		<p class="text-xs font-medium leading-relaxed text-slate-700 whitespace-pre-wrap break-words {item.is_done || item.status === 'COMPLETED' ? 'line-through opacity-50' : ''}">
			{item.content}
		</p>
		
		{#if item.link}
			<a
				href={item.link}
				class="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:underline mt-1"
			>
				<span>관련 업무 화면으로 이동</span>
				<Icon icon="ph:arrow-square-out-bold" class="text-xs" />
			</a>
		{/if}
	</div>

	<!-- 카드 하단: 시간 및 작업 버튼군 -->
	<div class="mt-4 flex items-center justify-between border-t border-slate-200/50 pt-3">
		<span class="text-[10px] font-medium text-slate-400">
			{formatDateTime(item.created_at)}
			{#if item.target_time}
				· <span class="font-bold text-rose-600">알람: {formatDateTime(item.target_time)}</span>
			{/if}
		</span>

		<div class="flex items-center gap-1">
			<!-- 메모 및 알람 리마인더 완료 체크 버튼 -->
			{#if item.type === 'MEMO' || item.type === 'ALARM' || item.category === 'MEMO' || item.category === 'ALARM'}
				<button 
					type="button"
					class="flex h-7 w-7 items-center justify-center rounded-lg transition {item.is_done || item.status === 'COMPLETED' ? 'bg-emerald-500 text-white' : 'bg-white text-slate-400 hover:text-emerald-600 border border-slate-200'}"
					onclick={() => onAction('toggle_done', !(item.is_done || item.status === 'COMPLETED'))}
					title={item.is_done || item.status === 'COMPLETED' ? '완료 취소' : '할 일/알람 완료 체크'}
				>
					<Icon icon="ph:check-bold" class="text-xs" />
				</button>
			{/if}

			<!-- 메시지 답장 버튼 -->
			{#if item.type === 'MESSAGE'}
				<button 
					type="button"
					class="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-black text-slate-700 transition hover:bg-blue-600 hover:text-white"
					onclick={() => onAction('reply')}
				>
					답장
				</button>
			{/if}

			<!-- 삭제 버튼 -->
			<button 
				type="button"
				class="flex h-7 w-7 items-center justify-center rounded-lg text-slate-300 opacity-60 transition hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100"
				onclick={() => onAction('delete')}
				title="삭제"
			>
				<Icon icon="ph:trash-bold" class="text-xs" />
			</button>
		</div>
	</div>
	</div>
</div>