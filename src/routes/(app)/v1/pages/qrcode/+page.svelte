<script lang="ts">
	/**
	 * ============================================================================
	 * [전사 통합 QR 코드 스튜디오 & 스캐너 (/v1/pages/qrcode/+page.svelte)]
	 * ============================================================================
	 * - 단건 생성(8대 포맷·디자인·배지·PNG/SVG), 대량 라벨 시트 인쇄,
	 *   실시간 카메라/이미지 스캐너, 사내 도메인 활용 프리셋을 한 곳에 집약합니다.
	 */
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import Icon from '@iconify/svelte';
	import PrintAssist from '$lib/components/PrintAssist.svelte';
	import { getSiteTitle } from '$lib/config/site';
	import QrSingleGeneratorTab, { type SingleMode } from './components/QrSingleGeneratorTab.svelte';
	import QrBatchGeneratorTab from './components/QrBatchGeneratorTab.svelte';
	import QrScannerTab from './components/QrScannerTab.svelte';
	import QrPresetsTab from './components/QrPresetsTab.svelte';
	import QrTokenTab from './components/QrTokenTab.svelte';

	type ActiveTab = 'single' | 'batch' | 'token' | 'scanner' | 'presets';

	let activeTab = $state<ActiveTab>('single');
	let incomingToken = $state('');
	let incomingAutoVerify = $state(false);

	onMount(() => {
		const tokenParam = page.url.searchParams.get('token');
		if (tokenParam) {
			incomingToken = tokenParam;
			incomingAutoVerify = page.url.searchParams.get('auto') === '1';
			activeTab = 'token';
		}
	});

	// 단건/대량 프리셋 연동 상태
	let singleMode = $state<SingleMode>('internal');
	let singlePath = $state('/v1/custom/dispatch');
	let singleTitle = $state('사내 배차 확인');
	let singleSubtitle = $state('스캔하여 바로 이동');
	let singleCenterText = $state('JEJU');

	let batchTemplate = $state('{origin}/v1/custom/blackbox?vehicle={value}');
	let batchLines = $state('70바1001\n70바1002\n70바1003\n70바1004\n70바1005\n70바1006');
	let batchTitlePrefix = $state('차량 블랙박스 QR');

	function handleApplyPreset(preset: {
		targetTab: 'single' | 'batch';
		path?: string;
		labelTitle: string;
		labelSubtitle?: string;
		centerText?: string;
		batchTemplate?: string;
		batchLines?: string;
	}) {
		if (preset.targetTab === 'batch') {
			batchTemplate = preset.batchTemplate ?? '';
			batchLines = preset.batchLines ?? '';
			batchTitlePrefix = preset.labelTitle;
			activeTab = 'batch';
		} else {
			singleMode = 'internal';
			singlePath = preset.path || '/v1';
			singleTitle = preset.labelTitle;
			singleSubtitle = preset.labelSubtitle || '스캔하여 바로 이동';
			singleCenterText = preset.centerText || '';
			activeTab = 'single';
		}
	}

	const tabs: Array<{ key: ActiveTab; label: string; icon: string }> = [
		{ key: 'single', label: '단건 QR 생성', icon: 'solar:qr-code-bold-duotone' },
		{ key: 'batch', label: '대량 생성 · 라벨 인쇄', icon: 'solar:printer-bold-duotone' },
		{ key: 'token', label: '단기 토큰 · 체크인', icon: 'solar:shield-keyhole-bold-duotone' },
		{ key: 'scanner', label: '카메라 · 이미지 스캔', icon: 'solar:camera-bold' },
		{ key: 'presets', label: '사내 업무 프리셋 · 추출 가이드', icon: 'solar:widget-add-bold-duotone' }
	];
</script>

<svelte:head>
	<title>{getSiteTitle('QR 코드 통합 스튜디오')}</title>
</svelte:head>

<div class="mx-auto max-w-7xl space-y-6 px-4 py-8 pb-24 font-['Noto_Sans_KR','Outfit'] md:space-y-8 md:px-6 lg:px-8">
	<!-- 헤더 & 액션바 (QR 스캔 진입 시 모바일에서 승인 카드가 첫 화면에 바로 보이도록 컴팩트 표시) -->
	<div class="flex flex-col gap-4 border-b-4 border-slate-900 pb-4 md:flex-row md:items-end md:justify-between md:pb-6 print:hidden {incomingToken ? 'hidden md:flex' : ''}">
		<div>
			<div class="flex items-center gap-2">
				<span class="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1 text-[11px] font-black tracking-widest text-blue-400 uppercase">
					<Icon icon="solar:qr-code-bold-duotone" class="text-xs" />
					QR Studio & Scanner
				</span>
				<span class="text-xs font-bold text-slate-400">/v1/pages/qrcode</span>
			</div>
			<h1 class="mt-2 text-3xl font-black tracking-tight text-slate-900 uppercase italic md:text-4xl">
				QR 코드 <span class="not-italic text-blue-600">통합 스튜디오</span>
			</h1>
			<p class="mt-1 text-sm font-medium text-slate-500">
				8대 표준 포맷 생성 · 대량 스티커 시트 인쇄 · 실시간 카메라/이미지 스캔 · 사내 업무 프리셋
			</p>
		</div>

		<div class="flex flex-wrap items-center gap-2">
			<PrintAssist
				title={activeTab === 'batch' ? '대량 QR 라벨 시트' : 'QR 코드 안내 라벨'}
				subtitle="QR 코드 통합 스튜디오 · /v1/pages/qrcode"
			/>
			<a
				href="/v1"
				class="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 shadow-xs transition hover:bg-slate-50"
			>
				<Icon icon="solar:home-smile-angle-bold-duotone" class="text-base text-slate-500" />
				<span>홈으로</span>
			</a>
		</div>
	</div>

	<!-- 탭 바 -->
	<div class="flex flex-wrap items-center gap-2 border-b-2 border-slate-200 print:hidden">
		{#each tabs as tab (tab.key)}
			<button
				type="button"
				onclick={() => (activeTab = tab.key)}
				class="flex items-center gap-2 rounded-t-2xl px-4 py-3 text-sm font-black transition {activeTab === tab.key
					? 'border-b-4 border-blue-600 bg-blue-50/50 text-blue-700'
					: 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}"
			>
				<Icon icon={tab.icon} class="text-base" />
				<span>{tab.label}</span>
			</button>
		{/each}
	</div>

	<!-- 탭 본문 -->
	{#if activeTab === 'single'}
		<QrSingleGeneratorTab
			bind:mode={singleMode}
			bind:internalPath={singlePath}
			bind:labelTitle={singleTitle}
			bind:labelSubtitle={singleSubtitle}
			bind:centerText={singleCenterText}
		/>
	{:else if activeTab === 'batch'}
		<QrBatchGeneratorTab
			bind:template={batchTemplate}
			bind:rawLines={batchLines}
			bind:titlePrefix={batchTitlePrefix}
		/>
	{:else if activeTab === 'token'}
		<QrTokenTab {incomingToken} autoVerify={incomingAutoVerify} />
	{:else if activeTab === 'scanner'}
		<QrScannerTab />
	{:else}
		<QrPresetsTab onApplyPreset={handleApplyPreset} />
	{/if}
</div>
