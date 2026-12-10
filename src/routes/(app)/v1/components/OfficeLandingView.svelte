<script lang="ts">
	/**
	 * OfficeLandingView.svelte
	 * @description Lv.3~7 사무실 전용 랜딩 뷰 (실시간 요청 위젯 + 사무실 바로가기)
	 */
	import { formatDateTime } from '$lib/utils';
	import { miniappStore } from '$lib/runes/miniapps.svelte';
	import { MINIAPP_CATEGORY_META, MOCK_FIELD_REQUESTS, OFFICE_LINKS } from './landingData';
	import Icon from '@iconify/svelte';

	let {
		user,
		rankLevel,
		now
	}: {
		user: any;
		rankLevel: number;
		now: Date | null;
	} = $props();

	const officeRecentRequests = $derived.by(() => {
		const list = [...(miniappStore.items || [])];
		list.sort((a, b) => {
			const aPending = a.status === 'PENDING' || a.status === 'ONGOING' ? 0 : 1;
			const bPending = b.status === 'PENDING' || b.status === 'ONGOING' ? 0 : 1;
			if (aPending !== bPending) return aPending - bPending;
			return String(b.created_at || '').localeCompare(String(a.created_at || ''));
		});
		return list.slice(0, 3);
	});
</script>

<div class="flex flex-col justify-between gap-4 border-b-4 border-slate-900 pb-6 md:flex-row md:items-end">
	<div>
		<span class="mb-1.5 inline-block rounded-full bg-blue-100 px-3 py-0.5 text-xs font-black text-blue-800">
			사무실 · 운영 관제 · {user?.primary_group || '사무실'} (Lv.{rankLevel})
		</span>
		<h1 class="text-3xl font-black text-slate-900 md:text-4xl">
			{user?.real_name || user?.username}님, 안녕하세요
		</h1>
		<p class="mt-2 text-sm font-medium text-slate-500">
			운전원·직원 요청사항(비디오 확인, 만차 신고 등)과 사무실 주요 업무를 한눈에 파악합니다.
		</p>
	</div>
	<span class="font-mono text-lg font-black text-slate-700">
		{now ? formatDateTime(now).split(' ')[0] : '-'}
	</span>
</div>

<div class="space-y-2">
	<div class="flex items-center justify-between">
		<span class="text-sm font-black text-slate-700">현장 주요 요청 현황</span>
		<span class="text-xs font-bold text-slate-400">임시 목 데이터</span>
	</div>
	<div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
		{#each MOCK_FIELD_REQUESTS as reqCard (reqCard.id)}
			<a
				href={reqCard.href}
				class="group flex flex-col justify-between rounded-2xl border-2 bg-white p-3.5 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md {reqCard.cardClass}"
			>
				<div>
					<div class="flex items-center justify-between gap-2">
						<span class="inline-flex items-center gap-1.5 text-sm font-black text-slate-900">
							<Icon icon={reqCard.icon} class="text-xl {reqCard.iconClass}" />
							<span>{reqCard.title}</span>
						</span>
						<span class="rounded-full border px-2.5 py-0.5 text-xs font-black {reqCard.badgeClass}">
							{reqCard.count}{reqCard.unit}
						</span>
					</div>
					<ul class="mt-2 space-y-1">
						{#each reqCard.items as line}
							<li class="truncate text-xs font-bold text-slate-600">· {line}</li>
						{/each}
					</ul>
				</div>
				<div class="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-xs font-black text-slate-400 group-hover:text-blue-600">
					<span>{reqCard.badge}</span>
					<span>확인하기 →</span>
				</div>
			</a>
		{/each}
	</div>
</div>

<div class="grid grid-cols-1 gap-4 lg:grid-cols-12">
	<div class="rounded-3xl border-2 border-slate-900 bg-white p-4 shadow-md sm:p-5 lg:col-span-8">
		<div class="mb-3 flex flex-wrap items-center justify-between gap-2">
			<div class="flex items-center gap-2">
				<span class="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1 text-xs font-black text-white">
					<span class="h-2 w-2 animate-ping rounded-full bg-rose-400"></span>
					실시간 현장 · 직원 요청
				</span>
				<span class="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-black text-rose-700">
					미처리 {miniappStore.counts.TOTAL}건
				</span>
			</div>
			<button
				type="button"
				onclick={() => miniappStore.refresh()}
				disabled={miniappStore.loading}
				class="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-bold text-slate-600 transition hover:bg-slate-100 disabled:opacity-50"
			>
				<Icon icon="solar:restart-bold" class="text-sm {miniappStore.loading ? 'animate-spin' : ''}" />
				<span>새로고침</span>
			</button>
		</div>

		{#if miniappStore.loading && officeRecentRequests.length === 0}
			<div class="flex h-32 items-center justify-center">
				<span class="loading loading-md loading-spinner text-blue-600"></span>
			</div>
		{:else if officeRecentRequests.length === 0}
			<div class="flex h-32 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 text-center">
				<Icon icon="solar:check-circle-bold-duotone" class="mb-1 text-3xl text-emerald-500" />
				<p class="text-sm font-black text-slate-700">현재 대기 중인 요청·신고가 없습니다.</p>
				<p class="mt-0.5 text-xs font-medium text-slate-400">운전원이나 직원의 새 요청이 들어오면 여기에 실시간 표시됩니다.</p>
			</div>
		{:else}
			<div class="space-y-2">
				{#each officeRecentRequests as req (req.id)}
					{@const catMeta = MINIAPP_CATEGORY_META[req.category] || { label: req.category, badge: 'bg-slate-100 text-slate-700 border-slate-200' }}
					{@const isPending = req.status === 'PENDING' || req.status === 'ONGOING'}
					<div class="flex items-center justify-between gap-3 rounded-2xl border p-3 transition {isPending ? 'border-rose-200 bg-rose-50/40' : 'border-slate-100 bg-slate-50'}">
						<div class="min-w-0 flex-1">
							<div class="flex flex-wrap items-center gap-2">
								<span class="rounded-md border px-2 py-0.5 text-xs font-black {catMeta.badge}">
									{catMeta.label}
								</span>
								<span class="truncate text-base font-black text-slate-900">
									{req.title || req.content || '요청 사항'}
								</span>
							</div>
							<div class="mt-0.5 flex flex-wrap items-center gap-2 text-xs font-bold text-slate-500">
								<span>요청자: {req.sender_name || '시스템'}</span>
								{#if req.content && req.title && req.content !== req.title}
									<span class="truncate text-slate-400">· {req.content}</span>
								{/if}
							</div>
						</div>

						<div class="flex shrink-0 items-center gap-1.5">
							{#if req.link}
								<a
									href={req.link}
									class="rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-black text-white transition hover:bg-blue-600"
								>
									바로 확인
								</a>
							{/if}
							<button
								type="button"
								onclick={() => miniappStore.updateItem(req.id, { is_done: isPending })}
								class="rounded-xl border px-2.5 py-1.5 text-xs font-black transition {isPending
									? 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white'
									: 'border-slate-200 bg-white text-slate-500'}"
							>
								{isPending ? '처리 완료' : '완료됨'}
							</button>
						</div>
					</div>
				{/each}
			</div>
		{/if}
	</div>

	<div class="flex flex-col justify-between rounded-3xl border-2 border-slate-200 bg-slate-50 p-4 shadow-sm sm:p-5 lg:col-span-4">
		<div>
			<div class="mb-3 flex items-center justify-between">
				<h2 class="text-sm font-black text-slate-900">요청 유형별 대기 현황</h2>
				<span class="text-xs font-bold text-slate-400">실시간 동기화</span>
			</div>
			<div class="grid grid-cols-2 gap-2">
				<div class="rounded-2xl border border-rose-200 bg-white p-3">
					<span class="block text-xs font-black text-rose-600">요청 · 지시</span>
					<span class="mt-0.5 block text-2xl font-black text-slate-900">
						{miniappStore.counts.INSTRUCTION}<span class="ml-0.5 text-xs font-bold text-slate-400">건</span>
					</span>
				</div>
				<div class="rounded-2xl border border-amber-200 bg-white p-3">
					<span class="block text-xs font-black text-amber-600">신고 · 알림</span>
					<span class="mt-0.5 block text-2xl font-black text-slate-900">
						{miniappStore.counts.NOTIFICATION}<span class="ml-0.5 text-xs font-bold text-slate-400">건</span>
					</span>
				</div>
				<div class="rounded-2xl border border-blue-200 bg-white p-3">
					<span class="block text-xs font-black text-blue-600">업무 메시지</span>
					<span class="mt-0.5 block text-2xl font-black text-slate-900">
						{miniappStore.counts.MESSAGE}<span class="ml-0.5 text-xs font-bold text-slate-400">건</span>
					</span>
				</div>
				<div class="rounded-2xl border border-purple-200 bg-white p-3">
					<span class="block text-xs font-black text-purple-600">알람 · 메모</span>
					<span class="mt-0.5 block text-2xl font-black text-slate-900">
						{miniappStore.counts.ALARM + miniappStore.counts.MEMO}<span class="ml-0.5 text-xs font-bold text-slate-400">건</span>
					</span>
				</div>
			</div>
		</div>
		<p class="mt-3 text-xs font-bold text-slate-400">
			※ 우측 상단 요술봉 버튼에서 전체 요청 목록 확인 가능
		</p>
	</div>
</div>

<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
	{#each OFFICE_LINKS as link (link.href)}
		<a
			href={link.href}
			class="group flex flex-col justify-between rounded-2xl border-2 border-slate-200 bg-white p-6 transition hover:border-slate-900 hover:shadow-md"
		>
			<div class="flex items-center justify-between">
				<Icon icon={link.icon} class="text-3xl text-blue-600" />
				<span class="badge badge-sm font-bold badge-outline">{link.badge}</span>
			</div>
			<div class="mt-6">
				<h3 class="text-lg font-black text-slate-900 group-hover:text-blue-600">{link.title}</h3>
				<p class="mt-1 text-xs text-slate-500">{link.desc}</p>
			</div>
		</a>
	{/each}
</div>
