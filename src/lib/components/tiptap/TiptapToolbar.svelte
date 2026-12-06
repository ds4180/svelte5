<script lang="ts">
	/**
	 * ============================================================================
	 * [Tiptap 상단 서식 툴바 + 컨텍스트 바 (TiptapToolbar.svelte)]
	 * ============================================================================
	 */
	import type { Editor } from '@tiptap/core';
	import Icon from '@iconify/svelte';
	import type { BlockModalType } from './TiptapBlockModals.svelte';
	import type { ExtrasModalType } from './TiptapExtrasModal.svelte';

	interface Props {
		editor: Editor;
		enableUpload: boolean;
		hasPersonalVault: boolean;
		isDirectUploading: boolean;
		showUploadModal: boolean;
		showPersonalPicker: boolean;
		showHtmlSource: boolean;
		isZenMode: boolean;
		isTableActive: boolean;
		isCalloutActive: boolean;
		isImageActive: boolean;
		activeImageWidth: string | null;
		activeImageAlign: string;
		isSliderActive: boolean;
		activeSliderWidth: string | null;
		activeSliderAlign: string;
		onUploadFiles: (files: FileList | null) => void;
		onOpenUploadModal: () => void;
		onOpenPersonalPicker: () => void;
		onInsertTable: () => void;
		onInsertCallout: (variant: string) => void;
		onInsertDetails: () => void;
		onOpenBlockModal: (type: BlockModalType) => void;
		onOpenExtrasModal: (type: ExtrasModalType) => void;
		onToggleZenMode: () => void;
		onOpenChartModal: () => void;
		onOpenSliderModal: () => void;
		onOpenWidgetModal: () => void;
		onCopyHtmlSource: () => void;
		onToggleHtmlSource: () => void;
		onSetImageWidth: (width: string | null) => void;
		onSetImageAlign: (align: string) => void;
		onSetSliderWidth: (width: string | null) => void;
		onSetSliderAlign: (align: string) => void;
	}

	let {
		editor,
		enableUpload,
		hasPersonalVault,
		isDirectUploading,
		showUploadModal,
		showPersonalPicker,
		showHtmlSource,
		isZenMode,
		isTableActive,
		isCalloutActive,
		isImageActive,
		activeImageWidth,
		activeImageAlign,
		isSliderActive,
		activeSliderWidth,
		activeSliderAlign,
		onUploadFiles,
		onOpenUploadModal,
		onOpenPersonalPicker,
		onInsertTable,
		onInsertCallout,
		onInsertDetails,
		onOpenBlockModal,
		onOpenExtrasModal,
		onToggleZenMode,
		onOpenChartModal,
		onOpenSliderModal,
		onOpenWidgetModal,
		onCopyHtmlSource,
		onToggleHtmlSource,
		onSetImageWidth,
		onSetImageAlign,
		onSetSliderWidth,
		onSetSliderAlign
	}: Props = $props();

	let quickImageInput = $state<HTMLInputElement | null>(null);

	const setFontSize = (size: string) => (editor.chain().focus() as any).setFontSize(size).run();
	const setColor = (color: string) => (editor.chain().focus() as any).setColor(color).run();
	const toggleHeading = (level: 1 | 2 | 3) => editor.chain().focus().toggleHeading({ level }).run();
	const toggleHighlight = (color: string) => editor.chain().focus().toggleHighlight({ color }).run();
	const setTextAlign = (align: string) => editor.chain().focus().setTextAlign(align).run();
	const clearFormat = () => editor.chain().focus().unsetAllMarks().clearNodes().run();

	const addLink = () => {
		const url = window.prompt('URL을 입력하세요:');
		if (url) editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
	};

	const addImage = () => {
		const url = window.prompt('이미지 URL을 입력하세요:');
		if (url) editor.chain().focus().setImage({ src: url }).run();
	};

	function handleQuickInputChange(e: Event & { currentTarget: HTMLInputElement }) {
		onUploadFiles(e.currentTarget.files);
		e.currentTarget.value = '';
	}
</script>

<div class="sticky top-0 z-20 rounded-t-2xl border-b border-slate-200 bg-slate-50/95 backdrop-blur-sm">
	<div class="toolbar flex flex-wrap items-center gap-x-1 gap-y-1.5 px-2.5 py-2 sm:px-3">
		<!-- 1. Typography -->
		<div class="flex items-center gap-1">
			<select
				aria-label="글자 크기"
				onchange={(e) => setFontSize(e.currentTarget.value)}
				class="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
			>
				<option value="">크기</option>
				{#each ['12px', '14px', '16px', '18px', '20px', '24px', '32px', '48px'] as size (size)}
					<option value={size}>{size.replace('px', '')}px</option>
				{/each}
			</select>
			<button type="button" title="제목 1" onclick={() => toggleHeading(1)} class="tool-btn text-xs {editor.isActive('heading', { level: 1 }) ? 'active' : ''}">H1</button>
			<button type="button" title="제목 2" onclick={() => toggleHeading(2)} class="tool-btn text-xs {editor.isActive('heading', { level: 2 }) ? 'active' : ''}">H2</button>
			<button type="button" title="제목 3" onclick={() => toggleHeading(3)} class="tool-btn text-xs {editor.isActive('heading', { level: 3 }) ? 'active' : ''}">H3</button>
		</div>

		<div class="mx-1 h-5 w-px bg-slate-200"></div>

		<!-- 2. Core Formatting -->
		<div class="flex items-center gap-0.5">
			<button type="button" title="굵게" onclick={() => editor.chain().focus().toggleBold().run()} class="tool-btn {editor.isActive('bold') ? 'active' : ''}"><Icon icon="ph:text-b-bold" /></button>
			<button type="button" title="기울임" onclick={() => editor.chain().focus().toggleItalic().run()} class="tool-btn {editor.isActive('italic') ? 'active' : ''}"><Icon icon="ph:text-italic-bold" /></button>
			<button type="button" title="밑줄" onclick={() => editor.chain().focus().toggleUnderline().run()} class="tool-btn {editor.isActive('underline') ? 'active' : ''}"><Icon icon="ph:text-underline-bold" /></button>
			<button type="button" title="취소선" onclick={() => editor.chain().focus().toggleStrike().run()} class="tool-btn {editor.isActive('strike') ? 'active' : ''}"><Icon icon="ph:text-strikethrough-bold" /></button>
		</div>

		<div class="mx-1 h-5 w-px bg-slate-200"></div>

		<!-- 3. Colors -->
		<div class="flex items-center gap-1.5 px-1">
			{#each [
				{ color: '#0f172a', label: '검정' },
				{ color: '#dc2626', label: '빨강' },
				{ color: '#2563eb', label: '파랑' },
				{ color: '#16a34a', label: '초록' },
				{ color: '#d97706', label: '주황' },
				{ color: '#9333ea', label: '보라' }
			] as item (item.color)}
				<button
					type="button"
					title="글자색: {item.label}"
					onclick={() => setColor(item.color)}
					class="h-4.5 w-4.5 rounded-full ring-1 ring-slate-300 transition-transform hover:scale-115"
					style="background-color: {item.color}"
				></button>
			{/each}
		</div>

		<div class="mx-1 h-5 w-px bg-slate-200"></div>

		<!-- 4. Highlights -->
		<div class="flex items-center gap-1 px-0.5">
			{#each [
				{ color: '#fef08a', label: '노랑 형광펜' },
				{ color: '#bbf7d0', label: '초록 형광펜' },
				{ color: '#bfdbfe', label: '파랑 형광펜' },
				{ color: '#fecaca', label: '분홍 형광펜' }
			] as item (item.color)}
				<button
					type="button"
					title={item.label}
					onclick={() => toggleHighlight(item.color)}
					class="h-5 w-5 rounded-md ring-1 ring-slate-200 transition-transform hover:scale-105"
					style="background-color: {item.color}"
				></button>
			{/each}
			<button type="button" onclick={clearFormat} class="tool-btn ml-0.5 text-slate-500" title="서식 지우기">
				<Icon icon="ph:eraser-bold" />
			</button>
		</div>

		<div class="mx-1 h-5 w-px bg-slate-200"></div>

		<!-- 5. Alignment -->
		<div class="flex items-center gap-0.5">
			<button type="button" title="왼쪽 정렬" onclick={() => setTextAlign('left')} class="tool-btn {editor.isActive({ textAlign: 'left' }) ? 'active' : ''}"><Icon icon="ph:text-align-left-bold" /></button>
			<button type="button" title="가운데 정렬" onclick={() => setTextAlign('center')} class="tool-btn {editor.isActive({ textAlign: 'center' }) ? 'active' : ''}"><Icon icon="ph:text-align-center-bold" /></button>
			<button type="button" title="오른쪽 정렬" onclick={() => setTextAlign('right')} class="tool-btn {editor.isActive({ textAlign: 'right' }) ? 'active' : ''}"><Icon icon="ph:text-align-right-bold" /></button>
			<button type="button" title="양쪽 정렬" onclick={() => setTextAlign('justify')} class="tool-btn {editor.isActive({ textAlign: 'justify' }) ? 'active' : ''}"><Icon icon="ph:text-align-justify-bold" /></button>
		</div>

		<div class="mx-1 h-5 w-px bg-slate-200"></div>

		<!-- 6. Lists & Blocks -->
		<div class="flex items-center gap-0.5">
			<button type="button" title="글머리 기호 목록" onclick={() => editor.chain().focus().toggleBulletList().run()} class="tool-btn {editor.isActive('bulletList') ? 'active' : ''}"><Icon icon="ph:list-bullets-bold" /></button>
			<button type="button" title="번호 매기기 목록" onclick={() => editor.chain().focus().toggleOrderedList().run()} class="tool-btn {editor.isActive('orderedList') ? 'active' : ''}"><Icon icon="ph:list-numbers-bold" /></button>
			<button type="button" title="체크리스트 (할 일)" onclick={() => editor.chain().focus().toggleTaskList().run()} class="tool-btn {editor.isActive('taskList') ? 'active' : ''}"><Icon icon="ph:check-square-bold" /></button>
			<button type="button" title="인용구" onclick={() => editor.chain().focus().toggleBlockquote().run()} class="tool-btn {editor.isActive('blockquote') ? 'active' : ''}"><Icon icon="ph:quotes-bold" /></button>
			<button type="button" title="코드 블록" onclick={() => editor.chain().focus().toggleCodeBlock().run()} class="tool-btn {editor.isActive('codeBlock') ? 'active' : ''}"><Icon icon="ph:terminal-window-bold" /></button>
		</div>

		<div class="mx-1 h-5 w-px bg-slate-200"></div>

		<!-- 7. Media & Blocks -->
		<div class="flex flex-wrap items-center gap-0.5">
			<button type="button" title="링크 삽입" onclick={addLink} class="tool-btn {editor.isActive('link') ? 'active' : ''}"><Icon icon="ph:link-bold" /></button>
			<button type="button" title="이미지 URL 삽입" onclick={addImage} class="tool-btn"><Icon icon="ph:image-square-bold" /></button>
			{#if enableUpload}
				<button
					type="button"
					title="이미지 바로 업로드 (드래그·Ctrl+V 지원)"
					onclick={() => quickImageInput?.click()}
					disabled={isDirectUploading}
					class="tool-btn"
				>
					{#if isDirectUploading}
						<span class="loading loading-spinner loading-xs"></span>
					{:else}
						<Icon icon="ph:images-bold" />
					{/if}
				</button>
				<button
					type="button"
					title="파일 / 이미지 업로더 (모달)"
					onclick={onOpenUploadModal}
					class="tool-btn {showUploadModal ? 'active' : ''}"
				>
					<Icon icon="ph:upload-simple-bold" />
				</button>
				{#if hasPersonalVault}
					<button
						type="button"
						title="내 파일함(/USERS)에서 선택"
						onclick={onOpenPersonalPicker}
						class="tool-btn {showPersonalPicker ? 'active' : ''}"
					>
						<Icon icon="ph:folder-user-bold" />
					</button>
				{/if}
				<input
					type="file"
					accept="image/*"
					multiple
					bind:this={quickImageInput}
					onchange={handleQuickInputChange}
					class="hidden"
				/>
			{/if}
			<button type="button" title="표 삽입 (3×3)" onclick={onInsertTable} class="tool-btn {isTableActive ? 'active' : ''}"><Icon icon="ph:table-bold" /></button>
			<button type="button" title="콜아웃 박스" onclick={() => onInsertCallout('info')} class="tool-btn {isCalloutActive ? 'active' : ''}"><Icon icon="ph:megaphone-bold" /></button>
			<button type="button" title="접기 / 펼치기" onclick={onInsertDetails} class="tool-btn"><Icon icon="ph:caret-circle-down-bold" /></button>
			<button type="button" title="바로가기 버튼 카드" onclick={() => onOpenBlockModal('action')} class="tool-btn"><Icon icon="ph:cursor-click-bold" /></button>
			<button type="button" title="영상 / 지도 임베드" onclick={() => onOpenBlockModal('embed')} class="tool-btn"><Icon icon="ph:video-bold" /></button>
			<button type="button" title="차트 삽입" onclick={onOpenChartModal} class="tool-btn"><Icon icon="ph:chart-bar-bold" /></button>
			<button type="button" title="이미지 슬라이더 삽입" onclick={onOpenSliderModal} class="tool-btn {isSliderActive ? 'active' : ''}"><Icon icon="ph:slideshow-bold" /></button>
			<button type="button" title="QR 코드 카드 삽입" onclick={() => onOpenBlockModal('qr')} class="tool-btn text-emerald-700 hover:bg-emerald-50"><Icon icon="ph:qr-code-bold" /></button>
			<button type="button" title="동적 위젯 삽입" onclick={onOpenWidgetModal} class="tool-btn text-blue-700 hover:bg-blue-50"><Icon icon="ph:puzzle-piece-bold" /></button>
			<button type="button" title="문서 서식(템플릿) 삽입" onclick={() => onOpenExtrasModal('template')} class="tool-btn text-indigo-700 hover:bg-indigo-50"><Icon icon="ph:file-text-bold" /></button>
			<button type="button" title="전자서명 그려서 삽입" onclick={() => onOpenExtrasModal('signature')} class="tool-btn text-purple-700 hover:bg-purple-50"><Icon icon="ph:signature-bold" /></button>
			<button type="button" title="다단 레이아웃 · 컬러 배지" onclick={() => onOpenExtrasModal('layout')} class="tool-btn"><Icon icon="ph:columns-bold" /></button>
			<button type="button" title="찾기 및 바꾸기" onclick={() => onOpenExtrasModal('findReplace')} class="tool-btn"><Icon icon="ph:magnifying-glass-bold" /></button>
			<button type="button" title="구분선" onclick={() => editor.chain().focus().setHorizontalRule().run()} class="tool-btn"><Icon icon="ph:minus-bold" /></button>
		</div>

		<!-- 8. HTML 소스 / 복사 & History -->
		<div class="flex items-center gap-0.5 sm:ml-auto">
			<div class="mx-1 h-5 w-px bg-slate-200 sm:hidden"></div>
			<button type="button" title="본문 HTML 복사" aria-label="본문 HTML 복사" onclick={onCopyHtmlSource} class="tool-btn text-slate-600 hover:text-blue-700"><Icon icon="ph:copy-bold" /></button>
			<button type="button" title="HTML 소스 보기 / 직접 편집" aria-label="HTML 소스 보기 / 직접 편집" onclick={onToggleHtmlSource} class="tool-btn {showHtmlSource ? 'active' : 'text-slate-600 hover:text-blue-700'}"><Icon icon="ph:code-bold" /></button>
			<button type="button" title={isZenMode ? '전체화면 종료' : '집중 작성 전체화면 (Zen Mode)'} aria-label="집중 작성 전체화면" onclick={onToggleZenMode} class="tool-btn {isZenMode ? 'active' : 'text-slate-600 hover:text-blue-700'}"><Icon icon={isZenMode ? 'ph:arrows-in-simple-bold' : 'ph:arrows-out-simple-bold'} /></button>
			<div class="mx-1 h-5 w-px bg-slate-200"></div>
			<button type="button" title="실행 취소" aria-label="실행 취소" onclick={() => editor.chain().focus().undo().run()} class="tool-btn text-slate-400 hover:text-slate-700"><Icon icon="ph:arrow-counter-clockwise-bold" /></button>
			<button type="button" title="다시 실행" aria-label="다시 실행" onclick={() => editor.chain().focus().redo().run()} class="tool-btn text-slate-400 hover:text-slate-700"><Icon icon="ph:arrow-clockwise-bold" /></button>
		</div>
	</div>

	{#if isTableActive}
		<div class="flex flex-wrap items-center gap-1 border-t border-blue-100 bg-blue-50/80 px-3 py-1.5 text-xs">
			<span class="mr-1 inline-flex items-center gap-1 font-bold text-blue-700"><Icon icon="ph:table-bold" class="h-3.5 w-3.5" /> 표 편집</span>
			<button type="button" onclick={() => editor.chain().focus().addRowBefore().run()} class="table-btn">위 행 추가</button>
			<button type="button" onclick={() => editor.chain().focus().addRowAfter().run()} class="table-btn">아래 행 추가</button>
			<button type="button" onclick={() => editor.chain().focus().deleteRow().run()} class="table-btn">행 삭제</button>
			<div class="mx-1 h-4 w-px bg-blue-200"></div>
			<button type="button" onclick={() => editor.chain().focus().addColumnBefore().run()} class="table-btn">왼쪽 열 추가</button>
			<button type="button" onclick={() => editor.chain().focus().addColumnAfter().run()} class="table-btn">오른쪽 열 추가</button>
			<button type="button" onclick={() => editor.chain().focus().deleteColumn().run()} class="table-btn">열 삭제</button>
			<div class="mx-1 h-4 w-px bg-blue-200"></div>
			<button type="button" onclick={() => editor.chain().focus().mergeCells().run()} class="table-btn">셀 병합</button>
			<button type="button" onclick={() => editor.chain().focus().splitCell().run()} class="table-btn">셀 분할</button>
			<button type="button" onclick={() => editor.chain().focus().toggleHeaderRow().run()} class="table-btn">헤더 행</button>
			<button type="button" onclick={() => editor.chain().focus().deleteTable().run()} class="table-btn text-rose-600 hover:bg-rose-100 hover:text-rose-700">표 삭제</button>
		</div>
	{/if}

	{#if isCalloutActive}
		<div class="flex flex-wrap items-center gap-1 border-t border-slate-200 bg-slate-100/90 px-3 py-1.5 text-xs">
			<span class="mr-1 font-bold text-slate-700">콜아웃 스타일:</span>
			<button type="button" onclick={() => onInsertCallout('info')} class="table-btn">안내(파랑)</button>
			<button type="button" onclick={() => onInsertCallout('warning')} class="table-btn">주의(노랑)</button>
			<button type="button" onclick={() => onInsertCallout('danger')} class="table-btn">위험(빨강)</button>
			<button type="button" onclick={() => onInsertCallout('success')} class="table-btn">완료(초록)</button>
			<button type="button" onclick={() => editor.chain().focus().lift('callout').run()} class="table-btn text-rose-600">박스 해제</button>
		</div>
	{/if}

	{#if isImageActive}
		<div class="flex flex-wrap items-center gap-1 border-t border-emerald-200 bg-emerald-50/90 px-3 py-1.5 text-xs">
			<span class="mr-1 font-bold text-emerald-800">이미지 크기:</span>
			{#each [{ label: '25%', val: '25%' }, { label: '50%', val: '50%' }, { label: '75%', val: '75%' }, { label: '100%', val: '100%' }, { label: '자동', val: null }] as opt (opt.label)}
				<button type="button" onclick={() => onSetImageWidth(opt.val)} class="table-btn {activeImageWidth === opt.val ? 'bg-emerald-600! text-white! border-emerald-600!' : ''}">{opt.label}</button>
			{/each}
			<div class="mx-1 h-4 w-px bg-emerald-200"></div>
			<span class="mr-1 font-bold text-emerald-800">배치:</span>
			{#each [{ label: '인라인(나란히)', val: 'inline' }, { label: '왼쪽', val: 'left' }, { label: '가운데', val: 'center' }, { label: '오른쪽', val: 'right' }] as opt (opt.val)}
				<button type="button" onclick={() => onSetImageAlign(opt.val)} class="table-btn {activeImageAlign === opt.val ? 'bg-emerald-600! text-white! border-emerald-600!' : ''}">{opt.label}</button>
			{/each}
		</div>
	{/if}

	{#if isSliderActive}
		<div class="flex flex-wrap items-center gap-1 border-t border-blue-200 bg-blue-50/90 px-3 py-1.5 text-xs">
			<span class="mr-1 font-bold text-blue-800">슬라이더 크기:</span>
			{#each [{ label: '25%', val: '25%' }, { label: '50%', val: '50%' }, { label: '75%', val: '75%' }, { label: '100%', val: '100%' }, { label: '자동', val: null }] as opt (opt.label)}
				<button type="button" onclick={() => onSetSliderWidth(opt.val)} class="table-btn {activeSliderWidth === opt.val ? 'bg-blue-600! text-white! border-blue-600!' : ''}">{opt.label}</button>
			{/each}
			<div class="mx-1 h-4 w-px bg-blue-200"></div>
			<span class="mr-1 font-bold text-blue-800">배치:</span>
			{#each [{ label: '인라인(나란히)', val: 'inline' }, { label: '왼쪽', val: 'left' }, { label: '가운데', val: 'center' }, { label: '오른쪽', val: 'right' }] as opt (opt.val)}
				<button type="button" onclick={() => onSetSliderAlign(opt.val)} class="table-btn {activeSliderAlign === opt.val ? 'bg-blue-600! text-white! border-blue-600!' : ''}">{opt.label}</button>
			{/each}
		</div>
	{/if}
</div>

<style>
	.tool-btn {
		height: 2rem;
		min-width: 2rem;
		padding: 0 0.375rem;
		border-radius: 0.5rem;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		font-size: 0.95rem;
		font-weight: 600;
		transition: background-color 0.15s ease, color 0.15s ease;
		cursor: pointer;
		background: transparent;
		border: none;
		color: #475569;
	}
	.tool-btn:hover {
		background-color: #e2e8f0;
		color: #0f172a;
	}
	.tool-btn.active {
		background-color: #eff6ff;
		color: #2563eb;
		box-shadow: inset 0 0 0 1px #bfdbfe;
	}
	.table-btn {
		padding: 0.25rem 0.5rem;
		border-radius: 0.375rem;
		font-size: 0.75rem;
		font-weight: 600;
		color: #1e40af;
		background: rgba(255, 255, 255, 0.75);
		border: 1px solid #bfdbfe;
		cursor: pointer;
		transition: background-color 0.15s ease, color 0.15s ease;
	}
	.table-btn:hover {
		background-color: #dbeafe;
		color: #1e3a8a;
	}
</style>
