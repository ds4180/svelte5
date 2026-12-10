<script lang="ts">
	/**
	 * CameraSettingsModal.svelte
	 * @description 카메라 풀옵션 세부 설정 모달
	 */
	import Icon from '@iconify/svelte';
	import { FILTER_PRESETS, RESOLUTION_PRESETS } from '../cameraConfig';

	let {
		open = false,
		user = null,
		selectedResolution,
		fitMode = 'cover',
		autoUpload = false,
		autoSave = false,
		shutterSound = true,
		uploadedHistory = [],
		onClose,
		onChangeFitMode,
		onChangeAutoUpload,
		onChangeAutoSave,
		onChangeShutterSound,
		onSelectResolution,
		onCopyPath
	}: {
		open?: boolean;
		user?: any;
		selectedResolution: string;
		fitMode?: string;
		autoUpload?: boolean;
		autoSave?: boolean;
		shutterSound?: boolean;
		uploadedHistory?: Array<{ thumbUrl: string; name: string; serverPath: string }>;
		onClose: () => void;
		onChangeFitMode: (mode: 'cover' | 'contain') => void;
		onChangeAutoUpload: (value: boolean) => void;
		onChangeAutoSave: (value: boolean) => void;
		onChangeShutterSound: (value: boolean) => void;
		onSelectResolution: (key: string) => void;
		onCopyPath: (text: string, label: string) => void;
	} = $props();
</script>

{#if open}
	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class="fixed inset-0 z-[10000] flex items-center justify-center bg-black/80 p-4 pb-12 backdrop-blur-md"
		onclick={(e) => {
			if (e.target === e.currentTarget) onClose();
		}}
	>
		<div class="max-h-[84dvh] w-full max-w-sm space-y-4 overflow-y-auto rounded-3xl border border-white/20 bg-slate-900 p-5 shadow-2xl">
			<div class="flex items-center justify-between border-b border-white/10 pb-3">
				<h4 class="flex items-center gap-2 text-base font-black text-white">
					<Icon icon="ph:camera-gear-fill" class="text-xl text-blue-400" />
					카메라 풀옵션 설정
				</h4>
				<button
					type="button"
					onclick={() => onClose()}
					class="btn btn-sm btn-circle btn-ghost text-slate-400 hover:text-white"
				>
					✕
				</button>
			</div>

			<div>
				<span class="mb-2 block text-xs font-bold text-slate-400 uppercase">1. 화질 해상도 선택</span>
				<div class="grid grid-cols-2 gap-2">
					{#each Object.entries(RESOLUTION_PRESETS) as [key, val] (key)}
						<button
							type="button"
							onclick={() => onSelectResolution(key)}
							class="rounded-xl border p-2.5 text-left transition {selectedResolution === key
								? 'border-blue-400 bg-blue-600 text-white'
								: 'border-white/10 bg-white/5 text-slate-300'}"
						>
							<div class="text-xs font-black">{val.label}</div>
							<div class="font-mono text-[10px] opacity-70">{val.width} x {val.height}</div>
						</button>
					{/each}
				</div>
			</div>

			<div>
				<span class="mb-2 block text-xs font-bold text-slate-400 uppercase">2. 화면 맞춤 (Fit Mode)</span>
				<div class="grid grid-cols-2 gap-2">
					<button
						type="button"
						onclick={() => onChangeFitMode('cover')}
						class="rounded-xl border py-2.5 text-xs font-black transition {fitMode === 'cover'
							? 'border-emerald-400 bg-emerald-600 text-white'
							: 'border-white/10 bg-white/5 text-slate-300'}"
					>
						꽉 채움 (Cover)
					</button>
					<button
						type="button"
						onclick={() => onChangeFitMode('contain')}
						class="rounded-xl border py-2.5 text-xs font-black transition {fitMode === 'contain'
							? 'border-emerald-400 bg-emerald-600 text-white'
							: 'border-white/10 bg-white/5 text-slate-300'}"
					>
						원본 전체 (Contain)
					</button>
				</div>
			</div>

			<div class="opacity-70">
				<div class="mb-2 flex items-center justify-between">
					<span class="text-xs font-bold text-slate-400 uppercase">3. 실시간 컬러 필터</span>
					<span class="rounded-md bg-white/5 px-2 py-0.5 text-[10px] font-bold text-slate-500">
						비활성화됨 (원본 고정)
					</span>
				</div>
				<div class="flex flex-wrap gap-1.5">
					{#each FILTER_PRESETS as f (f.key)}
						<button
							type="button"
							disabled
							class="cursor-not-allowed rounded-xl border px-3 py-1.5 text-xs font-bold transition {f.key === 'none'
								? 'border-purple-500/50 bg-purple-900/50 text-purple-200'
								: 'border-white/5 bg-white/5 text-slate-600'}"
							title="필터는 현재 원본으로 고정되어 있습니다."
						>
							{f.label}
						</button>
					{/each}
				</div>
			</div>

			<div class="space-y-3 border-t border-white/10 pt-3">
				<span class="block text-xs font-bold text-slate-400 uppercase">4. 저장 및 내 파일함 연동 옵션</span>

				<div class="flex items-center justify-between rounded-xl border border-sky-500/30 bg-sky-950/40 p-2.5">
					<div class="flex items-center gap-2">
						<Icon icon="ph:cloud-arrow-up-fill" class="text-lg text-sky-400" />
						<div>
							<div class="text-xs font-black text-white">촬영 즉시 내 파일함(WEBCAM)으로 업로드</div>
							<div class="text-[10px] text-sky-200/70">
								{#if user}
									보관 경로: USERS/{user.id}/WEBCAM ({user.username})
								{:else}
									<span class="font-bold text-rose-400">⚠️ 로그인 필요 (비로그인 상태)</span>
								{/if}
							</div>
						</div>
					</div>
					<input
						type="checkbox"
						checked={autoUpload}
						onchange={(e) => onChangeAutoUpload(e.currentTarget.checked)}
						class="toggle toggle-info toggle-sm"
					/>
				</div>

				<div class="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 p-2.5">
					<div class="flex items-center gap-2">
						<Icon icon="ph:download-simple-bold" class="text-lg text-emerald-400" />
						<div>
							<div class="text-xs font-black text-white">스마트폰에 자동 다운로드</div>
							<div class="text-[10px] text-slate-400">촬영 즉시 기기 갤러리에 파일 저장</div>
						</div>
					</div>
					<input
						type="checkbox"
						checked={autoSave}
						onchange={(e) => onChangeAutoSave(e.currentTarget.checked)}
						class="toggle toggle-success toggle-sm"
					/>
				</div>

				<div class="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 p-2.5">
					<div class="flex items-center gap-2">
						<Icon icon="ph:speaker-high-bold" class="text-lg text-amber-400" />
						<div>
							<div class="text-xs font-black text-white">찰칵 셔터 사운드</div>
							<div class="text-[10px] text-slate-400">Web Audio API 칩셋 합성음</div>
						</div>
					</div>
					<input
						type="checkbox"
						checked={shutterSound}
						onchange={(e) => onChangeShutterSound(e.currentTarget.checked)}
						class="toggle toggle-warning toggle-sm"
					/>
				</div>
			</div>

			{#if uploadedHistory.length > 0}
				<div class="border-t border-white/10 pt-3">
					<span class="mb-2 block text-xs font-bold text-sky-400 uppercase">
						📁 최근 내 파일함 업로드 이력 ({uploadedHistory.length})
					</span>
					<div class="max-h-32 space-y-1.5 overflow-y-auto pr-1">
						{#each uploadedHistory as up, idx (up.serverPath + '-' + idx)}
							<div class="flex items-center justify-between rounded-lg border border-white/10 bg-black/40 p-2 text-[11px]">
								<div class="flex items-center gap-2 truncate">
									<img src={up.thumbUrl} alt="Thumb" class="h-7 w-7 shrink-0 rounded object-cover" />
									<div class="truncate">
										<div class="truncate font-bold text-white">{up.name}</div>
										<div class="truncate font-mono text-[9px] text-slate-400">{up.serverPath}</div>
									</div>
								</div>
								<button
									type="button"
									onclick={() => onCopyPath(up.serverPath, '내 파일함 경로')}
									class="ml-2 shrink-0 rounded bg-sky-600 px-2 py-1 text-[10px] font-black text-white hover:bg-sky-500"
								>
									복사
								</button>
							</div>
						{/each}
					</div>
				</div>
			{/if}

			<button
				type="button"
				onclick={() => onClose()}
				class="mt-2 w-full rounded-2xl bg-white py-3 text-xs font-black text-black transition hover:bg-slate-200 active:scale-95"
			>
				확인 및 닫기
			</button>
		</div>
	</div>
{/if}
