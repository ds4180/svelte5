<script lang="ts">
	import { browser } from '$app/environment';
	import Icon from '@iconify/svelte';
	import QrCodeCard from '$lib/components/qr/QrCodeCard.svelte';
	import {
		buildEmailPayload,
		buildGeoPayload,
		buildSmsPayload,
		buildTelPayload,
		buildUrlPayload,
		buildVCardPayload,
		buildWifiPayload,
		type QrErrorCorrectionLevel
	} from '$lib/utils/qr';

	export type SingleMode = 'internal' | 'url' | 'text' | 'wifi' | 'vcard' | 'phone' | 'email' | 'geo';

	interface Props {
		mode?: SingleMode;
		internalPath?: string;
		labelTitle?: string;
		labelSubtitle?: string;
		centerText?: string;
	}

	let {
		mode = $bindable<SingleMode>('internal'),
		internalPath = $bindable('/v1/custom/dispatch'),
		labelTitle = $bindable('사내 배차 확인'),
		labelSubtitle = $bindable('스캔하여 바로 이동'),
		centerText = $bindable('JEJU')
	}: Props = $props();

	let urlInput = $state('https://jeju.live');
	let textInput = $state('');
	let wifiSsid = $state('');
	let wifiPassword = $state('');
	let wifiEncryption = $state<'WPA' | 'WEP' | 'nopass'>('WPA');
	let wifiHidden = $state(false);

	let vcardName = $state('');
	let vcardOrg = $state('제주여객');
	let vcardTitle = $state('');
	let vcardPhone = $state('');
	let vcardEmail = $state('');
	let vcardUrl = $state('');
	let vcardNote = $state('');

	let phoneMode = $state<'tel' | 'sms'>('tel');
	let phoneNumber = $state('');
	let smsBody = $state('');

	let emailTo = $state('');
	let emailSubject = $state('');
	let emailBody = $state('');

	let geoLat = $state('33.4996');
	let geoLng = $state('126.5312');
	let geoLabel = $state('제주 차고지');

	// 스타일 옵션
	let size = $state(260);
	let ecc = $state<QrErrorCorrectionLevel>('M');
	let fgColor = $state('#0f172a');
	let bgColor = $state('#ffffff');
	let margin = $state(2);

	const origin = $derived(browser ? window.location.origin : 'https://jeju.live');

	const payload = $derived.by(() => {
		switch (mode) {
			case 'internal':
				return buildUrlPayload(internalPath, origin);
			case 'url':
				return buildUrlPayload(urlInput, origin);
			case 'text':
				return textInput.trim();
			case 'wifi':
				return buildWifiPayload({
					ssid: wifiSsid,
					password: wifiPassword,
					encryption: wifiEncryption,
					hidden: wifiHidden
				});
			case 'vcard':
				return buildVCardPayload({
					name: vcardName,
					org: vcardOrg,
					title: vcardTitle,
					phone: vcardPhone,
					email: vcardEmail,
					url: vcardUrl,
					note: vcardNote
				});
			case 'phone':
				return phoneMode === 'tel'
					? buildTelPayload(phoneNumber)
					: buildSmsPayload(phoneNumber, smsBody);
			case 'email':
				return buildEmailPayload(emailTo, emailSubject, emailBody);
			case 'geo':
				return buildGeoPayload(geoLat, geoLng, geoLabel);
			default:
				return '';
		}
	});

	const modes: Array<{ key: SingleMode; label: string; icon: string }> = [
		{ key: 'internal', label: '사내 경로', icon: 'solar:home-smile-angle-bold-duotone' },
		{ key: 'url', label: '웹 URL', icon: 'solar:link-bold' },
		{ key: 'text', label: '텍스트', icon: 'solar:document-text-bold' },
		{ key: 'wifi', label: 'Wi-Fi', icon: 'solar:wi-fi-router-bold' },
		{ key: 'vcard', label: '연락처', icon: 'solar:user-id-bold' },
		{ key: 'phone', label: '전화·문자', icon: 'solar:phone-bold' },
		{ key: 'email', label: '이메일', icon: 'solar:letter-bold' },
		{ key: 'geo', label: '위치(GPS)', icon: 'solar:map-point-bold' }
	];

	const colorPresets = [
		{ name: '다크 네이비', fg: '#0f172a', bg: '#ffffff' },
		{ name: '블루', fg: '#1d4ed8', bg: '#ffffff' },
		{ name: '에메랄드', fg: '#047857', bg: '#ffffff' },
		{ name: '로즈', fg: '#be123c', bg: '#ffffff' },
		{ name: '반전 다크', fg: '#ffffff', bg: '#0f172a' }
	];
</script>

<div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
	<!-- 좌측: 포맷 선택 + 입력 폼 + 스타일 옵션 -->
	<div class="space-y-5 lg:col-span-7 print:hidden">
		<!-- 8대 포맷 선택 바 -->
		<div class="rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-xs">
			<div class="mb-2.5 text-xs font-black tracking-wider text-slate-400 uppercase">1. QR 데이터 유형 선택</div>
			<div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
				{#each modes as m (m.key)}
					<button
						type="button"
						onclick={() => (mode = m.key)}
						class="flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-black transition {mode === m.key
							? 'border-blue-600 bg-blue-600 text-white shadow-xs'
							: 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'}"
					>
						<Icon icon={m.icon} class="text-sm" />
						<span>{m.label}</span>
					</button>
				{/each}
			</div>
		</div>

		<!-- 유형별 입력 폼 -->
		<div class="rounded-2xl border-2 border-slate-200 bg-white p-5 shadow-xs space-y-4">
			<div class="text-xs font-black tracking-wider text-slate-400 uppercase">2. 데이터 입력</div>

			{#if mode === 'internal'}
				<div class="space-y-3">
					<div>
						<label class="mb-1 block text-xs font-black text-slate-700">사내 앱 경로 (상대 경로 입력 시 도메인 자동 결합)</label>
						<input
							type="text"
							bind:value={internalPath}
							placeholder="/v1/custom/blackbox?vehicle=70바1234"
							class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 font-mono text-xs font-bold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
						/>
					</div>
					<div class="flex flex-wrap gap-1.5">
						{#each [
							{ label: '배차 확인', path: '/v1/custom/dispatch' },
							{ label: '블랙박스 요청', path: '/v1/custom/blackbox' },
							{ label: '휴무 신청', path: '/v1/custom/dayoff' },
							{ label: '현장 설문', path: '/v1/custom/survey' },
							{ label: '지문 인증', path: '/v1/pages/biometric' }
						] as q (q.path)}
							<button
								type="button"
								onclick={() => {
									internalPath = q.path;
									labelTitle = q.label;
								}}
								class="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100"
							>
								{q.label}
							</button>
						{/each}
					</div>
				</div>
			{:else if mode === 'url'}
				<div>
					<label class="mb-1 block text-xs font-black text-slate-700">웹 주소 (URL)</label>
					<input
						type="url"
						bind:value={urlInput}
						placeholder="https://example.com"
						class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 font-mono text-xs font-bold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
					/>
				</div>
			{:else if mode === 'text'}
				<div>
					<label class="mb-1 block text-xs font-black text-slate-700">텍스트 내용</label>
					<textarea
						rows="4"
						bind:value={textInput}
						placeholder="QR 코드에 담을 안내 문구, 자산 번호, 시리얼 코드 등을 입력하세요..."
						class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
					></textarea>
				</div>
			{:else if mode === 'wifi'}
				<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
					<div>
						<label class="mb-1 block text-xs font-black text-slate-700">와이파이 이름 (SSID)</label>
						<input type="text" bind:value={wifiSsid} placeholder="JEJU_OFFICE_5G" class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold" />
					</div>
					<div>
						<label class="mb-1 block text-xs font-black text-slate-700">암호화 방식</label>
						<select bind:value={wifiEncryption} class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold">
							<option value="WPA">WPA / WPA2 / WPA3</option>
							<option value="WEP">WEP</option>
							<option value="nopass">암호 없음 (개방형)</option>
						</select>
					</div>
					{#if wifiEncryption !== 'nopass'}
						<div>
							<label class="mb-1 block text-xs font-black text-slate-700">비밀번호</label>
							<input type="text" bind:value={wifiPassword} placeholder="비밀번호 입력" class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs font-bold" />
						</div>
					{/if}
					<label class="flex items-center gap-2 self-end pb-2 text-xs font-bold text-slate-700">
						<input type="checkbox" bind:checked={wifiHidden} class="h-4 w-4 rounded" />
						숨겨진 네트워크 (Hidden SSID)
					</label>
				</div>
			{:else if mode === 'vcard'}
				<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
					<div>
						<label class="mb-1 block text-xs font-black text-slate-700">이름 *</label>
						<input type="text" bind:value={vcardName} placeholder="홍길동" class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold" />
					</div>
					<div>
						<label class="mb-1 block text-xs font-black text-slate-700">소속/부서</label>
						<input type="text" bind:value={vcardOrg} placeholder="운수팀" class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold" />
					</div>
					<div>
						<label class="mb-1 block text-xs font-black text-slate-700">직책</label>
						<input type="text" bind:value={vcardTitle} placeholder="배차 담당" class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold" />
					</div>
					<div>
						<label class="mb-1 block text-xs font-black text-slate-700">휴대전화</label>
						<input type="tel" bind:value={vcardPhone} placeholder="010-1234-5678" class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs font-bold" />
					</div>
					<div>
						<label class="mb-1 block text-xs font-black text-slate-700">이메일</label>
						<input type="email" bind:value={vcardEmail} placeholder="user@jeju.live" class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs font-bold" />
					</div>
					<div>
						<label class="mb-1 block text-xs font-black text-slate-700">메모</label>
						<input type="text" bind:value={vcardNote} placeholder="비상 연락망" class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold" />
					</div>
				</div>
			{:else if mode === 'phone'}
				<div class="space-y-3">
					<div class="flex gap-2">
						<button type="button" onclick={() => (phoneMode = 'tel')} class="rounded-xl border px-3 py-1.5 text-xs font-black {phoneMode === 'tel' ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-slate-50 text-slate-700'}">전화 걸기 (tel:)</button>
						<button type="button" onclick={() => (phoneMode = 'sms')} class="rounded-xl border px-3 py-1.5 text-xs font-black {phoneMode === 'sms' ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-slate-50 text-slate-700'}">문자 보내기 (sms:)</button>
					</div>
					<div>
						<label class="mb-1 block text-xs font-black text-slate-700">전화번호</label>
						<input type="tel" bind:value={phoneNumber} placeholder="064-123-4567" class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs font-bold" />
					</div>
					{#if phoneMode === 'sms'}
						<div>
							<label class="mb-1 block text-xs font-black text-slate-700">기본 문자 내용 (선택)</label>
							<input type="text" bind:value={smsBody} placeholder="차량 점검 요청합니다." class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold" />
						</div>
					{/if}
				</div>
			{:else if mode === 'email'}
				<div class="space-y-3">
					<div>
						<label class="mb-1 block text-xs font-black text-slate-700">받는 사람 이메일</label>
						<input type="email" bind:value={emailTo} placeholder="admin@jeju.live" class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs font-bold" />
					</div>
					<div>
						<label class="mb-1 block text-xs font-black text-slate-700">제목</label>
						<input type="text" bind:value={emailSubject} placeholder="[문의]" class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold" />
					</div>
					<div>
						<label class="mb-1 block text-xs font-black text-slate-700">본문</label>
						<textarea rows="2" bind:value={emailBody} class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold"></textarea>
					</div>
				</div>
			{:else if mode === 'geo'}
				<div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
					<div>
						<label class="mb-1 block text-xs font-black text-slate-700">위도 (Latitude)</label>
						<input type="text" bind:value={geoLat} class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs font-bold" />
					</div>
					<div>
						<label class="mb-1 block text-xs font-black text-slate-700">경도 (Longitude)</label>
						<input type="text" bind:value={geoLng} class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs font-bold" />
					</div>
					<div>
						<label class="mb-1 block text-xs font-black text-slate-700">장소명</label>
						<input type="text" bind:value={geoLabel} class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold" />
					</div>
				</div>
			{/if}
		</div>

		<!-- 스타일 · 라벨 커스터마이징 -->
		<div class="rounded-2xl border-2 border-slate-200 bg-white p-5 shadow-xs space-y-4">
			<div class="text-xs font-black tracking-wider text-slate-400 uppercase">3. 디자인 · 라벨 · 오류복원 설정</div>

			<div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
				<div>
					<label class="mb-1 block text-xs font-black text-slate-700">상단 제목 라벨</label>
					<input type="text" bind:value={labelTitle} placeholder="예: 70바 1234 블랙박스" class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold" />
				</div>
				<div>
					<label class="mb-1 block text-xs font-black text-slate-700">하단 안내 문구</label>
					<input type="text" bind:value={labelSubtitle} placeholder="카메라로 스캔하세요" class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold" />
				</div>
				<div>
					<label class="mb-1 block text-xs font-black text-slate-700">중앙 배지 (선택)</label>
					<input type="text" bind:value={centerText} maxlength="10" placeholder="비우면 배지 없음" class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold" />
				</div>
			</div>

			<div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
				<div>
					<label class="mb-1 block text-xs font-black text-slate-700">크기: {size}px</label>
					<input type="range" min="160" max="420" step="20" bind:value={size} class="w-full" />
				</div>
				<div>
					<label class="mb-1 block text-xs font-black text-slate-700">오류 복원 등급 (ECC)</label>
					<select bind:value={ecc} class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold">
						<option value="L">L (7% - 단순/고속)</option>
						<option value="M">M (15% - 표준 권장)</option>
						<option value="Q">Q (25% - 스티커/야외)</option>
						<option value="H">H (30% - 최고 내구성)</option>
					</select>
				</div>
				<div>
					<label class="mb-1 block text-xs font-black text-slate-700">여백 (Margin): {margin}</label>
					<input type="range" min="1" max="6" step="1" bind:value={margin} class="w-full" />
				</div>
			</div>

			<div class="flex flex-wrap items-center gap-2">
				<span class="text-xs font-black text-slate-600">색상 프리셋:</span>
				{#each colorPresets as cp (cp.name)}
					<button
						type="button"
						onclick={() => {
							fgColor = cp.fg;
							bgColor = cp.bg;
						}}
						class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
					>
						<span class="h-3 w-3 rounded-full border border-slate-300" style="background-color: {cp.fg};"></span>
						<span>{cp.name}</span>
					</button>
				{/each}
				<label class="ml-auto flex items-center gap-1.5 text-[11px] font-bold text-slate-600">
					전경 <input type="color" bind:value={fgColor} class="h-6 w-8 cursor-pointer rounded border-0" />
				</label>
				<label class="flex items-center gap-1.5 text-[11px] font-bold text-slate-600">
					배경 <input type="color" bind:value={bgColor} class="h-6 w-8 cursor-pointer rounded border-0" />
				</label>
			</div>
		</div>
	</div>

	<!-- 우측: 실시간 미리보기 카드 -->
	<div class="lg:col-span-5" data-print-section="QR 코드 라벨">
		<div class="sticky top-6 space-y-4">
			<QrCodeCard
				value={payload}
				title={labelTitle}
				subtitle={labelSubtitle || payload}
				{size}
				{margin}
				errorCorrectionLevel={ecc}
				{fgColor}
				{bgColor}
				{centerText}
				downloadName={labelTitle ? `qr_${labelTitle.replace(/\s+/g, '_')}` : 'qrcode'}
			/>

			{#if payload}
				<div class="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs print:hidden">
					<div class="mb-1 text-[11px] font-black text-slate-400 uppercase">인코딩된 원본 데이터 ({payload.length}자)</div>
					<pre class="max-h-32 overflow-auto whitespace-pre-wrap break-all font-mono text-[11px] text-slate-700">{payload}</pre>
				</div>
			{/if}
		</div>
	</div>
</div>
