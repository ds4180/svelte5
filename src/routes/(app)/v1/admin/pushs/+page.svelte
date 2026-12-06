<script lang="ts">
	/**
	 * ============================================================================
	 * [모바일/PC 웹 푸시 & 구독 기기 관제 (/v1/admin/pushs/+page.svelte)]
	 * ============================================================================
	 * - 공식 관리자 5단계 표준 셸(AdminPageShell) 기반 상태 오케스트레이터
	 */

	import { onDestroy, onMount } from 'svelte';
	import * as api from '$lib/api/admin';
	import { syncPushSubscription } from '$lib/pwa/serviceWorker';
	import { toast } from '$lib/runes/toast.svelte';
	import { getSiteTitle } from '$lib/config/site';
	import { formatApiError } from '$lib/utils/error';
	import AdminPageShell from '$lib/components/admin/AdminPageShell.svelte';
	import PrintAssist from '$lib/components/PrintAssist.svelte';
	import PushOptionSection from '$lib/components/PushOptionSection.svelte';
	import Icon from '@iconify/svelte';
	import PushDevicesTab from './components/PushDevicesTab.svelte';
	import PushQueueTab from './components/PushQueueTab.svelte';
	import PushSendModal from './components/PushSendModal.svelte';
	import PushSummaryCards from './components/PushSummaryCards.svelte';
	import {
		DOMAIN_PUSH_OPTION_ITEMS,
		type PushBroadcastData,
		type PushSubItem,
		type PushTaskItem,
		type PushTaskSummary,
		type QueueFilter
	} from './components/types';

	let activeTab = $state<'devices' | 'queue' | 'options'>('devices');
	let subscriptions = $state<PushSubItem[]>([]);
	let loading = $state(true);
	let queueLoading = $state(false);
	let pushTasks = $state<PushTaskItem[]>([]);
	let queueSummary = $state<PushTaskSummary>({
		total: 0,
		pending_count: 0,
		running_count: 0,
		all_sent_count: 0,
		partial_failed_count: 0,
		all_failed_count: 0,
		sent_24h: 0,
		failed_24h: 0,
		cleaned_24h: 0
	});
	let queueFilter = $state<QueueFilter>('all');
	let expandedTaskId = $state<number | null>(null);
	let resendingKey = $state<string | null>(null);
	let testingSubId = $state<number | null>(null);
	let pollTimer: ReturnType<typeof setInterval> | null = null;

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

	let pushData = $state<PushBroadcastData>({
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

	async function loadPushTasks(silent = false) {
		if (!silent) queueLoading = true;
		try {
			const res = await api.adminGetPushTasks<{
				summary?: PushTaskSummary;
				items?: PushTaskItem[];
			}>({
				delivery_filter: queueFilter,
				limit: 50
			});
			pushTasks = Array.isArray(res?.items) ? res.items : [];
			if (res?.summary) {
				queueSummary = res.summary;
			}
			syncQueuePolling();
		} catch (e) {
			if (!silent) toast.error('발송 큐 조회 실패: ' + formatApiError(e));
		} finally {
			if (!silent) queueLoading = false;
		}
	}

	function stopQueuePolling() {
		if (pollTimer) {
			clearInterval(pollTimer);
			pollTimer = null;
		}
	}

	function syncQueuePolling() {
		const hasActive =
			queueSummary.pending_count > 0 ||
			queueSummary.running_count > 0 ||
			pushTasks.some((t) => t.delivery_status === 'PENDING' || t.delivery_status === 'RUNNING');
		if (hasActive && !pollTimer) {
			pollTimer = setInterval(() => {
				loadPushTasks(true);
			}, 3000);
		} else if (!hasActive && pollTimer) {
			stopQueuePolling();
		}
	}

	async function refreshAll() {
		await Promise.all([loadSubscriptions(), loadPushTasks(), loadDomainPushOptions()]);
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
			activeTab = 'queue';
			queueFilter = 'all';
			await loadPushTasks();
			setTimeout(() => loadPushTasks(true), 2500);
		} catch (e) {
			toast.error('푸시 발송 실패: ' + formatApiError(e));
		} finally {
			sending = false;
		}
	}

	async function resendTask(task: PushTaskItem, scope: 'failed_only' | 'all') {
		const key = `${task.id}:${scope}`;
		if (resendingKey) return;
		const label =
			scope === 'failed_only'
				? `작업 #${task.id}의 실패 기기 ${task.result.retryable_failed_count}대에만 재발송하시겠습니까?`
				: `작업 #${task.id} ('${task.title}')을 원래 대상 전체에 다시 발송하시겠습니까?`;
		if (!confirm(label)) return;

		resendingKey = key;
		try {
			const res = await api.adminResendPushTask<{
				task_id?: number;
				target_count?: number | null;
			}>(task.id, scope);
			toast.success(
				scope === 'failed_only'
					? `실패 기기 ${res?.target_count ?? task.result.retryable_failed_count}대 재발송이 큐(#${res?.task_id ?? '-'})에 등록되었습니다.`
					: `전체 재발송이 큐(#${res?.task_id ?? '-'})에 등록되었습니다.`
			);
			await loadPushTasks();
			setTimeout(() => loadPushTasks(true), 2500);
		} catch (e) {
			toast.error('재발송 요청 실패: ' + formatApiError(e));
		} finally {
			resendingKey = null;
		}
	}

	async function sendTestPushToDevice(sub: PushSubItem) {
		if (testingSubId !== null) return;
		testingSubId = sub.id;
		try {
			const res = await api.adminTestPushSubscription<{ task_id?: number }>(sub.id);
			toast.success(
				`'${sub.real_name || sub.username}' 기기 테스트 푸시가 큐(#${res?.task_id ?? '-'})에 등록되었습니다.`
			);
			await loadPushTasks(true);
			setTimeout(() => loadPushTasks(true), 2500);
		} catch (e) {
			toast.error('테스트 푸시 실패: ' + formatApiError(e));
		} finally {
			testingSubId = null;
		}
	}

	async function selectQueueFilter(next: QueueFilter) {
		queueFilter = next;
		await loadPushTasks();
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
			toast.success(
				`전체 구독 기기(${res?.deleted_count ?? subscriptions.length}대)가 일괄 삭제되었습니다.`
			);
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
				toast.warning(
					'푸시 구독에 실패했습니다. 브라우저의 알림 권한(허용) 상태를 확인해 주세요.'
				);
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
		DOMAIN_PUSH_OPTION_ITEMS.filter((item) => Boolean(domainPushOptions[item.key])).length
	);

	onMount(() => {
		refreshAll();
	});

	onDestroy(() => {
		stopQueuePolling();
	});
</script>

<svelte:head>
	<title>{getSiteTitle('푸시·구독 관리')}</title>
</svelte:head>

<AdminPageShell
	badgeLabel="Web Push Governance"
	badgeIcon="solar:bell-bing-bold"
	routePath="/v1/admin/pushs"
	titlePrefix="푸시·"
	titleHighlight="구독 관리"
	subtitle="사원 기기별 Web Push 구독 진단, 도메인별 자동 발송 제어 및 전체 긴급 푸시 전송"
	{loading}
	onRefresh={refreshAll}
>
	{#snippet actions()}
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
	{/snippet}

	{#snippet summary()}
		<PushSummaryCards
			{stats}
			{queueSummary}
			onSelectDevices={() => (activeTab = 'devices')}
			onSelectQueueFilter={(filter) => {
				activeTab = 'queue';
				selectQueueFilter(filter);
			}}
		/>
	{/snippet}

	{#snippet tabs()}
		<button
			type="button"
			onclick={() => (activeTab = 'devices')}
			class="flex items-center gap-2 rounded-t-2xl px-5 py-3 text-sm font-black transition {activeTab ===
			'devices'
				? 'border-b-4 border-blue-600 bg-blue-50/50 text-blue-700'
				: 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}"
		>
			<Icon icon="solar:devices-bold-duotone" class="text-base" />
			<span>구독 기기 관리</span>
			<span class="rounded-full bg-slate-900/10 px-2 py-0.5 text-[11px] font-black"
				>{subscriptions.length}</span
			>
		</button>

		<button
			type="button"
			onclick={() => {
				activeTab = 'queue';
				loadPushTasks();
			}}
			class="flex items-center gap-2 rounded-t-2xl px-5 py-3 text-sm font-black transition {activeTab ===
			'queue'
				? 'border-b-4 border-blue-600 bg-blue-50/50 text-blue-700'
				: 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}"
		>
			<Icon icon="solar:plain-bold" class="text-base" />
			<span>발송 큐·실행 이력</span>
			<span class="rounded-full bg-slate-900/10 px-2 py-0.5 text-[11px] font-black"
				>{queueSummary.total}</span
			>
			{#if queueSummary.partial_failed_count + queueSummary.all_failed_count > 0}
				<span class="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-black text-amber-800">
					실패 {queueSummary.partial_failed_count + queueSummary.all_failed_count}
				</span>
			{/if}
		</button>

		<button
			type="button"
			onclick={() => (activeTab = 'options')}
			class="flex items-center gap-2 rounded-t-2xl px-5 py-3 text-sm font-black transition {activeTab ===
			'options'
				? 'border-b-4 border-blue-600 bg-blue-50/50 text-blue-700'
				: 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}"
		>
			<Icon icon="solar:bell-bing-bold" class="text-base" />
			<span>도메인별 자동 발송 설정</span>
			<span class="rounded-full bg-blue-100 px-2 py-0.5 text-[11px] font-black text-blue-700">
				{enabledDomainCount}/{DOMAIN_PUSH_OPTION_ITEMS.length}
			</span>
		</button>
	{/snippet}

	{#if activeTab === 'devices'}
		<PushDevicesTab
			{subscriptions}
			{filteredSubscriptions}
			{loading}
			{deletingAll}
			{deletingId}
			{testingSubId}
			bind:searchKeyword
			bind:platformFilter
			onDeleteAll={deleteAllSubscriptions}
			onCopyEndpoint={copyEndpoint}
			onSendTest={sendTestPushToDevice}
			onDeleteSub={deleteSubscription}
		/>
	{:else if activeTab === 'queue'}
		<PushQueueTab
			{pushTasks}
			{queueSummary}
			{queueFilter}
			{queueLoading}
			bind:expandedTaskId
			{resendingKey}
			onSelectFilter={selectQueueFilter}
			onRefreshQueue={() => loadPushTasks()}
			onResendTask={resendTask}
		/>
	{:else}
		<div class="space-y-4 print:hidden">
			<PushOptionSection
				title="도메인별 자동 Web Push 발송 옵션 {savingDomainPushOptions ? '(저장 중...)' : ''}"
				subtitle="배차 확정, 휴무 신청·결재, 블랙박스 요청, 공지·지시, 설문 발송 시 Web Push 자동 전송 여부를 즉시 제어합니다. 발송은 WEB_PUSH 비동기 큐에서 순차 처리됩니다."
				options={domainPushOptions}
				items={DOMAIN_PUSH_OPTION_ITEMS}
				onToggle={handleToggleDomainPushOption}
			/>

			<div
				class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-5 py-3.5 text-xs font-medium text-slate-600"
			>
				<span
					>게시판별 푸시(새 글·댓글·답글)는 <strong>게시판 관리</strong>에서, 발송 큐 이력은
					<strong>예약 작업 관리</strong>에서 확인합니다.</span
				>
				<div class="flex items-center gap-2">
					<a
						href="/v1/admin/board"
						class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-bold text-slate-700 hover:bg-slate-100"
					>
						게시판 관리 →
					</a>
					<a
						href="/v1/admin/tasks"
						class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-bold text-slate-700 hover:bg-slate-100"
					>
						작업 큐 관제 →
					</a>
				</div>
			</div>
		</div>
	{/if}
</AdminPageShell>

<PushSendModal
	bind:open={showSendModal}
	{sending}
	subscriptionCount={subscriptions.length}
	bind:pushData
	onSend={sendPush}
/>
