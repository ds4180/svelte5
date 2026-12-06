<script lang="ts">
	import { onMount } from 'svelte';
	import { browser } from '$app/environment';
	import { goto } from '$app/navigation';
	import Icon from '@iconify/svelte';
	import QrScanner from '$lib/components/qr/QrScanner.svelte';
	import { toast } from '$lib/runes/toast.svelte';
	import { classifyScannedPayload, type ScannedQrMeta } from '$lib/utils/qr';

	interface ScanHistoryEntry {
		id: string;
		scannedAt: string;
		meta: ScannedQrMeta;
	}

	const STORAGE_KEY = 'jeju_qr_scan_history_v1';

	let continuous = $state(false);
	let latest = $state<ScanHistoryEntry | null>(null);
	let history = $state<ScanHistoryEntry[]>([]);

	function loadHistory() {
		if (!browser) return;
		try {
			const raw = localStorage.getItem(STORAGE_KEY);
			if (raw) {
				const parsed = JSON.parse(raw);
				if (Array.isArray(parsed)) history = parsed.slice(0, 30);
			}
		} catch {
			// ignore storage error
		}
	}

	function saveHistory(list: ScanHistoryEntry[]) {
		if (!browser) return;
		try {
			localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 30)));
		} catch {
			// ignore storage error
		}
	}

	function handleScan(rawValue: string) {
		const origin = browser ? window.location.origin : '';
		const meta = classifyScannedPayload(rawValue, origin);
		const entry: ScanHistoryEntry = {
			id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
			scannedAt: new Date().toLocaleTimeString('ko-KR'),
			meta
		};
		latest = entry;
		history = [entry, ...history].slice(0, 30);
		saveHistory(history);
		toast.success(`QR 인식 완료 (${meta.label})`);
	}

	function clearHistory() {
		history = [];
		latest = null;
		saveHistory([]);
		toast.info('스캔 기록을 모두 비웠습니다.');
	}

	async function copyRaw(text: string) {
		await navigator.clipboard.writeText(text);
		toast.success('스캔 결과를 복사했습니다.');
	}

	function openAction(meta: ScannedQrMeta) {
		if (meta.kind === 'INTERNAL_ROUTE' && meta.internalPath) {
			goto(meta.internalPath);
			return;
		}
		if (meta.kind === 'URL') {
			window.open(meta.raw, '_blank', 'noopener,noreferrer');
			return;
		}
		if (meta.kind === 'TEL' || meta.kind === 'SMS' || meta.kind === 'MAILTO' || meta.kind === 'GEO') {
			window.location.href = meta.raw;
		}
	}

	onMount(() => {
		loadHistory();
	});
</script>

<div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
	<!-- 좌측: 실시간 스캐너 -->
	<div class="space-y-4 lg:col-span-7">
		<div class="rounded-2xl border-2 border-slate-200 bg-white p-5 shadow-xs space-y-4">
			<div class="flex items-center justify-between">
				<h2 class="text-sm font-black text-slate-900">실시간 카메라 스캔 & 이미지 판독</h2>
				<label class="flex items-center gap-2 text-xs font-bold text-slate-600">
					<input type="checkbox" bind:checked={continuous} class="h-4 w-4 rounded" />
					연속 스캔 모드
				</label>
			</div>

			<QrScanner onScan={handleScan} {continuous} />
		</div>
	</div>

	<!-- 우측: 최근 인식 결과 + 스캔 이력 -->
	<div class="space-y-4 lg:col-span-5">
		{#if latest}
			<div class="rounded-2xl border-2 border-emerald-300 bg-emerald-50/70 p-5 shadow-xs space-y-3">
				<div class="flex items-center justify-between">
					<span class="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-black text-white">
						방금 인식됨 · {latest.meta.label}
					</span>
					<span class="text-[11px] font-bold text-slate-500">{latest.scannedAt}</span>
				</div>

				{#if latest.meta.summary}
					<div class="text-sm font-black text-slate-900">{latest.meta.summary}</div>
				{/if}

				<div class="rounded-xl border border-emerald-200 bg-white p-3 font-mono text-xs break-all text-slate-800">
					{latest.meta.raw}
				</div>

				<div class="flex flex-wrap gap-2">
					{#if latest.meta.kind === 'INTERNAL_ROUTE' || latest.meta.kind === 'URL' || latest.meta.kind === 'TEL' || latest.meta.kind === 'SMS' || latest.meta.kind === 'MAILTO' || latest.meta.kind === 'GEO'}
						<button
							type="button"
							onclick={() => latest && openAction(latest.meta)}
							class="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-black text-white hover:bg-blue-700"
						>
							<Icon icon="solar:arrow-right-up-bold" class="text-sm" />
							<span>{latest.meta.kind === 'INTERNAL_ROUTE' ? '사내 페이지로 즉시 이동' : '바로 실행 / 열기'}</span>
						</button>
					{/if}
					<button
						type="button"
						onclick={() => latest && copyRaw(latest.meta.raw)}
						class="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
					>
						<Icon icon="solar:copy-linear" class="text-sm" />
						<span>복사</span>
					</button>
				</div>
			</div>
		{/if}

		<div class="rounded-2xl border-2 border-slate-200 bg-white p-5 shadow-xs">
			<div class="mb-3 flex items-center justify-between">
				<h3 class="text-xs font-black tracking-wider text-slate-500 uppercase">
					최근 스캔 기록 ({history.length})
				</h3>
				{#if history.length > 0}
					<button
						type="button"
						onclick={clearHistory}
						class="text-[11px] font-bold text-rose-600 hover:underline"
					>
						기록 비우기
					</button>
				{/if}
			</div>

			{#if history.length === 0}
				<p class="py-8 text-center text-xs font-medium text-slate-400">
					아직 스캔된 QR 코드가 없습니다.
				</p>
			{:else}
				<div class="max-h-96 space-y-2 overflow-y-auto pr-1">
					{#each history as item (item.id)}
						<div class="flex items-start justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
							<div class="min-w-0 flex-1">
								<div class="flex items-center gap-1.5">
									<span class="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-black text-slate-700">
										{item.meta.label}
									</span>
									<span class="text-[10px] font-medium text-slate-400">{item.scannedAt}</span>
								</div>
								<div class="mt-1 truncate font-mono text-[11px] font-bold text-slate-800" title={item.meta.raw}>
									{item.meta.raw}
								</div>
							</div>
							<div class="flex shrink-0 items-center gap-1">
								{#if item.meta.kind === 'INTERNAL_ROUTE' || item.meta.kind === 'URL'}
									<button
										type="button"
										onclick={() => openAction(item.meta)}
										class="rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 text-[10px] font-black text-blue-700 hover:bg-blue-600 hover:text-white"
									>
										이동
									</button>
								{/if}
								<button
									type="button"
									onclick={() => copyRaw(item.meta.raw)}
									class="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-bold text-slate-600 hover:bg-slate-100"
								>
									복사
								</button>
							</div>
						</div>
					{/each}
				</div>
			{/if}
		</div>
	</div>
</div>
