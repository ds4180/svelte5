<script lang="ts">
	import Icon from '@iconify/svelte';
	import { portal } from '$lib/actions/portal';
	import * as api from '$lib/api/admin';
	import { toast } from '$lib/runes/toast.svelte';
	import { formatDateTime } from '$lib/utils';

	let {
		open = $bindable(false),
		initialLogType = '',
		initialAppId = '',
		initialSeverity = '',
		initialQuery = '',
		appOptions = [],
		maxRows = 5000,
		allowCsvExport = true
	}: {
		open?: boolean;
		initialLogType?: string;
		initialAppId?: string;
		initialSeverity?: string;
		initialQuery?: string;
		appOptions?: Array<{ id: string; label: string }>;
		maxRows?: number;
		allowCsvExport?: boolean;
	} = $props();

	let logType = $state('');
	let appId = $state('');
	let severity = $state('');
	let action = $state('');
	let startDate = $state('');
	let endDate = $state('');
	let query = $state('');
	let limit = $state(1000);

	let previewLoading = $state(false);
	let previewTotal = $state<number | null>(null);
	let previewItems = $state<any[]>([]);
	let printBusy = $state(false);

	function toDateStr(d: Date): string {
		const y = d.getFullYear();
		const m = String(d.getMonth() + 1).padStart(2, '0');
		const day = String(d.getDate()).padStart(2, '0');
		return `${y}-${m}-${day}`;
	}

	function applyDateRange(daysAgo: number) {
		const now = new Date();
		const start = new Date(now);
		start.setDate(now.getDate() - daysAgo);
		startDate = toDateStr(start);
		endDate = toDateStr(now);
		fetchPreview();
	}

	function applyThisMonth() {
		const now = new Date();
		const first = new Date(now.getFullYear(), now.getMonth(), 1);
		startDate = toDateStr(first);
		endDate = toDateStr(now);
		fetchPreview();
	}

	function applyPreset(preset: 'read_confirm' | 'page_view' | 'security' | 'widgets') {
		if (preset === 'read_confirm') {
			appId = 'page';
			logType = 'CHANGE';
			action = 'PAGE_READ_CONFIRM';
			severity = '';
		} else if (preset === 'page_view') {
			appId = 'page';
			logType = 'ACCESS';
			action = 'PAGE_VIEW';
			severity = '';
		} else if (preset === 'security') {
			appId = '';
			logType = 'SECURITY';
			action = '';
			severity = '';
		} else if (preset === 'widgets') {
			appId = 'widgets';
			logType = '';
			action = 'WIDGET_*';
			severity = '';
		}
		fetchPreview();
	}

	function buildFilterParams() {
		return {
			log_type: logType || undefined,
			app_id: appId || undefined,
			severity: severity || undefined,
			action: action.trim() || undefined,
			start_date: startDate || undefined,
			end_date: endDate || undefined,
			query: query.trim() || undefined
		};
	}

	async function fetchPreview() {
		previewLoading = true;
		try {
			const res = await api.adminGetAuditLogs<{ items: any[]; total: number }>({
				...buildFilterParams(),
				page: 1,
				page_size: 5
			});
			previewTotal = Number(res?.total ?? 0);
			previewItems = Array.isArray(res?.items) ? res.items : [];
		} catch {
			previewTotal = null;
			previewItems = [];
		} finally {
			previewLoading = false;
		}
	}

	$effect(() => {
		if (open) {
			logType =
				initialLogType && initialLogType !== 'SESSIONS' && initialLogType !== 'SETTINGS'
					? initialLogType
					: '';
			appId = initialAppId || '';
			severity = initialSeverity || '';
			query = initialQuery || '';
			action = '';
			startDate = '';
			endDate = '';
			limit = Math.min(1000, maxRows || 5000);
			fetchPreview();
		}
	});

	function handleDownloadCsv() {
		if (!allowCsvExport) {
			toast.warning('현재 관제 정책에 의해 CSV 내보내기가 비활성화되어 있습니다.');
			return;
		}
		const safeLimit = Math.max(1, Math.min(maxRows || 5000, Number(limit) || 1000));
		const url = api.adminGetAuditLogsExportUrl({
			...buildFilterParams(),
			limit: safeLimit
		});
		toast.info(`감사로그 CSV(최대 ${safeLimit.toLocaleString()}건) 다운로드를 시작합니다.`);
		window.location.href = url;
	}

	function escapeHtml(s: string): string {
		return String(s ?? '')
			.replace(/&/g, '&amp;')
			.replace(/</g, '&lt;')
			.replace(/>/g, '&gt;');
	}

	async function handlePrintReport() {
		if (printBusy) return;
		printBusy = true;
		try {
			const res = await api.adminGetAuditLogs<{ items: any[]; total: number }>({
				...buildFilterParams(),
				page: 1,
				page_size: 100
			});
			const rows = Array.isArray(res?.items) ? res.items : [];
			const total = Number(res?.total ?? rows.length);
			if (rows.length === 0) {
				toast.warning('출력할 감사로그 데이터가 없습니다.');
				return;
			}

			const win = window.open('', '_blank', 'width=1024,height=780');
			if (!win) {
				toast.warning('팝업이 차단되어 인쇄 창을 열 수 없습니다. 팝업을 허용해 주세요.');
				return;
			}

			const filterDesc = [
				`기간: ${startDate || '전체'} ~ ${endDate || '현재'}`,
				`유형: ${logType || '전체'}`,
				`앱: ${appId || '전체'}`,
				action ? `행위: ${action}` : '',
				query ? `검색어: ${query}` : ''
			]
				.filter(Boolean)
				.join(' · ');

			const tbody = rows
				.map((r: any, i: number) => {
					const meta = r.metadata_payload || {};
					const method =
						meta.method === 'biometric'
							? `지문서명${meta.device_name ? ` (${meta.device_name})` : ''}`
							: meta.method === 'button'
								? '일반확인'
								: '';
					return `<tr>
						<td style="text-align:center">${i + 1}</td>
						<td style="white-space:nowrap">${escapeHtml(r.created_at ? formatDateTime(r.created_at) : '-')}</td>
						<td>${escapeHtml(r.app_id || '-')} / ${escapeHtml(r.log_type || '')}</td>
						<td><code>${escapeHtml(r.action || '')}</code></td>
						<td>${escapeHtml(r.user_summary || 'SYSTEM')}</td>
						<td>${escapeHtml(r.title || '')}${method ? `<br/><small style="color:#4338ca">[${escapeHtml(method)}]</small>` : ''}</td>
					</tr>`;
				})
				.join('');

			win.document.write(`<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8" />
<title>통합 감사로그 리포트</title>
<style>
  body { font-family: 'Noto Sans KR', sans-serif; color: #0f172a; padding: 24px; font-size: 12px; }
  h1 { font-size: 18px; margin: 0 0 6px; }
  .meta { color: #475569; margin-bottom: 16px; font-size: 11px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; vertical-align: top; }
  th { background: #f1f5f9; font-weight: 700; }
  code { font-family: monospace; font-size: 11px; }
  @media print { .no-print { display: none; } body { padding: 0; } }
</style>
</head>
<body>
  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
    <h1>통합 관제 감사로그 리포트</h1>
    <button class="no-print" onclick="window.print()" style="padding:6px 14px;background:#0f172a;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer;">인쇄 / PDF 저장</button>
  </div>
  <div class="meta">출력일시: ${escapeHtml(new Date().toLocaleString('ko-KR'))} | 총 ${total.toLocaleString()}건 중 최신 ${rows.length}건 표시 | ${escapeHtml(filterDesc)}</div>
  <table>
    <thead>
      <tr>
        <th style="width:36px;text-align:center">#</th>
        <th style="width:130px">발생일시</th>
        <th style="width:110px">앱 / 유형</th>
        <th style="width:140px">행위(Action)</th>
        <th style="width:130px">수행자</th>
        <th>내용 / 비고</th>
      </tr>
    </thead>
    <tbody>${tbody}</tbody>
  </table>
</body>
</html>`);
			win.document.close();
		} catch {
			toast.error('인쇄용 리포트를 생성하지 못했습니다.');
		} finally {
			printBusy = false;
		}
	}
</script>

{#if open}
	<div
		use:portal
		class="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-4 py-6 backdrop-blur-xs sm:p-6"
		role="dialog"
		aria-modal="true"
		aria-label="감사로그 리포트 내보내기"
	>
		<div
			class="flex max-h-[calc(100dvh-3rem)] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
		>
			<!-- 헤더 -->
			<div class="flex items-center justify-between border-b border-slate-100 px-5 py-4">
				<div class="flex items-center gap-2.5">
					<div class="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
						<Icon icon="ph:file-csv-bold" class="h-5 w-5" />
					</div>
					<div>
						<h3 class="text-sm font-black text-slate-900 sm:text-base">
							감사로그 리포트 / CSV 내보내기
						</h3>
						<p class="text-[11px] text-slate-500">
							기간·행위 필터로 추출 대상을 미리 확인한 뒤 엑셀 CSV 또는 인쇄 보고서로 출력합니다.
						</p>
					</div>
				</div>
				<button
					type="button"
					onclick={() => (open = false)}
					class="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
				>
					<Icon icon="ph:x-bold" class="h-5 w-5" />
				</button>
			</div>

			<!-- 본문 -->
			<div class="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
				<!-- 빠른 프리셋 -->
				<div>
					<p class="mb-1.5 text-[11px] font-black text-slate-500">빠른 기간 · 리포트 프리셋</p>
					<div class="flex flex-wrap gap-1.5">
						<button type="button" onclick={() => applyDateRange(0)} class="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100">오늘</button>
						<button type="button" onclick={() => applyDateRange(6)} class="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100">최근 7일</button>
						<button type="button" onclick={applyThisMonth} class="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100">이번 달</button>
						<button type="button" onclick={() => applyPreset('read_confirm')} class="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-black text-indigo-700 hover:bg-indigo-100">🔐 필독·지문 서명만</button>
						<button type="button" onclick={() => applyPreset('page_view')} class="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-black text-blue-700 hover:bg-blue-100">👁️ 페이지 열람만</button>
						<button type="button" onclick={() => applyPreset('widgets')} class="rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1 text-[11px] font-black text-violet-700 hover:bg-violet-100">🧩 위젯 변경만</button>
						<button type="button" onclick={() => applyPreset('security')} class="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-black text-rose-700 hover:bg-rose-100">🛡️ 보안 로그만</button>
					</div>
				</div>

				<!-- 필터 폼 -->
				<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
					<div>
						<label class="mb-1 block font-black text-slate-700" for="exp-start">시작일</label>
						<input id="exp-start" type="date" bind:value={startDate} onchange={fetchPreview} class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
					</div>
					<div>
						<label class="mb-1 block font-black text-slate-700" for="exp-end">종료일</label>
						<input id="exp-end" type="date" bind:value={endDate} onchange={fetchPreview} class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
					</div>
					<div>
						<label class="mb-1 block font-black text-slate-700" for="exp-type">로그 유형</label>
						<select id="exp-type" bind:value={logType} onchange={fetchPreview} class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">
							<option value="">전체 유형</option>
							<option value="ACCESS">ACCESS (접속·열람)</option>
							<option value="CHANGE">CHANGE (도메인 변경·서명)</option>
							<option value="ERROR">ERROR (장애·오류)</option>
							<option value="SECURITY">SECURITY (보안·침해)</option>
						</select>
					</div>
					<div>
						<label class="mb-1 block font-black text-slate-700" for="exp-app">앱 식별자</label>
						<select id="exp-app" bind:value={appId} onchange={fetchPreview} class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">
							{#each appOptions as opt (opt.id)}
								<option value={opt.id}>{opt.label}</option>
							{/each}
						</select>
					</div>
					<div>
						<label class="mb-1 block font-black text-slate-700" for="exp-action">행위(Action) 필터 (와일드카드 * 지원)</label>
						<input id="exp-action" type="text" bind:value={action} onchange={fetchPreview} placeholder="예: PAGE_READ_CONFIRM, WIDGET_*" class="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs" />
					</div>
					<div>
						<label class="mb-1 block font-black text-slate-700" for="exp-limit">최대 추출 건수 (상한 {maxRows.toLocaleString()})</label>
						<input id="exp-limit" type="number" min="1" max={maxRows} bind:value={limit} class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
					</div>
				</div>

				<div class="flex items-end gap-2">
					<div class="flex-1">
						<label class="mb-1 block font-black text-slate-700" for="exp-query">키워드 검색 (제목·사용자·리소스 ID)</label>
						<input id="exp-query" type="text" bind:value={query} onkeydown={(e) => e.key === 'Enter' && fetchPreview()} placeholder="예: test2, ROOT, safety-sign" class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
					</div>
					<button
						type="button"
						onclick={fetchPreview}
						disabled={previewLoading}
						class="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-black text-white hover:bg-slate-700 disabled:opacity-50"
					>
						<Icon icon="ph:magnifying-glass-bold" class="h-3.5 w-3.5" />
						건수 확인
					</button>
				</div>

				<!-- 사전 건수 & 샘플 미리보기 -->
				<div class="rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5">
					<div class="flex items-center justify-between">
						<span class="font-black text-slate-800">
							{#if previewLoading}
								추출 대상 계산 중...
							{:else if previewTotal !== null}
								현재 조건 일치: <span class="text-blue-600">{previewTotal.toLocaleString()}건</span>
							{:else}
								건수 확인 버튼을 눌러 추출 대상을 확인하세요.
							{/if}
						</span>
						<span class="text-[10px] font-bold text-slate-400">
							CSV에는 인증방식·기기명 메타데이터 컬럼 자동 포함
						</span>
					</div>

					{#if previewItems.length > 0}
						<div class="mt-2.5 divide-y divide-slate-200/70 rounded-xl border border-slate-200 bg-white">
							{#each previewItems as row (row.id)}
								<div class="flex items-center justify-between gap-2 px-3 py-1.5 text-[11px]">
									<div class="min-w-0 flex-1 truncate">
										<span class="font-mono font-bold text-slate-500">[{row.action}]</span>
										<span class="ml-1 font-bold text-slate-800">{row.title}</span>
									</div>
									<span class="shrink-0 font-mono text-[10px] text-slate-400">
										{row.created_at ? formatDateTime(row.created_at) : '-'}
									</span>
								</div>
							{/each}
						</div>
					{/if}
				</div>
			</div>

			<!-- 푸터 액션 -->
			<div class="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 px-5 py-3.5">
				<button
					type="button"
					onclick={() => (open = false)}
					class="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
				>
					닫기
				</button>
				<button
					type="button"
					onclick={handlePrintReport}
					disabled={printBusy || previewTotal === 0}
					class="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-black text-slate-800 hover:bg-slate-50 disabled:opacity-50"
				>
					<Icon icon="ph:printer-bold" class="h-4 w-4" />
					<span>{printBusy ? '준비 중...' : '인쇄 / PDF 보고서'}</span>
				</button>
				<button
					type="button"
					onclick={handleDownloadCsv}
					disabled={!allowCsvExport || previewTotal === 0}
					class="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-black text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50"
				>
					<Icon icon="ph:download-simple-bold" class="h-4 w-4" />
					<span>엑셀용 CSV 다운로드</span>
				</button>
			</div>
		</div>
	</div>
{/if}
