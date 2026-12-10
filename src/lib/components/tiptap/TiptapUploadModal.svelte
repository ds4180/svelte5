<script lang="ts">
	/**
	 * TiptapUploadModal.svelte
	 * @description TipTap 에디터 파일·이미지 업로드 모달
	 */
	import { portal } from '$lib/actions/portal';
	import ImageUploader from '$lib/components/ImageUploader.svelte';
	import Icon from '@iconify/svelte';

	let {
		open = $bindable(false),
		slug = '',
		userSubPath = '',
		onUpload
	}: {
		open?: boolean;
		slug?: string;
		userSubPath?: string;
		onUpload: (assets: any) => void;
	} = $props();
</script>

{#if open}
	<div
		use:portal
		class="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
		role="dialog"
		aria-modal="true"
		aria-label="파일 및 이미지 업로드"
	>
		<div class="w-full max-w-lg rounded-3xl border-2 border-slate-200 bg-white p-6 shadow-2xl">
			<div class="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
				<div>
					<h3 class="text-base font-black text-slate-900">파일 · 이미지 업로드</h3>
					<p class="text-xs text-slate-500">
						PC 업로드 또는 내 파일함(/USERS)에서 선택할 수 있으며, 글 저장 시 {slug
							? `PAGES/${slug}`
							: '공용 영역'}으로 자동 배포됩니다.
					</p>
				</div>
				<button
					type="button"
					onclick={() => (open = false)}
					class="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
					aria-label="닫기"
				>
					<Icon icon="ph:x-bold" class="h-4 w-4" />
				</button>
			</div>

			<ImageUploader
				app_id="personal_vault"
				access_level="PRIVATE"
				sub_path={userSubPath}
				{onUpload}
			/>
		</div>
	</div>
{/if}
