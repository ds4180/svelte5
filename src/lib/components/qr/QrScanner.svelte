<script lang="ts">
	/**
	 * ============================================================================
	 * [전사 공용 QR 스캐너 컴포넌트 (src/lib/components/qr/QrScanner.svelte)]
	 * ============================================================================
	 * - 100% 셀프호스팅: 브라우저 내장 BarcodeDetector 우선 + jsqr npm 자동 폴백
	 * - 실시간 카메라 스캔(전/후면 전환) + 이미지 파일 업로드 판독 동시 지원
	 */
	import { onDestroy } from 'svelte';
	import jsQR from 'jsqr';
	import Icon from '@iconify/svelte';
	import { toast } from '$lib/runes/toast.svelte';
	import { decodeQrFromImageFile } from '$lib/utils/qr';

	interface Props {
		onScan: (value: string) => void;
		continuous?: boolean;
	}

	let { onScan, continuous = false }: Props = $props();

	let videoEl = $state<HTMLVideoElement | null>(null);
	let hiddenCanvasEl = $state<HTMLCanvasElement | null>(null);
	let fileInputEl = $state<HTMLInputElement | null>(null);

	let scanning = $state(false);
	let facingMode = $state<'environment' | 'user'>('environment');
	let engineLabel = $state('대기 중');
	let errorMsg = $state('');
	let uploading = $state(false);

	let mediaStream: MediaStream | null = null;
	let rafId: number | null = null;
	let lastDecoded = '';
	let lastDecodedAt = 0;

	function stopCamera() {
		if (rafId !== null) {
			cancelAnimationFrame(rafId);
			rafId = null;
		}
		if (mediaStream) {
			mediaStream.getTracks().forEach((t) => t.stop());
			mediaStream = null;
		}
		if (videoEl) {
			videoEl.srcObject = null;
		}
		scanning = false;
	}

	async function startCamera() {
		errorMsg = '';
		if (!navigator.mediaDevices?.getUserMedia) {
			errorMsg = '이 브라우저는 카메라 API를 지원하지 않습니다. (HTTPS 또는 이미지 업로드 사용)';
			return;
		}
		stopCamera();
		try {
			mediaStream = await navigator.mediaDevices.getUserMedia({
				video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
				audio: false
			});
			if (videoEl) {
				videoEl.srcObject = mediaStream;
				await videoEl.play();
			}
			scanning = true;

			const hasNative = typeof (window as any).BarcodeDetector === 'function';
			const detector = hasNative
				? new (window as any).BarcodeDetector({ formats: ['qr_code'] })
				: null;
			engineLabel = detector ? 'Native BarcodeDetector' : 'Self-Hosted jsQR';

			const tickScan = async () => {
				if (!scanning || !videoEl) return;
				if (videoEl.readyState >= 2 && videoEl.videoWidth > 0) {
					let found: string | null = null;
					if (detector) {
						try {
							const codes = await detector.detect(videoEl);
							if (codes?.length > 0 && codes[0].rawValue) {
								found = String(codes[0].rawValue);
							}
						} catch {
							// fall back to jsQR below
						}
					}

					if (!found && hiddenCanvasEl) {
						const w = videoEl.videoWidth;
						const h = videoEl.videoHeight;
						if (hiddenCanvasEl.width !== w) hiddenCanvasEl.width = w;
						if (hiddenCanvasEl.height !== h) hiddenCanvasEl.height = h;
						const ctx = hiddenCanvasEl.getContext('2d', { willReadFrequently: true });
						if (ctx) {
							ctx.drawImage(videoEl, 0, 0, w, h);
							const imgData = ctx.getImageData(0, 0, w, h);
							const decoded = jsQR(imgData.data, w, h, { inversionAttempts: 'dontInvert' });
							if (decoded?.data) found = decoded.data;
						}
					}

					if (found) {
						const now = Date.now();
						if (found !== lastDecoded || now - lastDecodedAt > 2500) {
							lastDecoded = found;
							lastDecodedAt = now;
							if (navigator.vibrate) navigator.vibrate(60);
							onScan(found);
							if (!continuous) {
								stopCamera();
								return;
							}
						}
					}
				}
				rafId = requestAnimationFrame(tickScan);
			};

			rafId = requestAnimationFrame(tickScan);
		} catch (e) {
			errorMsg = e instanceof Error ? e.message : '카메라 권한을 확인할 수 없습니다.';
			stopCamera();
		}
	}

	async function switchCamera() {
		facingMode = facingMode === 'environment' ? 'user' : 'environment';
		if (scanning) {
			await startCamera();
		}
	}

	async function handleFileChange(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;
		uploading = true;
		errorMsg = '';
		try {
			const decoded = await decodeQrFromImageFile(file);
			if (decoded) {
				if (navigator.vibrate) navigator.vibrate(50);
				onScan(decoded);
				toast.success('이미지에서 QR 코드를 인식했습니다.');
			} else {
				errorMsg = '이미지에서 QR 코드를 찾지 못했습니다. 선명한 이미지로 다시 시도해 주세요.';
				toast.warning('QR 코드를 인식하지 못했습니다.');
			}
		} catch (err) {
			errorMsg = err instanceof Error ? err.message : '이미지 판독 오류';
		} finally {
			uploading = false;
			input.value = '';
		}
	}

	onDestroy(() => {
		stopCamera();
	});
</script>

<div class="space-y-4">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div class="flex flex-wrap items-center gap-2">
			{#if !scanning}
				<button
					type="button"
					onclick={startCamera}
					class="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-black text-white shadow-xs transition hover:bg-blue-700 active:scale-95"
				>
					<Icon icon="solar:camera-bold" class="text-base" />
					<span>카메라 스캔 시작</span>
				</button>
			{:else}
				<button
					type="button"
					onclick={stopCamera}
					class="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-black text-white shadow-xs transition hover:bg-rose-700 active:scale-95"
				>
					<Icon icon="solar:stop-circle-bold" class="text-base" />
					<span>카메라 중지</span>
				</button>
				<button
					type="button"
					onclick={switchCamera}
					class="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
				>
					<Icon icon="solar:restart-bold" class="text-sm" />
					<span>{facingMode === 'environment' ? '전면 카메라' : '후면 카메라'}</span>
				</button>
			{/if}

			<input
				bind:this={fileInputEl}
				type="file"
				accept="image/*"
				onchange={handleFileChange}
				class="hidden"
			/>
			<button
				type="button"
				disabled={uploading}
				onclick={() => fileInputEl?.click()}
				class="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-black text-emerald-700 transition hover:bg-emerald-600 hover:text-white disabled:opacity-50"
			>
				<Icon icon="solar:gallery-send-bold" class="text-base" />
				<span>{uploading ? '판독 중...' : '이미지에서 QR 읽기'}</span>
			</button>
		</div>

		<span class="rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-600">
			엔진: {engineLabel}
		</span>
	</div>

	{#if errorMsg}
		<div class="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700">
			{errorMsg}
		</div>
	{/if}

	<div class="relative overflow-hidden rounded-2xl border-2 border-slate-900 bg-slate-950">
		<video
			bind:this={videoEl}
			playsinline
			muted
			class="aspect-video w-full object-cover {scanning ? 'block' : 'hidden'}"
		></video>

		{#if !scanning}
			<div class="flex aspect-video flex-col items-center justify-center p-6 text-center text-slate-400">
				<Icon icon="solar:qr-code-bold-duotone" class="text-6xl text-slate-600" />
				<p class="mt-3 text-sm font-black text-slate-200">카메라 스캔 또는 이미지 업로드를 선택하세요</p>
				<p class="mt-1 text-xs font-medium text-slate-400">
					사내 링크·URL·Wi-Fi·연락처·차량번호 QR을 즉시 인식합니다
				</p>
			</div>
		{:else}
			<div class="pointer-events-none absolute inset-0 flex items-center justify-center">
				<div class="h-48 w-48 rounded-2xl border-4 border-emerald-400/90 shadow-[0_0_0_9999px_rgba(15,23,42,0.45)]"></div>
			</div>
		{/if}
	</div>

	<canvas bind:this={hiddenCanvasEl} class="hidden"></canvas>
</div>
