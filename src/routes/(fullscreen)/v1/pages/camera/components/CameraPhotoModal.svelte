<script lang="ts">
	/**
	 * CameraPhotoModal.svelte
	 * @description 촬영 사진 전체화면 확대 및 저장/업로드 모달
	 */
	import Icon from '@iconify/svelte';

	let {
		selectedPhotoUrl = null,
		capturedGallery = [],
		isUploading = false,
		onClose,
		onUpload,
		onCopyPath
	}: {
		selectedPhotoUrl?: string | null;
		capturedGallery?: Array<{ url: string; fileName?: string; uploaded?: boolean; serverUrl?: string | null }>;
		isUploading?: boolean;
		onClose: () => void;
		onUpload: (url: string, fileName?: string) => void;
		onCopyPath: (text: string, label: string) => void;
	} = $props();

	const currentPhoto = $derived(
		selectedPhotoUrl ? capturedGallery.find((p) => p.url === selectedPhotoUrl) : null
	);
</script>

{#if selectedPhotoUrl}
	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class="fixed inset-0 z-[10001] flex flex-col items-center justify-center bg-black/95 p-4 pb-12 backdrop-blur-md"
		onclick={(e) => {
			if (e.target === e.currentTarget) onClose();
		}}
	>
		<button
			type="button"
			onclick={() => onClose()}
			class="btn btn-circle btn-ghost btn-md absolute top-4 right-4 text-xl text-white"
		>
			✕
		</button>

		<div class="relative max-h-[70vh] max-w-full overflow-hidden rounded-3xl border border-white/20 shadow-2xl">
			<img src={selectedPhotoUrl} alt="Preview" class="max-h-[65vh] w-auto object-contain" />
			{#if currentPhoto?.uploaded}
				<div
					class="absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-sky-600/90 px-3 py-1 text-xs font-black text-white shadow-md backdrop-blur-xs"
				>
					<Icon icon="ph:check-circle-fill" class="text-sm" />
					내 파일함 저장 완료
				</div>
			{/if}
		</div>

		<div class="mt-5 flex flex-wrap items-center justify-center gap-2.5">
			<a
				href={selectedPhotoUrl}
				download={currentPhoto?.fileName || 'jeju_camera_download.jpg'}
				class="btn btn-sm rounded-xl border border-white/20 bg-slate-800 font-black text-white hover:bg-slate-700"
			>
				<Icon icon="ph:download-simple-bold" class="text-base" />
				스마트폰 저장
			</a>

			{#if currentPhoto?.uploaded}
				<button
					type="button"
					onclick={() => onCopyPath(currentPhoto.serverUrl || '', '내 파일함 경로')}
					class="btn btn-sm rounded-xl bg-sky-600 font-black text-white shadow-md hover:bg-sky-500"
				>
					<Icon icon="ph:copy-bold" class="text-base" />
					파일함 경로 복사
				</button>
			{:else}
				<button
					type="button"
					onclick={() => selectedPhotoUrl && onUpload(selectedPhotoUrl, currentPhoto?.fileName)}
					disabled={isUploading}
					class="btn btn-sm rounded-xl bg-blue-600 font-black text-white shadow-md hover:bg-blue-500 disabled:opacity-50"
				>
					{#if isUploading}
						<span class="loading loading-spinner loading-xs"></span>
						업로드 중...
					{:else}
						<Icon icon="ph:cloud-arrow-up-fill" class="text-base" />
						내 파일함에 업로드
					{/if}
				</button>
			{/if}

			<button
				type="button"
				onclick={() => onClose()}
				class="btn btn-sm btn-ghost rounded-xl text-slate-300 hover:text-white"
			>
				닫기
			</button>
		</div>
	</div>
{/if}
