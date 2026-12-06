<script lang="ts">
	import Icon from '@iconify/svelte';

	interface PresetAction {
		id: string;
		category: string;
		title: string;
		desc: string;
		icon: string;
		targetTab: 'single' | 'batch';
		path?: string;
		labelTitle: string;
		labelSubtitle?: string;
		centerText?: string;
		batchTemplate?: string;
		batchLines?: string;
	}

	interface Props {
		onApplyPreset: (preset: PresetAction) => void;
	}

	let { onApplyPreset }: Props = $props();

	const presets: PresetAction[] = [
		{
			id: 'blackbox-batch',
			category: '차량 부착 스티커',
			title: '차량별 블랙박스 교체·확인 요청 QR (대량)',
			desc: '차량 내부 부착용 스티커를 일괄 인쇄합니다. 운전원이 스캔하면 블랙박스 요청 화면으로 즉시 진입합니다.',
			icon: 'solar:videocamera-record-bold-duotone',
			targetTab: 'batch',
			labelTitle: '블랙박스 요청',
			batchTemplate: '{origin}/v1/custom/blackbox?vehicle={value}',
			batchLines: '70바1001\n70바1002\n70바1003\n70바1004\n70바1005\n70바1006'
		},
		{
			id: 'survey-batch',
			category: '현장 설문·점검',
			title: '차량·노선별 현장 설문 QR 스티커 (대량)',
			desc: '차고지나 차량에 부착해 스캔 한 번으로 설문 응답 화면을 여는 스티커 시트를 생성합니다.',
			icon: 'solar:clipboard-check-bold-duotone',
			targetTab: 'batch',
			labelTitle: '현장 설문',
			batchTemplate: '{origin}/v1/custom/survey?vehicle={value}',
			batchLines: '101번 노선,101\n201번 노선,201\n301번 노선,301\n401번 노선,401'
		},
		{
			id: 'dispatch-single',
			category: '운행·배차',
			title: '내 배차표 바로가기 안내문 QR',
			desc: '차고지 게시판에 붙여두면 기사님이 스캔 즉시 본인 배차표를 확인할 수 있습니다.',
			icon: 'solar:bus-bold-duotone',
			targetTab: 'single',
			path: '/v1/custom/dispatch',
			labelTitle: '오늘·내일 배차표 확인',
			labelSubtitle: '휴대폰 카메라로 스캔하세요',
			centerText: '배차'
		},
		{
			id: 'dayoff-single',
			category: '근태·휴무',
			title: '휴무·결근계 신청 바로가기 QR',
			desc: '사무실/휴게실 안내문용 휴무 신청 바로가기 QR을 생성합니다.',
			icon: 'solar:calendar-mark-bold-duotone',
			targetTab: 'single',
			path: '/v1/custom/dayoff',
			labelTitle: '휴무 · 결근계 신청',
			labelSubtitle: '모바일 간편 신청',
			centerText: '휴무'
		},
		{
			id: 'biometric-single',
			category: '보안·인증',
			title: '생체(지문) 인증 등록·공조 센터 QR',
			desc: '신규 사원 기기 등록이나 데스크톱 원격 지문 승인 센터 진입용 QR입니다.',
			icon: 'solar:shield-keyhole-bold-duotone',
			targetTab: 'single',
			path: '/v1/pages/biometric',
			labelTitle: '지문(Passkey) 보안 등록',
			labelSubtitle: '사원 본인 기기 인증',
			centerText: 'PASS'
		},
		{
			id: 'notice-board-single',
			category: '사내 소통',
			title: '공지사항 게시판 바로가기 QR',
			desc: '사내 공지사항 게시판 링크를 QR로 출력해 오프라인 게시물과 연동합니다.',
			icon: 'solar:bell-bing-bold',
			targetTab: 'single',
			path: '/v1/app/board/notice',
			labelTitle: '사내 공지사항',
			labelSubtitle: '최신 공지 바로 보기',
			centerText: '공지'
		}
	];
</script>

<div class="space-y-6">
	<div class="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
		{#each presets as preset (preset.id)}
			<div class="flex flex-col justify-between rounded-2xl border-2 border-slate-200 bg-white p-5 shadow-xs transition hover:border-blue-300">
				<div>
					<div class="flex items-center justify-between gap-2">
						<span class="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-black text-slate-600">
							{preset.category}
						</span>
						<span class="rounded-full px-2 py-0.5 text-[10px] font-black {preset.targetTab === 'batch' ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-700'}">
							{preset.targetTab === 'batch' ? '대량 시트' : '단건 라벨'}
						</span>
					</div>
					<div class="mt-3 flex items-center gap-2.5">
						<div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
							<Icon icon={preset.icon} class="text-xl" />
						</div>
						<h3 class="text-sm font-black text-slate-900">{preset.title}</h3>
					</div>
					<p class="mt-2.5 text-xs leading-relaxed font-medium text-slate-500">
						{preset.desc}
					</p>
				</div>

				<button
					type="button"
					onclick={() => onApplyPreset(preset)}
					class="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-black text-white transition hover:bg-blue-600 active:scale-95"
				>
					<span>이 프리셋으로 바로 생성 →</span>
				</button>
			</div>
		{/each}
	</div>

	<!-- 개발자/도메인 추출 재사용 가이드 -->
	<div class="rounded-2xl border-2 border-slate-200 bg-slate-900 p-5 text-slate-100">
		<div class="flex items-center gap-2 text-xs font-black tracking-wider text-blue-400 uppercase">
			<Icon icon="solar:code-file-bold" class="text-base" />
			<span>다른 도메인 화면에 QR 부품 추출 · 삽입 가이드</span>
		</div>
		<p class="mt-2 text-xs text-slate-300">
			공통 컴포넌트 <code class="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-blue-300">$lib/components/qr/QrCodeCard.svelte</code> 및
			<code class="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-emerald-300">$lib/components/qr/QrScanner.svelte</code>를
			어느 도메인(설문·블랙박스·배차·게시판)에든 한 줄로 끼워 넣어 바로 재사용할 수 있습니다.
		</p>
		<pre class="mt-3 overflow-x-auto rounded-xl bg-slate-950 p-3.5 font-mono text-[11px] leading-relaxed text-emerald-300">&lt;script lang="ts"&gt;
  import QrCodeCard from '$lib/components/qr/QrCodeCard.svelte';
  import QrScanner from '$lib/components/qr/QrScanner.svelte';
&lt;/script&gt;

&lt;QrCodeCard value=&#123;`$&#123;location.origin&#125;/v1/custom/blackbox?vehicle=70바1234`&#125; title="70바 1234" centerText="JEJU" /&gt;
&lt;QrScanner onScan=&#123;(val) =&gt; console.log('인식:', val)&#125; /&gt;</pre>
	</div>
</div>
