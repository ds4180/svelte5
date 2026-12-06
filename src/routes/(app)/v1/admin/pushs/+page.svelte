<script lang="ts">
	/**
	 * ============================================================================
	 * [모바일/PC 웹 푸시 & 구독 기기 관제 (/v1/admin/pushs/+page.svelte)]
	 * ============================================================================
	 * - 공식 관리자 5단계 표준 레이아웃 준수:
	 *   [1] 헤더 & 액션바 -> [2] 4px 구분선 -> [3] 요약 지표 카드(4개) -> [4] 탭 바 -> [5] 본문(pb-24)
	 */

	import { onMount } from 'svelte';
	import { fade } from 'svelte/transition';
	import * as api from '$lib/api/admin';
	import { syncPushSubscription } from '$lib/pwa/serviceWorker';
	import { toast } from '$lib/runes/toast.svelte';
	import { getSiteTitle } from '$lib/config/site';
	import { formatApiError } from '$lib/utils/error';
	import { portal } from '$lib/actions/portal';
	import PrintAssist from '$lib/components/PrintAssist.svelte';
	import PushOptionSection from '$lib/components/PushOptionSection.svelte';
	import Icon from '@iconify/svelte';

	interface PushSubItem {
		id: number;
		user_id: number;
		username?: string;
		real_name?: string;
		primary_group?: string;
		browser_type?: string;
		browser_icon?: string;
		badge_color?: string;
		endpoint: string;
		endpoint_preview?: string;
	}

	let activeTab = $state<'devices' | 'options'>('devices');
	let subscriptions = $state<PushSubItem[]>([]);
	let loading = $state(true);
	let subscribing = $state(false);
	let sending = $state(false);
	let deletingAll = $state(false);
	let deletingId = $state<number | null>(null);
	let showSendModal = $state(false);
	let searchKeyword = $state('');
	let platformFilter = $state('');

	let domainPushOptions = $state<Record<string, boolean>>({
		dispatch_confirmed: true,
		dayoff_request: true,
		dayoff_result: true,
		blackbox_request: true,
		alert_instruction: true,
		survey_request: true
	});
	let savingDomainPushOptions = $state(false);

	const domainPushOptionItems = [
		{
			key: 'dispatch_confirmed',
			title: '배차 확정 알림 (운전원)',
			desc: '/v1/admin/dispatch에서 배차 확정(CONFIRMED) 저장 시 배정된 운전원에게 노선 확정 푸시를 발송합니다.'
		},
		{
			key: 'dayoff_request',
			title: '휴무·결근계 승인 요청 알림 (관리자)',
			desc: '허가제(APPROVAL) 대상자가 휴무를 신청하면 휴무 관리 권한자에게 즉시 푸시를 발송합니다.'
		},
		{
			key: 'dayoff_result',
			title: '휴무 승인·반려 결과 알림 (신청자)',
			desc: '관리자가 휴무 신청을 승인(APPROVED) 또는 반려(REJECTED) 처리하면 신청 사원에게 결과를 발송합니다.'
		},
		{
			key: 'blackbox_request',
			title: '블랙박스 확인·교체 요청 알림 (사무실)',
			desc: '운전원이 블랙박스 영상 확인/교체 요청을 접수하면 담당 사무실/관리자 직원에게 푸시를 발송합니다.'
		},
		{
			key: 'alert_instruction',
			title: '지시·긴급공지(L3 이상) 웹 푸시 기본값',
			desc: '전역 기본값입니다. /v1/admin/alerts에서 별도 지정이 없는 L3 이상 지시(INSTRUCTION)·중요공지(URGENT_NOTICE)에 적용되며, /v1/admin/alerts의 알림별 체크 설정이 항상 우선합니다.'
		},
		{
			key: 'survey_request',
			title: '현장 조사·설문 요청 및 미제출 독촉 알림 (사원)',
			desc: '/v1/admin/survey에서 조사를 배포하거나 미제출자를 독촉할 때 대상 사원에게 Web Push를 발송합니다.'
		}
	];

	let pushData = $state({
		title: '📢 사내 공지사항',
		body: '',
		url: '/'
	});

	async function loadSubscriptions() {
		loading = true;
		try {
			const list = await api.adminGetPushSubscriptions<PushSubItem[]>();
			subscriptions = Array.isArray(list) ? list : [];
		} catch (e) {
			toast.error('구독 목록 로드 실패: ' + formatApiError(e));
		} finally {
			loading = false;
		}
	}

	async function loadDomainPushOptions() {
		try {
			const res = await api.adminGetPushOptions<{ options?: Record<string, boolean> }>();
			if (res?.options && typeof res.options === 'object') {
				domainPushOptions = { ...domainPushOptions, ...res.options };
			}
		} catch (e) {
			console.warn('도메인 푸시 옵션 로드 실패:', formatApiError(e));
		}
	}

	async function refreshAll() {
		await Promise.all([loadSubscriptions(), loadDomainPushOptions()]);
	}

	async function sendPush() {
		if (sending) return;
		if (!pushData.body.trim()) {
			toast.warning('메시지 본문을 입력해 주세요.');
			return;
		}
		sending = true;
		try {
			const result = await api.adminSendPush<{
				queued?: boolean;
				task_id?: number;
				target_count?: number;
				sent_count?: number;
			}>(pushData);
			if (result?.queued) {
				toast.success(
					`전체 푸시가 작업 큐(#${result.task_id ?? '-'})에 등록되었습니다. (대상 ${result.target_count ?? subscriptions.length}대 순차 발송)`
				);
			} else {
				toast.success(`${result?.sent_count ?? subscriptions.length}개의 기기에 푸시를 발송했습니다.`);
			}
			showSendModal = false;
			pushData = { ...pushData, body: '' };
		} catch (e) {
			toast.error('푸시 발송 실패: ' + formatApiError(e));
		} finally {
			sending = false;
		}
	}

	async function deleteSubscription(id: number, label: string) {
		if (deletingId !== null) return;
		if (
			!confirm(
				`[주의] '${label}' 기기의 푸시 구독 정보를 삭제하시겠습니까?\n삭제 즉시 해당 기기는 웹 푸시 수신 대상에서 제외됩니다.`
			)
		) {
			return;
		}
		deletingId = id;
		try {
			await api.adminDeletePushSubscription(id);
			toast.success('구독 정보가 삭제되었습니다.');
			subscriptions = subscriptions.filter((s) => s.id !== id);
		} catch (e) {
			toast.error('구독 삭제 실패: ' + formatApiError(e));
		} finally {
			deletingId = null;
		}
	}

	async function deleteAllSubscriptions() {
		if (deletingAll) return;
		if (subscriptions.length === 0) {
			toast.info('삭제할 구독 기기가 없습니다.');
			return;
		}
		if (
			!confirm(
				`[경고] 현재 등록된 전체 ${subscriptions.length}대의 푸시 구독 기기를 모두 초기화하시겠습니까?\n(사용자가 다시 로그인하면 활성 기기만 자동 재등록됩니다.)`
			)
		) {
			return;
		}
		deletingAll = true;
		try {
			const res = await api.adminDeleteAllPushSubscriptions<{ deleted_count?: number }>();
			toast.success(`전체 구독 기기(${res?.deleted_count ?? subscriptions.length}대)가 일괄 삭제되었습니다.`);
			await loadSubscriptions();
		} catch (e) {
			toast.error('전체 구독 삭제 실패: ' + formatApiError(e));
		} finally {
			deletingAll = false;
		}
	}

	async function subscribeCurrentDevice() {
		if (subscribing) return;
		subscribing = true;
		try {
			const ok = await syncPushSubscription({ forcePrompt: true });
			if (ok) {
				toast.success('현재 기기가 푸시 구독 목록에 정상 등록되었습니다.');
				await loadSubscriptions();
			} else {
				toast.warning('푸시 구독에 실패했습니다. 브라우저의 알림 권한(허용) 상태를 확인해 주세요.');
			}
		} catch (e) {
			toast.error('현재 기기 구독 오류: ' + formatApiError(e));
		} finally {
			subscribing = false;
		}
	}

	function copyEndpoint(text: string) {
		navigator.clipboard.writeText(text);
		toast.info('엔드포인트 URL이 클립보드에 복사되었습니다.');
	}

	async function handleToggleDomainPushOption(key: string, nextValue: boolean) {
		const prev = { ...domainPushOptions };
		domainPushOptions = { ...domainPushOptions, [key]: nextValue };
		savingDomainPushOptions = true;
		try {
			const res = await api.adminUpdatePushOptions<{ options?: Record<string, boolean> }>(
				domainPushOptions
			);
			if (res?.options) {
				domainPushOptions = { ...domainPushOptions, ...res.options };
			}
			toast.success('도메인 푸시 발송 옵션이 저장되었습니다.');
		} catch (e) {
			domainPushOptions = prev;
			toast.error('옵션 저장 실패: ' + formatApiError(e));
		} finally {
			savingDomainPushOptions = false;
		}
	}

	const filteredSubscriptions = $derived(
		subscriptions.filter((sub) => {
			const kw = searchKeyword.trim().toLowerCase();
			const matchesSearch =
				!kw ||
				(sub.username || '').toLowerCase().includes(kw) ||
				(sub.real_name || '').toLowerCase().includes(kw) ||
				(sub.primary_group || '').toLowerCase().includes(kw) ||
				(sub.endpoint || '').toLowerCase().includes(kw);
			const matchesPlatform =
				!platformFilter || (sub.browser_type || '').includes(platformFilter);
			return matchesSearch && matchesPlatform;
		})
	);

	const stats = $derived({
		total: subscriptions.length,
		chrome: subscriptions.filter((s) => (s.browser_type || '').includes('Chrome')).length,
		firefox: subscriptions.filter((s) => (s.browser_type || '').includes('Firefox')).length,
		appleOther: subscriptions.filter(
			(s) =>
				!(s.browser_type || '').includes('Chrome') &&
				!(s.browser_type || '').includes('Firefox')
		).length
	});

	const enabledDomainCount = $derived(
		domainPushOptionItems.filter((item) => Boolean(domainPushOptions[item.key])).length
	);

	onMount(() => {
		refreshAll();
	});
</script>

<svelte:head>
	<title>{getSiteTitle('푸시·구독 관리')}</title>
</svelte:head>

<div class="mx-auto max-w-7xl space-y-6 px-4 py-8 pb-24 font-['Noto_Sans_KR','Outfit'] md:space-y-8 md:px-6 lg:px-8">
	<!-- ===================================================================== -->
	<!-- [1~2단계] 헤더 & 액션바 + 4px 다크 구분선 (고정 순서: 도메인 -> 새로고침 -> 관리자 홈) -->
	<!-- ===================================================================== -->
	<div class="flex flex-col gap-4 border-b-4 border-slate-900 pb-6 md:flex-row md:items-end md:justify-between md:pb-8 print:hidden">
		<div>
			<div class="flex items-center gap-2">
				<span class="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1 text-[11px] font-black tracking-widest text-blue-400 uppercase">
					<Icon icon="solar:bell-bing-bold" class="text-xs" />
					Web Push Governance
				</span>
				<span class="text-xs font-bold text-slate-400">/v1/admin/pushs</span>
			</div>
			<h1 class="mt-2 text-3xl font-black tracking-tight text-slate-900 uppercase italic md:text-4xl">
				푸시·<span class="not-italic text-blue-600">구독 관리</span>
			</h1>
			<p class="mt-1 text-sm font-medium text-slate-500">
				사원 기기별 Web Push 구독 진단, 도메인별 자동 발송 제어 및 전체 긴급 푸시 전송
			</p>
		</div>

		<div class="flex flex-wrap items-center gap-2.5">
			<button
				type="button"
				onclick={subscribeCurrentDevice}
				disabled={subscribing}
				class="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-black text-emerald-700 shadow-xs transition hover:bg-emerald-600 hover:text-white active:scale-95 disabled:opacity-50"
			>
				<Icon icon="solar:bell-bing-bold" class="text-base" />
				<span>{subscribing ? '구독 등록 중...' : '내 기기 등록'}</span>
			</button>

			<button
				type="button"
				onclick={() => (showSendModal = true)}
				class="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-black text-white shadow-sm transition hover:bg-blue-700 active:scale-95"
			>
				<Icon icon="solar:plain-bold" class="text-base" />
				<span>전체 푸시 발송</span>
			</button>

			<PrintAssist title="웹 푸시 구독 현황" subtitle="푸시·구독 관리 · /v1/admin/pushs" />

			<button
				type="button"
				onclick={refreshAll}
				disabled={loading}
				class="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 shadow-xs transition hover:bg-slate-50 active:scale-95 disabled:opacity-50"
			>
				<Icon icon="solar:restart-bold" class="text-base {loading ? 'animate-spin' : ''}" />
				<span>새로고침</span>
			</button>

			<a
				href="/v1/admin"
				class="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 shadow-xs transition hover:bg-slate-50 active:scale-95"
			>
				<Icon icon="solar:home-smile-angle-bold-duotone" class="text-base text-slate-500" />
				<span>관리자 홈</span>
			</a>
		</div>
	</div>

	<!-- ===================================================================== -->
	<!-- [3단계] 요약 지표 카드 (모바일 2열 / 데스크탑 4열 표준 규격) -->
	<!-- ===================================================================== -->
	<div
		data-print-section="플랫폼별 구독 통계"
		class="grid grid-cols-2 gap-3.5 md:gap-5 xl:grid-cols-4 print:break-inside-avoid"
	>
		<div class="flex flex-col justify-between rounded-[1.75rem] border-2 border-slate-200 bg-white p-5 shadow-sm">
			<div class="flex w-full items-center justify-between gap-2">
				<span class="min-w-0 truncate text-[11px] font-black tracking-wider text-slate-400 uppercase">Active Devices</span>
				<div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-600">
					<Icon icon="solar:devices-bold-duotone" class="text-xl" />
				</div>
			</div>
			<div class="mt-4">
				<div class="text-2xl font-black text-slate-900 sm:text-3xl">
					{stats.total.toLocaleString()}
					<span class="text-xs font-bold text-slate-500">대</span>
				</div>
				<div class="mt-1 flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600">
					<span class="h-2 w-2 shrink-0 animate-pulse rounded-full bg-emerald-500"></span>
					WEB_PUSH 큐 연동
				</div>
			</div>
		</div>

		<div class="flex flex-col justify-between rounded-[1.75rem] border-2 border-slate-200 bg-white p-5 shadow-sm">
			<div class="flex w-full items-center justify-between gap-2">
				<span class="min-w-0 truncate text-[11px] font-black tracking-wider text-slate-400 uppercase">Google / FCM</span>
				<div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600">
					<Icon icon="mdi:google-chrome" class="text-xl" />
				</div>
			</div>
			<div class="mt-4">
				<div class="text-2xl font-black text-slate-900 sm:text-3xl">
					{stats.chrome.toLocaleString()}
					<span class="text-xs font-bold text-slate-500">대</span>
				</div>
				<div class="mt-1 text-[11px] font-semibold text-slate-400">Chrome · Android</div>
			</div>
		</div>

		<div class="flex flex-col justify-between rounded-[1.75rem] border-2 border-slate-200 bg-white p-5 shadow-sm">
			<div class="flex w-full items-center justify-between gap-2">
				<span class="min-w-0 truncate text-[11px] font-black tracking-wider text-slate-400 uppercase">Firefox</span>
				<div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
					<Icon icon="mdi:firefox" class="text-xl" />
				</div>
			</div>
			<div class="mt-4">
				<div class="text-2xl font-black text-slate-900 sm:text-3xl">
					{stats.firefox.toLocaleString()}
					<span class="text-xs font-bold text-slate-500">대</span>
				</div>
				<div class="mt-1 text-[11px] font-semibold text-slate-400">Mozilla WPush</div>
			</div>
		</div>

		<div class="flex flex-col justify-between rounded-[1.75rem] border-2 border-slate-200 bg-white p-5 shadow-sm">
			<div class="flex w-full items-center justify-between gap-2">
				<span class="min-w-0 truncate text-[11px] font-black tracking-wider text-slate-400 uppercase">Safari & Others</span>
				<div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-purple-100 text-purple-600">
					<Icon icon="mdi:apple-safari" class="text-xl" />
				</div>
			</div>
			<div class="mt-4">
				<div class="text-2xl font-black text-slate-900 sm:text-3xl">
					{stats.appleOther.toLocaleString()}
					<span class="text-xs font-bold text-slate-500">대</span>
				</div>
				<div class="mt-1 text-[11px] font-semibold text-slate-400">Apple WebPush · 기타</div>
			</div>
		</div>
	</div>

	<!-- ===================================================================== -->
	<!-- [4단계] 표준 탭 바 -->
	<!-- ===================================================================== -->
	<div class="flex items-center gap-2 border-b-2 border-slate-200 print:hidden">
		<button
			type="button"
			onclick={() => (activeTab = 'devices')}
			class="flex items-center gap-2 rounded-t-2xl px-5 py-3 text-sm font-black transition {activeTab === 'devices'
				? 'border-b-4 border-blue-600 bg-blue-50/50 text-blue-700'
				: 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}"
		>
			<Icon icon="solar:devices-bold-duotone" class="text-base" />
			<span>구독 기기 관리</span>
			<span class="rounded-full bg-slate-900/10 px-2 py-0.5 text-[11px] font-black">{subscriptions.length}</span>
		</button>

		<button
			type="button"
			onclick={() => (activeTab = 'options')}
			class="flex items-center gap-2 rounded-t-2xl px-5 py-3 text-sm font-black transition {activeTab === 'options'
				? 'border-b-4 border-blue-600 bg-blue-50/50 text-blue-700'
				: 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}"
		>
			<Icon icon="solar:bell-bing-bold" class="text-base" />
			<span>도메인별 자동 발송 설정</span>
			<span class="rounded-full bg-blue-100 px-2 py-0.5 text-[11px] font-black text-blue-700">
				{enabledDomainCount}/{domainPushOptionItems.length}
			</span>
		</button>
	</div>

	<!-- ===================================================================== -->
	<!-- [5단계] 탭 본문 영역 -->
	<!-- ===================================================================== -->
	{#if activeTab === 'devices'}
		<!-- 검색 · 필터 · 일괄 초기화 툴바 -->
		<div class="rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-sm print:hidden">
			<div class="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
				<div class="flex flex-1 flex-wrap items-center gap-3">
					<div class="relative min-w-[220px] flex-1 md:max-w-xs">
						<Icon icon="solar:magnifer-linear" class="absolute top-1/2 left-3.5 -translate-y-1/2 text-base text-slate-400" />
						<input
							type="text"
							placeholder="이름, 아이디, 소속 그룹, 엔드포인트 검색..."
							bind:value={searchKeyword}
							class="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pr-3 pl-9 text-xs font-bold text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
						/>
					</div>

					<select
						bind:value={platformFilter}
						class="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
					>
						<option value="">모든 플랫폼 (All)</option>
						<option value="Chrome">Chrome / Google FCM</option>
						<option value="Firefox">Mozilla Firefox</option>
						<option value="Safari">Apple Safari</option>
					</select>
				</div>

				<div class="flex items-center justify-between gap-3 md:justify-end">
					<span class="text-xs font-bold text-slate-400">
						검색 결과 <span class="font-black text-blue-600">{filteredSubscriptions.length}</span>대
					</span>
					<button
						type="button"
						onclick={deleteAllSubscriptions}
						disabled={subscriptions.length === 0 || deletingAll}
						class="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-black text-rose-700 transition hover:bg-rose-600 hover:text-white active:scale-95 disabled:opacity-40"
					>
						<Icon icon="solar:trash-bin-trash-bold" class="text-sm" />
						<span>{deletingAll ? '삭제 중...' : '전체 초기화'}</span>
					</button>
				</div>
			</div>
		</div>

		<!-- 구독 기기 목록 -->
		<div
			data-print-section="구독자 기기 목록"
			class="overflow-hidden rounded-2xl border-2 border-slate-200 bg-white shadow-sm print:overflow-visible print:border-slate-300 print:shadow-none"
		>
			{#if loading}
				<div class="flex flex-col items-center justify-center py-20 text-slate-400">
					<Icon icon="solar:refresh-circle-bold-duotone" class="h-10 w-10 animate-spin text-blue-600" />
					<span class="mt-3 text-xs font-bold">웹 푸시 구독 기기 목록을 동기화하고 있습니다...</span>
				</div>
			{:else if filteredSubscriptions.length === 0}
				<div class="py-20 text-center text-slate-400">
					<Icon icon="solar:bell-off-bold" class="mx-auto h-12 w-12 text-slate-300" />
					<p class="mt-2 text-sm font-bold">조건에 해당하는 활성 푸시 구독 기기가 없습니다.</p>
				</div>
			{:else}
				<div class="overflow-x-auto print:overflow-visible">
					<table class="w-full text-left text-xs">
						<thead class="border-b border-slate-200 bg-slate-50/80 font-black tracking-wider text-slate-500 uppercase">
							<tr>
								<th class="px-5 py-3.5">사원 / 사용자 정보</th>
								<th class="px-4 py-3.5">소속 그룹</th>
								<th class="px-4 py-3.5">기기 / 브라우저 플랫폼</th>
								<th class="px-4 py-3.5">엔드포인트 (Preview)</th>
								<th class="px-5 py-3.5 text-right print:hidden">구독 제어</th>
							</tr>
						</thead>
						<tbody class="divide-y divide-slate-100 font-medium text-slate-700">
							{#each filteredSubscriptions as sub (sub.id)}
								<tr class="transition hover:bg-slate-50/80">
									<td class="px-5 py-4">
										<div class="flex items-center gap-3">
											<div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 font-black text-blue-600">
												{(sub.real_name || sub.username || '?')[0].toUpperCase()}
											</div>
											<div>
												<div class="flex items-center gap-1.5 text-sm font-black text-slate-900">
													{sub.real_name || sub.username}
													<span class="text-xs font-normal text-slate-400">(@{sub.username})</span>
												</div>
												<div class="mt-0.5 text-[11px] font-normal text-slate-400">
													사원 식별번호 #{sub.user_id}
												</div>
											</div>
										</div>
									</td>

									<td class="px-4 py-4">
										<span class="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700">
											<Icon icon="solar:users-group-rounded-bold" class="text-xs text-slate-400" />
											{sub.primary_group || '소속 미정'}
										</span>
									</td>

									<td class="px-4 py-4">
										<span class="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold {sub.badge_color || 'border-slate-200 bg-slate-50 text-slate-700'}">
											<Icon icon={sub.browser_icon || 'mdi:cellphone-wireless'} class="text-sm" />
											{sub.browser_type || 'Web Push'}
										</span>
									</td>

									<td class="px-4 py-4">
										<div class="flex items-center gap-2">
											<span class="max-w-xs truncate font-mono text-[11px] text-slate-500" title={sub.endpoint}>
												{sub.endpoint_preview || sub.endpoint}
											</span>
											<button
												type="button"
												onclick={() => copyEndpoint(sub.endpoint)}
												class="text-slate-400 transition hover:text-slate-700 print:hidden"
												title="엔드포인트 URL 전체 복사"
											>
												<Icon icon="solar:copy-linear" class="text-sm" />
											</button>
										</div>
									</td>

									<td class="px-5 py-4 text-right print:hidden">
										<button
											type="button"
											disabled={deletingId === sub.id}
											onclick={() => deleteSubscription(sub.id, sub.real_name || sub.username || String(sub.id))}
											class="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 shadow-xs transition hover:bg-rose-600 hover:text-white active:scale-95 disabled:opacity-40"
											title="구독 취소 및 삭제"
										>
											<Icon icon="solar:trash-bin-trash-bold" class="text-sm" />
											{deletingId === sub.id ? '삭제 중...' : '구독 삭제'}
										</button>
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{/if}
		</div>
	{:else}
		<div class="space-y-4 print:hidden">
			<PushOptionSection
				title="도메인별 자동 Web Push 발송 옵션 {savingDomainPushOptions ? '(저장 중...)' : ''}"
				subtitle="배차 확정, 휴무 신청·결재, 블랙박스 요청, 공지·지시, 설문 발송 시 Web Push 자동 전송 여부를 즉시 제어합니다. 발송은 WEB_PUSH 비동기 큐에서 순차 처리됩니다."
				options={domainPushOptions}
				items={domainPushOptionItems}
				onToggle={handleToggleDomainPushOption}
			/>

			<div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-5 py-3.5 text-xs font-medium text-slate-600">
				<span>게시판별 푸시(새 글·댓글·답글)는 <strong>게시판 관리</strong>에서, 발송 큐 이력은 <strong>예약 작업 관리</strong>에서 확인합니다.</span>
				<div class="flex items-center gap-2">
					<a href="/v1/admin/board" class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-bold text-slate-700 hover:bg-slate-100">
						게시판 관리 →
					</a>
					<a href="/v1/admin/tasks" class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-bold text-slate-700 hover:bg-slate-100">
						작업 큐 관제 →
					</a>
				</div>
			</div>
		</div>
	{/if}
</div>

<!-- ========================================================================= -->
<!-- 전체 푸시 즉시 발송 모달 (Portal) -->
<!-- ========================================================================= -->
{#if showSendModal}
	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		use:portal
		class="fixed inset-0 z-[9998] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
		transition:fade={{ duration: 150 }}
		onclick={(e) => {
			if (e.target === e.currentTarget && !sending) showSendModal = false;
		}}
	>
		<div class="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl sm:p-8">
			<div class="flex items-center justify-between border-b border-slate-100 pb-4">
				<div class="flex items-center gap-2.5">
					<div class="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 text-blue-600">
						<Icon icon="solar:plain-bold" class="text-xl" />
					</div>
					<div>
						<h3 class="text-lg font-black text-slate-900">전체 웹 푸시 즉시 발송</h3>
						<p class="text-[11px] font-bold text-slate-400">
							등록된 {subscriptions.length}대의 활성 기기에 브로드캐스트합니다
						</p>
					</div>
				</div>
				<button
					type="button"
					disabled={sending}
					onclick={() => (showSendModal = false)}
					class="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
				>
					<Icon icon="solar:close-circle-bold" class="text-xl" />
				</button>
			</div>

			<div class="mt-6 space-y-4">
				<div>
					<label for="push-title" class="mb-1.5 block text-xs font-black text-slate-700">푸시 알림 제목</label>
					<input
						id="push-title"
						type="text"
						class="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
						bind:value={pushData.title}
					/>
				</div>

				<div>
					<label for="push-body" class="mb-1.5 block text-xs font-black text-slate-700">푸시 알림 내용 (Body)</label>
					<textarea
						id="push-body"
						rows="4"
						class="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
						placeholder="발송할 핵심 메시지를 입력하세요..."
						bind:value={pushData.body}
					></textarea>
				</div>

				<div>
					<label for="push-url" class="mb-1.5 block text-xs font-black text-slate-700">클릭 시 이동할 URL (선택)</label>
					<input
						id="push-url"
						type="text"
						class="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 font-mono text-xs font-bold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
						placeholder="예: /v1/custom/dispatch 또는 /v1/app/board/notice"
						bind:value={pushData.url}
					/>
				</div>
			</div>

			<div class="mt-8 flex justify-end gap-3 border-t border-slate-100 pt-5">
				<button
					type="button"
					disabled={sending}
					class="rounded-xl border border-slate-300 px-5 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
					onclick={() => (showSendModal = false)}
				>
					취소
				</button>
				<button
					type="button"
					disabled={sending}
					class="flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-2.5 text-xs font-black text-white shadow-md transition hover:bg-blue-700 active:scale-95 disabled:opacity-50"
					onclick={sendPush}
				>
					<Icon icon="solar:plain-bold" class="text-base" />
					<span>{sending ? '발송 중...' : '지금 발송하기'}</span>
				</button>
			</div>
		</div>
	</div>
{/if}
