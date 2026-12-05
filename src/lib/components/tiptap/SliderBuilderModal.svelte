<script lang="ts">
	/**
	 * ============================================================================
	 * [Tiptap 이미지 슬라이더 생성 · 편집 모달 (SliderBuilderModal.svelte)]
	 * ============================================================================
	 * - 여러 장 이미지 직접 업로드(PRIVATE 임시 업로드 + 저장 시 자동 공용 승격)
	 * - 내 파일함(/USERS) 다중 선택 연동
	 * - 순서 변경(▲/▼), 장별 캡션, 화면 비율(16:9/4:3/1:1/자동), 자동 넘김, 썸네일 바, 크기·배치 풀 옵션
	 */
	import { env } from '$env/dynamic/public';
	import Icon from '@iconify/svelte';
	import { portal } from '$lib/actions/portal';
	import { getSecureMediaUrl } from '$lib/config/media';
	import { registerPendingPrivateAsset, uploadFiles } from '$lib/services/mediaService';
	import { toast } from '$lib/runes/toast.svelte';
	import { formatApiError } from '$lib/utils/error';
	import PersonalMediaPickerModal from '$lib/components/PersonalMediaPickerModal.svelte';
	import { parseSliderImages } from '$lib/components/tiptap/extensions';
	import type { SliderImageItem } from '$lib/components/ImageSlider.svelte';

	const PUBLIC_SERVER_URL = env.PUBLIC_SERVER_URL || '';

	export interface SliderNodeAttrs {
		images: string;
		title: string;
		aspect: '16/9' | '4/3' | '1/1' | 'auto' | string;
		autoplay: boolean;
		intervalMs: number;
		showThumbs: boolean;
		width: string | null;
		align: 'inline' | 'left' | 'center' | 'right' | string;
	}

	let {
		open = $bindable(false),
		initialAttrs = null,
		isEditing = false,
		onSave
	}: {
		open?: boolean;
		initialAttrs?: Partial<SliderNodeAttrs> | null;
		isEditing?: boolean;
		onSave?: (attrs: SliderNodeAttrs) => void;
	} = $props();

	let items = $state<SliderImageItem[]>([]);
	let title = $state('');
	let aspect = $state<'16/9' | '4/3' | '1/1' | 'auto'>('16/9');
	let autoplay = $state(false);
	let intervalMs = $state(4000);
	let showThumbs = $state(true);
	let width = $state<string | null>(null);
	let align = $state<'inline' | 'left' | 'center' | 'right'>('center');

	let uploading = $state(false);
	let showVaultPicker = $state(false);
	let fileInputEl = $state<HTMLInputElement | null>(null);

	// 모달이 열릴 때 초기값 동기화
	$effect(() => {
		if (!open) return;
		if (initialAttrs) {
			items = parseSliderImages(initialAttrs.images).map((img) => ({ ...img }));
			title = initialAttrs.title || '';
			aspect = (['16/9', '4/3', '1/1', 'auto'].includes(initialAttrs.aspect || '')
				? initialAttrs.aspect
				: '16/9') as any;
			autoplay = Boolean(initialAttrs.autoplay);
			intervalMs = Number(initialAttrs.intervalMs) || 4000;
			showThumbs = initialAttrs.showThumbs !== false;
			width = initialAttrs.width || null;
			align = (['inline', 'left', 'center', 'right'].includes(initialAttrs.align || '')
				? initialAttrs.align
				: 'center') as any;
		} else {
			items = [];
			title = '';
			aspect = '16/9';
			autoplay = false;
			intervalMs = 4000;
			showThumbs = true;
			width = null;
			align = 'center';
		}
	});

	function appendMediaAssets(rawAssets: any[]) {
		const added: SliderImageItem[] = [];
		for (const asset of rawAssets || []) {
			if (!asset) continue;
			if (asset.id && String(asset.access_level || 'PRIVATE').toUpperCase() === 'PRIVATE') {
				registerPendingPrivateAsset(asset.id);
			}
			const baseUrl =
				getSecureMediaUrl(PUBLIC_SERVER_URL, asset) ||
				(asset.id ? `${PUBLIC_SERVER_URL.replace(/\/+$/, '')}/media/serve/${asset.id}` : '');
			if (!baseUrl) continue;
			const thumbUrl = getSecureMediaUrl(PUBLIC_SERVER_URL, asset, 'sm') || baseUrl;
			added.push({
				src: baseUrl,
				thumb: thumbUrl,
				alt: asset.original_name || asset.meta_info?.original_name || '슬라이드 이미지',
				caption: ''
			});
		}
		if (added.length > 0) {
			items = [...items, ...added];
		}
	}

	async function handleDirectFileSelect(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const files = input?.files ? Array.from(input.files).filter((f) => f.type.startsWith('image/')) : [];
		if (input) input.value = '';
		if (files.length === 0) return;

		uploading = true;
		try {
			const res = await uploadFiles(files, {
				app_id: 'editor',
				access_level: 'PRIVATE'
			});
			const uploaded = Array.isArray(res)
				? res
				: Array.isArray(res?.assets)
					? res.assets
					: Array.isArray(res?.data)
						? res.data
						: res
							? [res]
							: [];
			appendMediaAssets(uploaded);
			toast.success(`${uploaded.length}장의 이미지가 슬라이더에 추가되었습니다.`);
		} catch (err) {
			toast.error(formatApiError(err, '슬라이더 이미지 업로드에 실패했습니다.'));
		} finally {
			uploading = false;
		}
	}

	function moveItem(index: number, delta: number) {
		const nextIdx = index + delta;
		if (nextIdx < 0 || nextIdx >= items.length) return;
		const copy = [...items];
		const [moved] = copy.splice(index, 1);
		copy.splice(nextIdx, 0, moved);
		items = copy;
	}

	function removeItem(index: number) {
		items = items.filter((_, i) => i !== index);
	}

	function handleSubmit() {
		if (items.length === 0) {
			toast.warning('슬라이더에 넣을 이미지를 1장 이상 추가해 주세요.');
			return;
		}
		onSave?.({
			images: JSON.stringify(items),
			title: title.trim(),
			aspect,
			autoplay,
			intervalMs: Number(intervalMs) || 4000,
			showThumbs,
			width,
			align
		});
		open = false;
	}
</script>

{#if open}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<div
		use:portal
		class="fixed inset-0 z-[9998] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs sm:p-5"
		onclick={(e) => {
			if (e.target === e.currentTarget) open = false;
		}}
	>
		<div
			class="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
		>
			<!-- 헤더 -->
			<header class="flex items-center justify-between border-b border-slate-100 px-5 py-4">
				<div class="flex items-center gap-2.5">
					<span class="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 text-blue-600">
						<Icon icon="ph:images-bold" class="h-5 w-5" />
					</span>
					<div>
						<h3 class="text-base font-black text-slate-900">
							{isEditing ? '이미지 슬라이더 수정' : '이미지 슬라이더 삽입'}
						</h3>
						<p class="text-xs font-medium text-slate-400">
							여러 장의 사진을 스와이프 슬라이더로 삽입합니다 (글 저장 시 공용 영역으로 자동 승격)
						</p>
					</div>
				</div>
				<button
					type="button"
					onclick={() => (open = false)}
					class="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
					aria-label="닫기"
				>
					<Icon icon="ph:x-bold" class="h-4 w-4" />
				</button>
			</header>

			<!-- 본문 스크롤 영역 -->
			<div class="flex-1 space-y-5 overflow-y-auto p-5">
				<!-- 1. 이미지 추가 버튼 영역 -->
				<div class="flex flex-wrap items-center gap-2">
					<input
						bind:this={fileInputEl}
						type="file"
						accept="image/*"
						multiple
						class="hidden"
						onchange={handleDirectFileSelect}
					/>
					<button
						type="button"
						onclick={() => fileInputEl?.click()}
						disabled={uploading}
						class="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-blue-700 disabled:opacity-50"
					>
						{#if uploading}
							<span class="loading loading-spinner loading-xs"></span>
							<span>업로드 중...</span>
						{:else}
							<Icon icon="ph:upload-simple-bold" class="h-4 w-4" />
							<span>사진 직접 업로드 (다중)</span>
						{/if}
					</button>
					<button
						type="button"
						onclick={() => (showVaultPicker = true)}
						disabled={uploading}
						class="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-50"
					>
						<Icon icon="ph:folder-open-bold" class="h-4 w-4" />
						<span>내 파일함(/USERS)에서 선택</span>
					</button>
					<span class="ml-auto text-xs font-bold text-slate-400">총 {items.length}장</span>
				</div>

				<!-- 2. 선택된 이미지 목록 (순서 변경 & 캡션) -->
				{#if items.length === 0}
					<div class="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 py-10 text-center text-slate-400">
						<Icon icon="ph:images-bold" class="mb-2 h-10 w-10 opacity-40" />
						<p class="text-xs font-bold text-slate-500">아직 추가된 사진이 없습니다.</p>
						<p class="mt-0.5 text-[11px]">위 버튼으로 사진을 여러 장 업로드하거나 내 파일함에서 선택하세요.</p>
					</div>
				{:else}
					<div class="space-y-2">
						{#each items as item, idx (`${item.src}-${idx}`)}
							<div class="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-2">
								<span class="w-5 text-center font-mono text-xs font-black text-slate-400">{idx + 1}</span>
								<img
									src={item.thumb || item.src}
									alt={item.alt || ''}
									class="h-12 w-16 shrink-0 rounded-lg border border-slate-200 bg-white object-cover"
								/>
								<input
									type="text"
									bind:value={item.caption}
									placeholder="사진 설명(캡션, 선택)"
									class="input input-bordered input-xs h-8 flex-1 bg-white text-xs"
								/>
								<div class="flex shrink-0 items-center gap-1">
									<button
										type="button"
										onclick={() => moveItem(idx, -1)}
										disabled={idx === 0}
										class="btn btn-ghost btn-xs px-1.5 disabled:opacity-30"
										title="위로 이동"
									>
										▲
									</button>
									<button
										type="button"
										onclick={() => moveItem(idx, 1)}
										disabled={idx === items.length - 1}
										class="btn btn-ghost btn-xs px-1.5 disabled:opacity-30"
										title="아래로 이동"
									>
										▼
									</button>
									<button
										type="button"
										onclick={() => removeItem(idx)}
										class="btn btn-ghost btn-xs px-1.5 text-rose-500 hover:bg-rose-50"
										title="제거"
									>
										<Icon icon="ph:trash-bold" class="h-3.5 w-3.5" />
									</button>
								</div>
							</div>
						{/each}
					</div>
				{/if}

				<!-- 3. 슬라이더 풀 옵션 설정 -->
				<div class="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2">
					<!-- 제목 -->
					<div class="sm:col-span-2">
						<label class="mb-1 block text-xs font-bold text-slate-600" for="slider-title-input">
							슬라이더 제목 (선택)
						</label>
						<input
							id="slider-title-input"
							type="text"
							bind:value={title}
							placeholder="예: 2026년 12월 현장 점검 사진"
							class="input input-bordered input-sm w-full bg-white text-xs"
						/>
					</div>

					<!-- 화면 비율 -->
					<div>
						<span class="mb-1.5 block text-xs font-bold text-slate-600">화면 비율</span>
						<div class="flex flex-wrap gap-1">
							{#each [{ label: '16:9', val: '16/9' }, { label: '4:3', val: '4/3' }, { label: '1:1', val: '1/1' }, { label: '원본(자동)', val: 'auto' }] as opt}
								<button
									type="button"
									onclick={() => (aspect = opt.val as any)}
									class="rounded-lg border px-2.5 py-1 text-xs font-bold transition {aspect === opt.val
										? 'border-blue-600 bg-blue-600 text-white'
										: 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'}"
								>
									{opt.label}
								</button>
							{/each}
						</div>
					</div>

					<!-- 자동 넘김 & 썸네일 바 -->
					<div class="space-y-2">
						<label class="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
							<input type="checkbox" bind:checked={showThumbs} class="checkbox checkbox-xs checkbox-primary" />
							<span>하단 미니 썸네일 바 표시</span>
						</label>
						<div class="flex flex-wrap items-center gap-2">
							<label class="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
								<input type="checkbox" bind:checked={autoplay} class="checkbox checkbox-xs checkbox-primary" />
								<span>자동 넘김</span>
							</label>
							{#if autoplay}
								<select bind:value={intervalMs} class="select select-bordered select-xs bg-white text-xs">
									<option value={3000}>3초</option>
									<option value={4000}>4초</option>
									<option value={5000}>5초</option>
									<option value={7000}>7초</option>
								</select>
							{/if}
						</div>
					</div>

					<!-- 크기(폭) -->
					<div>
						<span class="mb-1.5 block text-xs font-bold text-slate-600">슬라이더 폭 (데스크탑 기준)</span>
						<div class="flex flex-wrap gap-1">
							{#each [{ label: '25%', val: '25%' }, { label: '50%', val: '50%' }, { label: '75%', val: '75%' }, { label: '100%', val: '100%' }, { label: '자동', val: null }] as opt}
								<button
									type="button"
									onclick={() => (width = opt.val)}
									class="rounded-lg border px-2 py-1 text-xs font-bold transition {width === opt.val
										? 'border-emerald-600 bg-emerald-600 text-white'
										: 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'}"
								>
									{opt.label}
								</button>
							{/each}
						</div>
					</div>

					<!-- 배치 -->
					<div>
						<span class="mb-1.5 block text-xs font-bold text-slate-600">배치</span>
						<div class="flex flex-wrap gap-1">
							{#each [{ label: '인라인(나란히)', val: 'inline' }, { label: '왼쪽', val: 'left' }, { label: '가운데', val: 'center' }, { label: '오른쪽', val: 'right' }] as opt}
								<button
									type="button"
									onclick={() => (align = opt.val as any)}
									class="rounded-lg border px-2 py-1 text-xs font-bold transition {align === opt.val
										? 'border-emerald-600 bg-emerald-600 text-white'
										: 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'}"
								>
									{opt.label}
								</button>
							{/each}
						</div>
					</div>
				</div>
			</div>

			<!-- 하단 버튼 -->
			<footer class="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-3.5">
				<button
					type="button"
					onclick={() => (open = false)}
					class="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-100"
				>
					취소
				</button>
				<button
					type="button"
					onclick={handleSubmit}
					disabled={items.length === 0 || uploading}
					class="rounded-xl bg-slate-900 px-5 py-2 text-xs font-black text-white shadow-sm transition hover:bg-blue-600 disabled:opacity-40"
				>
					{isEditing ? '슬라이더 수정 반영' : `슬라이더 삽입 (${items.length}장)`}
				</button>
			</footer>
		</div>
	</div>
{/if}

<PersonalMediaPickerModal
	bind:open={showVaultPicker}
	multiple={true}
	onlyImages={true}
	title="슬라이더에 넣을 사진 선택 (/USERS)"
	onSelect={(assets) => {
		appendMediaAssets(assets);
		if (assets.length > 0) {
			toast.success(`${assets.length}장의 사진이 슬라이더에 추가되었습니다.`);
		}
	}}
/>
