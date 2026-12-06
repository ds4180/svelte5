<script lang="ts">
	/**
	 * TiptapEditor.svelte (하이드레이션 방어 버전)
	 * @description 브라우저(client) 환경에서만 초기화되도록 가드 적용
	 */
	import { onMount, onDestroy, tick } from 'svelte';
	import { browser } from '$app/environment';
	import { beforeNavigate } from '$app/navigation';
	import { Editor } from '@tiptap/core';
	import StarterKit from '@tiptap/starter-kit';
	import Placeholder from '@tiptap/extension-placeholder';
	import TextAlign from '@tiptap/extension-text-align';
	import Highlight from '@tiptap/extension-highlight';
	import { TextStyle } from '@tiptap/extension-text-style';
	import Underline from '@tiptap/extension-underline';
	import Link from '@tiptap/extension-link';
	import { Table, TableRow, TableHeader, TableCell } from '@tiptap/extension-table';
	import TaskList from '@tiptap/extension-task-list';
	import TaskItem from '@tiptap/extension-task-item';
	import { FontSize, Color, ResponsiveImage } from '$lib/components/tiptap/textExtensions';
	import TiptapToolbar from '$lib/components/tiptap/TiptapToolbar.svelte';
	import TiptapBlockModals, { type BlockModalType } from '$lib/components/tiptap/TiptapBlockModals.svelte';
	import TiptapExtrasModal, { type ExtrasModalType } from '$lib/components/tiptap/TiptapExtrasModal.svelte';
	import {
		ChartNode,
		CalloutNode,
		DetailsNode,
		ActionCardNode,
		EmbedNode,
		ImageSliderNode,
		LiveWidgetNode,
		QrCodeNode,
		parseChartDatasets
	} from '$lib/components/tiptap/extensions';
	import { clearTiptapDraft, loadTiptapDraft, saveTiptapDraft } from '$lib/utils/tiptapDraft';
	import SliderBuilderModal from '$lib/components/tiptap/SliderBuilderModal.svelte';
	import WidgetInsertModal from '$lib/components/tiptap/WidgetInsertModal.svelte';
	import '$lib/components/tiptap/tiptap-blocks.css';
	import { env } from '$env/dynamic/public';
	import { getAuthContext } from '$lib/runes/auth.svelte';
	import { toast } from '$lib/runes/toast.svelte';
	import { portal } from '$lib/actions/portal';
	import { getSecureMediaUrl } from '$lib/config/media';
	import { registerPendingPrivateAsset, uploadFiles } from '$lib/services/mediaService';
	import { formatApiError } from '$lib/utils/error';
	import ImageUploader from '$lib/components/ImageUploader.svelte';
	import PersonalMediaPickerModal from '$lib/components/PersonalMediaPickerModal.svelte';
	import Icon from '@iconify/svelte';

	const PUBLIC_SERVER_URL = env.PUBLIC_SERVER_URL || '';
	const auth = getAuthContext();

	let {
		content = $bindable(''),
		content_json = $bindable<Record<string, any> | null>(null),
		editorInstance = $bindable<Editor | null>(null),
		slug = '',
		enableUpload = true,
		draftKey = '',
		warnOnLeave = true
	}: {
		content?: string;
		content_json?: Record<string, any> | null;
		editorInstance?: Editor | null;
		slug?: string;
		enableUpload?: boolean;
		draftKey?: string;
		warnOnLeave?: boolean;
	} = $props();

	let element = $state<HTMLDivElement | null>(null);
	let wrapperEl = $state<HTMLDivElement | null>(null);
	// 🛡️ [Svelte 5] 복잡한 외부 인스턴스는 $state.raw를 사용하여 Proxy 오버헤드와 충돌을 방지합니다.
	let editor = $state.raw<Editor | null>(null);
	let isMounted = $state(false);
	let isTableActive = $state(false);
	let isCalloutActive = $state(false);
	let isImageActive = $state(false);
	let activeImageWidth = $state<string | null>(null);
	let activeImageAlign = $state<string>('inline');
	let isSliderActive = $state(false);
	let activeSliderWidth = $state<string | null>(null);
	let activeSliderAlign = $state<string>('center');
	let showSliderModal = $state(false);
	let editingSliderPos = $state<number | null>(null);
	let sliderInitialAttrs = $state<Record<string, any> | null>(null);
	let showWidgetModal = $state(false);
	let editingWidgetPos = $state<number | null>(null);
	let widgetInitialId = $state('');
	let widgetInitialAttrs = $state<Record<string, any> | null>(null);
	let showUploadModal = $state(false);
	let showPersonalPicker = $state(false);
	let activeBlockModal = $state<BlockModalType>(null);
	let activeExtrasModal = $state<ExtrasModalType>(null);
	let isZenMode = $state(false);
	let editingChartPos = $state<number | null>(null);
	let isDirectUploading = $state(false);
	let showHtmlSource = $state(false);
	let htmlSourceDraft = $state('');
	let lastEmittedHtml = content || '';
	const userSubPath = $derived(auth.user?.id ? `USERS/${auth.user.id}` : '');

	// 💾 자동 임시저장 & 이탈 경고 상태
	let isDirty = $state(false);
	let draftSavedTime = $state('');
	let recoverableDraft = $state<{ html: string; savedAt: string } | null>(null);
	let draftSaveTimer: ReturnType<typeof setTimeout> | null = null;

	function scheduleDraftSave(html: string) {
		if (!draftKey || !browser) return;
		if (draftSaveTimer) clearTimeout(draftSaveTimer);
		draftSaveTimer = setTimeout(() => {
			const savedIso = saveTiptapDraft(draftKey, html);
			if (savedIso) {
				draftSavedTime = new Date(savedIso).toLocaleTimeString('ko-KR', {
					hour: '2-digit',
					minute: '2-digit',
					second: '2-digit'
				});
			}
		}, 1200);
	}

	function restoreDraft() {
		if (!recoverableDraft || !editor) return;
		const html = recoverableDraft.html;
		lastEmittedHtml = html;
		content = html;
		editor.commands.setContent(html, { emitUpdate: false });
		content_json = editor.getJSON();
		isDirty = true;
		recoverableDraft = null;
		toast.success('임시저장된 본문을 복원했습니다.');
	}

	function discardDraft() {
		if (draftKey) clearTiptapDraft(draftKey);
		recoverableDraft = null;
		draftSavedTime = '';
		toast.info('임시저장 본문을 삭제했습니다.');
	}

	const handleBeforeUnload = (ev: BeforeUnloadEvent) => {
		if (warnOnLeave && isDirty && draftKey && loadTiptapDraft(draftKey)) {
			ev.preventDefault();
			ev.returnValue = '';
		}
	};

	beforeNavigate(({ cancel }) => {
		if (browser && warnOnLeave && isDirty && draftKey && loadTiptapDraft(draftKey)) {
			if (!confirm('작성 중인 내용이 저장되지 않았습니다. 이 페이지를 나가시겠습니까?')) {
				cancel();
			}
		}
	});

	let chartForm = $state({
		chartType: 'bar',
		title: '월별 운행 현황',
		labels: '1월, 2월, 3월, 4월',
		datasets: [{ label: '2026년', values: '12, 19, 15, 28', color: '#2563eb' }],
		unit: '건',
		showValues: true,
		horizontal: false,
		stacked: false,
		showLegend: true
	});
	let actionForm = $state({ label: '휴무 신청 바로가기', url: '/v1/custom/dayoff', description: '직원 휴무 신청 페이지로 이동합니다.', style: 'primary' });
	let embedForm = $state({ src: '', title: '임베드 콘텐츠' });
	let qrForm = $state({ value: '/v1/custom/dispatch', title: '사내 배차 확인 QR', subtitle: '휴대폰으로 스캔하여 바로 이동', centerText: 'JEJU', size: '200' });

	onMount(async () => {
		if (!browser) return;
		
		console.log('[Tiptap] 초기화 시작...');
		isMounted = true;
		
		try {
			await tick();
			if (!element) {
				console.error('[Tiptap] 에디터 엘리먼트를 찾을 수 없습니다.');
				return;
			}

			editor = new Editor({
				element: element,
				extensions: [
					StarterKit,
					Underline,
					Highlight.configure({ multicolor: true }),
					TextStyle,
					FontSize,
					Color,
					Placeholder.configure({ placeholder: '여기에 내용을 입력하세요...' }),
					TextAlign.configure({ 
						types: ['heading', 'paragraph'],
						alignments: ['left', 'center', 'right', 'justify'] 
					}),
					Link.configure({
						openOnClick: false,
						HTMLAttributes: { target: '_blank', class: 'link link-primary' }
					}),
					ResponsiveImage.configure({
						inline: true,
						HTMLAttributes: { class: 'tiptap-responsive-img rounded-lg shadow-md transition-all' }
					}),
					Table.configure({ resizable: true }),
					TableRow,
					TableHeader,
					TableCell,
					TaskList,
					TaskItem.configure({ nested: true }),
					ChartNode,
					CalloutNode,
					DetailsNode,
					ActionCardNode,
					EmbedNode,
					ImageSliderNode,
					LiveWidgetNode,
					QrCodeNode
				],
				content: content,
				editorProps: {
					handleDrop: (_view, event, _slice, moved) => {
						if (moved || !event.dataTransfer?.files?.length) return false;
						event.preventDefault();
						uploadAndInsertDirect(event.dataTransfer.files);
						return true;
					},
					handlePaste: (_view, event) => {
						const files = event.clipboardData?.files;
						if (!files?.length) return false;
						event.preventDefault();
						uploadAndInsertDirect(files);
						return true;
					}
				},
				onSelectionUpdate: ({ editor: e }) => {
					const tableActive = e.isActive('table');
					if (tableActive !== isTableActive) isTableActive = tableActive;
					const calloutActive = e.isActive('callout');
					if (calloutActive !== isCalloutActive) isCalloutActive = calloutActive;
					const imgActive = e.isActive('image');
					isImageActive = imgActive;
					if (imgActive) {
						const attrs = e.getAttributes('image');
						activeImageWidth = attrs?.width || null;
						activeImageAlign = attrs?.align || 'inline';
					}
					const sliderActive = e.isActive('tiptapSlider');
					isSliderActive = sliderActive;
					if (sliderActive) {
						const attrs = e.getAttributes('tiptapSlider');
						activeSliderWidth = attrs?.width || null;
						activeSliderAlign = attrs?.align || 'center';
					}
				},
				onUpdate: ({ editor: e }) => {
					const html = e.getHTML();
					lastEmittedHtml = html;
					content = html;
					content_json = e.getJSON();
					isDirty = true;
					scheduleDraftSave(html);
					const tableActive = e.isActive('table');
					if (tableActive !== isTableActive) isTableActive = tableActive;
					const calloutActive = e.isActive('callout');
					if (calloutActive !== isCalloutActive) isCalloutActive = calloutActive;
					const imgActive = e.isActive('image');
					isImageActive = imgActive;
					if (imgActive) {
						const attrs = e.getAttributes('image');
						activeImageWidth = attrs?.width || null;
						activeImageAlign = attrs?.align || 'inline';
					}
					const sliderActive = e.isActive('tiptapSlider');
					isSliderActive = sliderActive;
					if (sliderActive) {
						const attrs = e.getAttributes('tiptapSlider');
						activeSliderWidth = attrs?.width || null;
						activeSliderAlign = attrs?.align || 'center';
					}
				},
				onCreate: ({ editor: e }) => {
					console.log('[Tiptap] 에디터 생성 완료');
					editorInstance = e;
					if (draftKey) {
						const found = loadTiptapDraft(draftKey);
						if (found && found.html.trim() !== (content || '').trim()) {
							recoverableDraft = found;
						}
					}
				}
			});

			window.addEventListener('beforeunload', handleBeforeUnload);
		} catch (error) {
			console.error('[Tiptap] 에디터 로딩 중 치명적 오류 발생:', error);
		}
	});

	// 🔄 외부에서 content prop이 비동기로 로드되거나 초기화된 경우 에디터 본문과 동기화
	$effect(() => {
		if (!editor || content === undefined || content === lastEmittedHtml) return;
		if (content !== editor.getHTML()) {
			lastEmittedHtml = content || '';
			editor.commands.setContent(lastEmittedHtml, { emitUpdate: false });
		}
	});

	onDestroy(() => {
		if (draftSaveTimer) clearTimeout(draftSaveTimer);
		if (browser) {
			window.removeEventListener('beforeunload', handleBeforeUnload);
			console.log('[Tiptap] onDestroy 실행: 에디터 인스턴스 정리');
		}
		if (editor) {
			editor.destroy();
		}
	});

	// 툴바 명령들
	const toggleBold = () => editor?.chain().focus().toggleBold().run();
	const toggleItalic = () => editor?.chain().focus().toggleItalic().run();
	const toggleUnderline = () => editor?.chain().focus().toggleUnderline().run();
	const toggleStrike = () => editor?.chain().focus().toggleStrike().run();
	const toggleCode = () => editor?.chain().focus().toggleCode().run();
	const toggleCodeBlock = () => editor?.chain().focus().toggleCodeBlock().run();
	const toggleHeading = (level: 1 | 2 | 3 | 4 | 5 | 6) => editor?.chain().focus().toggleHeading({ level }).run();
	const toggleBulletList = () => editor?.chain().focus().toggleBulletList().run();
	const toggleOrderedList = () => editor?.chain().focus().toggleOrderedList().run();
	const toggleBlockquote = () => editor?.chain().focus().toggleBlockquote().run();
	const setTextAlign = (align: string) => editor?.chain().focus().setTextAlign(align).run();
	const toggleHighlight = (color: string) => editor?.chain().focus().toggleHighlight({ color }).run();
	const setFontSize = (size: string) => (editor?.chain().focus() as any)?.setFontSize(size).run();
	const setColor = (color: string) => (editor?.chain().focus() as any)?.setColor(color).run();
	const undo = () => editor?.chain().focus().undo().run();
	const redo = () => editor?.chain().focus().redo().run();
	const clearFormat = () => editor?.chain().focus().unsetAllMarks().clearNodes().run();

	const addLink = () => {
		const url = window.prompt('URL을 입력하세요:');
		if (url) {
			editor?.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
		}
	};

	const addImage = () => {
		const url = window.prompt('이미지 URL을 입력하세요:');
		if (url) {
			editor?.chain().focus().setImage({ src: url }).run();
		}
	};

	const setImageWidth = (width: string | null) => {
		editor?.chain().focus().updateAttributes('image', { width }).run();
		activeImageWidth = width;
	};

	const setImageAlign = (align: string) => {
		editor?.chain().focus().updateAttributes('image', { align }).run();
		activeImageAlign = align;
	};

	const setSliderWidth = (width: string | null) => {
		editor?.chain().focus().updateAttributes('tiptapSlider', { width }).run();
		activeSliderWidth = width;
	};

	const setSliderAlign = (align: string) => {
		editor?.chain().focus().updateAttributes('tiptapSlider', { align }).run();
		activeSliderAlign = align;
	};

	const openNewSliderModal = () => {
		editingSliderPos = null;
		sliderInitialAttrs = null;
		showSliderModal = true;
	};

	const handleEditSliderEvent = (e: CustomEvent<any>) => {
		const detail = e?.detail || {};
		editingSliderPos = typeof detail.pos === 'number' ? detail.pos : null;
		sliderInitialAttrs = detail.attrs || null;
		showSliderModal = true;
	};

	const handleSaveSlider = (attrs: Record<string, any>) => {
		if (!editor) return;
		if (typeof editingSliderPos === 'number') {
			editor
				.chain()
				.focus()
				.setNodeSelection(editingSliderPos)
				.updateAttributes('tiptapSlider', attrs)
				.run();
			toast.success('이미지 슬라이더가 수정되었습니다.');
		} else {
			editor
				.chain()
				.focus()
				.insertContent({
					type: 'tiptapSlider',
					attrs
				})
				.run();
			toast.success('이미지 슬라이더가 본문에 삽입되었습니다.');
		}
		editingSliderPos = null;
		sliderInitialAttrs = null;
	};

	const openNewWidgetModal = () => {
		editingWidgetPos = null;
		widgetInitialId = '';
		widgetInitialAttrs = null;
		showWidgetModal = true;
	};

	const handleEditWidgetEvent = (e: CustomEvent<any>) => {
		const detail = e?.detail || {};
		editingWidgetPos = typeof detail.pos === 'number' ? detail.pos : null;
		widgetInitialId = detail.widget || '';
		widgetInitialAttrs = detail.attrs || null;
		showWidgetModal = true;
	};

	const handleSaveWidget = (payload: { widget?: string; attrs?: Record<string, any> }) => {
		if (!editor || !payload?.widget) return;
		const nodeAttrs = {
			widget: payload.widget,
			attrsJson: JSON.stringify(payload.attrs || {})
		};
		if (typeof editingWidgetPos === 'number') {
			editor
				.chain()
				.focus()
				.setNodeSelection(editingWidgetPos)
				.updateAttributes('liveWidget', nodeAttrs)
				.run();
			toast.success(`위젯 [${payload.widget}] 설정이 수정되었습니다.`);
		} else {
			editor
				.chain()
				.focus()
				.insertContent({
					type: 'liveWidget',
					attrs: nodeAttrs
				})
				.run();
			toast.success(`위젯 [${payload.widget}]이(가) 본문에 삽입되었습니다.`);
		}
		editingWidgetPos = null;
		widgetInitialId = '';
		widgetInitialAttrs = null;
	};

	const insertTable = () => {
		editor?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
	};

	const toggleTaskList = () => editor?.chain().focus().toggleTaskList().run();

	const insertCallout = (variant = 'info') => {
		if (!editor) return;
		if (editor.isActive('callout')) {
			editor.chain().focus().updateAttributes('callout', { variant }).run();
		} else {
			editor.chain().focus().insertContent(`<div data-tiptap-callout="true" data-variant="${variant}"><p>안내 내용을 입력하세요.</p></div>`).run();
		}
	};

	const insertDetails = () => {
		const title = window.prompt('접기/펼치기 제목을 입력하세요:', '상세 안내 보기');
		if (!title) return;
		editor?.chain().focus().insertContent(`<details data-tiptap-details="true" open="open"><summary>${escapeHtml(title)}</summary><div class="details-content"><p>세부 내용을 입력하세요.</p></div></details>`).run();
	};

	function openNewChartModal() {
		editingChartPos = null;
		chartForm = {
			chartType: 'bar',
			title: '월별 운행 현황',
			labels: '1월, 2월, 3월, 4월',
			datasets: [{ label: '2026년', values: '12, 19, 15, 28', color: '#2563eb' }],
			unit: '건',
			showValues: true,
			horizontal: false,
			stacked: false,
			showLegend: true
		};
		activeBlockModal = 'chart';
	}

	function handleEditChartEvent(e: CustomEvent<any>) {
		const detail = e?.detail;
		if (!detail) return;
		editingChartPos = typeof detail.pos === 'number' ? detail.pos : null;
		const attrs = detail.attrs || {};
		chartForm = {
			chartType: attrs.chartType || 'bar',
			title: attrs.title || '',
			labels: attrs.labels || '',
			datasets: parseChartDatasets(attrs).map((ds, i) => ({
				label: ds.label || `시리즈 ${i + 1}`,
				values: ds.values || '',
				color: ds.color || '#2563eb'
			})),
			unit: attrs.unit || '',
			showValues: attrs.showValues !== false,
			horizontal: Boolean(attrs.horizontal),
			stacked: Boolean(attrs.stacked),
			showLegend: attrs.showLegend !== false
		};
		activeBlockModal = 'chart';
	}

	function submitChartModal() {
		const datasetsJson = JSON.stringify(chartForm.datasets);
		const attrs = {
			chartType: chartForm.chartType,
			title: chartForm.title,
			labels: chartForm.labels,
			values: chartForm.datasets[0]?.values || '',
			datasets: datasetsJson,
			unit: chartForm.unit.trim(),
			showValues: chartForm.showValues,
			horizontal: chartForm.horizontal,
			stacked: chartForm.stacked,
			showLegend: chartForm.showLegend
		};

		if (editingChartPos !== null && editor) {
			const pos = editingChartPos;
			editor
				.chain()
				.focus()
				.command(({ tr }) => {
					tr.setNodeMarkup(pos, undefined, attrs);
					return true;
				})
				.run();
		} else {
			editor
				?.chain()
				.focus()
				.insertContent({
					type: 'tiptapChart',
					attrs
				})
				.run();
		}
		editingChartPos = null;
		activeBlockModal = null;
	}

	function submitActionModal() {
		if (!actionForm.label.trim() || !actionForm.url.trim()) {
			toast.warning('버튼 문구와 이동 경로를 입력해 주세요.');
			return;
		}
		editor?.chain().focus().insertContent({
			type: 'actionCard',
			attrs: { ...actionForm }
		}).run();
		activeBlockModal = null;
	}

	function submitEmbedModal() {
		if (!embedForm.src.trim()) {
			toast.warning('유튜브 또는 임베드 URL을 입력해 주세요.');
			return;
		}
		editor?.chain().focus().insertContent({
			type: 'embedFrame',
			attrs: { ...embedForm }
		}).run();
		activeBlockModal = null;
	}

	function submitQrModal() {
		if (!qrForm.value.trim()) {
			toast.warning('QR 코드에 담을 URL 또는 사내 경로를 입력해 주세요.');
			return;
		}
		editor?.chain().focus().insertContent({
			type: 'tiptapQr',
			attrs: { ...qrForm }
		}).run();
		activeBlockModal = null;
	}

	const escapeHtml = (str: unknown): string =>
		String(str || '').replace(
			/[&<>"']/g,
			(ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] ?? ch)
		);

	async function handleEditorUpload(newAssets: any) {
		const assets = Array.isArray(newAssets)
			? newAssets
			: Array.isArray(newAssets?.assets)
				? newAssets.assets
				: Array.isArray(newAssets?.data)
					? newAssets.data
					: newAssets
						? [newAssets]
						: [];
		if (assets.length === 0) return;

		const htmlParts = [];
		for (const asset of assets) {
			if (asset?.id) {
				registerPendingPrivateAsset(asset.id);
			}
			const url =
				getSecureMediaUrl(PUBLIC_SERVER_URL, asset) ||
				(asset?.id ? `${PUBLIC_SERVER_URL.replace(/\/+$/, '')}/media/serve/${asset.id}` : '');
			if (!url) continue;

			const name = asset.original_name || asset.meta_info?.original_name || '첨부파일';
			const safeUrl = escapeHtml(url);
			const safeName = escapeHtml(name);
			const isImage = asset.category === 'image' || /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(name);
			const isPdf = asset.mime_type === 'application/pdf' || /\.pdf$/i.test(name);
			const isVideo =
				asset.category === 'video' ||
				(asset.mime_type || '').startsWith('video/') ||
				/\.(mp4|webm|mov|m4v|ogg)$/i.test(name);
			const isText =
				(asset.mime_type || '').startsWith('text/plain') ||
				(asset.mime_type || '').startsWith('text/csv') ||
				/\.(txt|csv|md|log|json)$/i.test(name);
			const downloadUrl = url.includes('?') ? `${url}&download=1` : `${url}?download=1`;
			const safeDownloadUrl = escapeHtml(downloadUrl);

			if (isImage) {
				htmlParts.push(`<p><img src="${safeUrl}" alt="${safeName}" /></p>`);
			} else if (isPdf) {
				htmlParts.push(
					`<p>📄 <strong>${safeName}</strong> — <a href="${safeUrl}" data-pdf-preview="${safeUrl}" data-pdf-title="${safeName}">미리보기</a> · <a href="${safeDownloadUrl}" download="${safeName}">다운로드</a></p>`
				);
			} else if (isVideo) {
				htmlParts.push(
					`<p>🎬 <strong>${safeName}</strong> — <a href="${safeUrl}" data-video-preview="${safeUrl}" data-video-title="${safeName}">미리보기</a> · <a href="${safeDownloadUrl}" download="${safeName}">다운로드</a></p>`
				);
			} else if (isText) {
				htmlParts.push(
					`<p>📝 <strong>${safeName}</strong> — <a href="${safeUrl}" data-text-preview="${safeUrl}" data-text-title="${safeName}">미리보기</a> · <a href="${safeDownloadUrl}" download="${safeName}">다운로드</a></p>`
				);
			} else {
				htmlParts.push(
					`<p>📎 <strong>${safeName}</strong> — <a href="${safeUrl}" target="_blank" rel="noopener noreferrer">미리보기</a> · <a href="${safeDownloadUrl}" download="${safeName}">다운로드</a></p>`
				);
			}
		}

		showUploadModal = false;
		await tick();

		if (htmlParts.length === 0) {
			toast.warning('업로드된 파일 URL을 생성하지 못했습니다.');
			return;
		}

		if (!editor) {
			toast.error('에디터 인스턴스가 준비되지 않았습니다.');
			return;
		}

		try {
			const html = htmlParts.join('');
			const inserted = editor.chain().focus().insertContent(html).run();
			if (!inserted) {
				editor.commands.insertContent(html);
			}
			showUploadModal = false;
			toast.success(`${htmlParts.length}개 파일이 본문에 삽입되었습니다. (저장 시 공용 영역으로 배포됩니다)`);
		} catch (err) {
			console.error('[Tiptap] 업로드 파일 본문 삽입 실패:', err);
			toast.error('본문 삽입 중 오류가 발생했습니다.');
		}
	}

	function formatHtmlForSource(raw: string) {
		if (!raw) return '';
		return String(raw)
			.replace(/(<\/(?:p|h[1-6]|div|ul|ol|li|blockquote|pre|table|thead|tbody|tr|details|hr)>)/gi, '$1\n')
			.replace(/\n{3,}/g, '\n\n')
			.trim();
	}

	function toggleHtmlSource() {
		if (!editor) return;
		if (!showHtmlSource) {
			htmlSourceDraft = formatHtmlForSource(editor.getHTML());
			showHtmlSource = true;
		} else {
			applyHtmlSource();
		}
	}

	function applyHtmlSource() {
		if (!editor) {
			showHtmlSource = false;
			return;
		}
		const nextHtml = htmlSourceDraft || '';
		editor.commands.setContent(nextHtml, { emitUpdate: true });
		const normalized = editor.getHTML();
		lastEmittedHtml = normalized;
		content = normalized;
		content_json = editor.getJSON();
		showHtmlSource = false;
		toast.success('HTML 소스가 에디터에 반영되었습니다.');
	}

	function cancelHtmlSource() {
		showHtmlSource = false;
	}

	async function copyHtmlSource() {
		const rawHtml = showHtmlSource
			? htmlSourceDraft
			: (editor ? editor.getHTML() : (content || ''));
		if (!rawHtml || !rawHtml.trim()) {
			toast.info('복사할 HTML 내용이 없습니다.');
			return;
		}
		try {
			if (navigator?.clipboard?.writeText) {
				await navigator.clipboard.writeText(rawHtml);
			} else {
				const ta = document.createElement('textarea');
				ta.value = rawHtml;
				ta.style.position = 'fixed';
				ta.style.opacity = '0';
				document.body.appendChild(ta);
				ta.select();
				document.execCommand('copy');
				document.body.removeChild(ta);
			}
			toast.success('본문 HTML이 클립보드에 복사되었습니다.');
		} catch (err) {
			console.error('[Tiptap] HTML 복사 실패:', err);
			toast.error('클립보드 복사에 실패했습니다.');
		}
	}

	async function uploadAndInsertDirect(fileList: FileList | File[] | null) {
		const files = Array.from(fileList || []);
		if (files.length === 0 || isDirectUploading) return;

		isDirectUploading = true;
		try {
			const res = await uploadFiles(files, {
				app_id: 'personal_vault',
				access_level: 'PRIVATE',
				sub_path: userSubPath
			});
			await handleEditorUpload(res);
		} catch (err) {
			console.error('[Tiptap] 자체 파일 업로드 실패:', err);
			toast.error('파일 업로드 실패: ' + formatApiError(err));
		} finally {
			isDirectUploading = false;
		}
	}

	// 📊 실시간 글자 수 · 단어 수 · 예상 읽기 시간 상태
	const textStats = $derived.by(() => {
		const plain = String(content || '')
			.replace(/<[^>]+>/g, ' ')
			.replace(/&nbsp;/g, ' ')
			.replace(/\s+/g, ' ')
			.trim();
		const charsWithSpace = plain.length;
		const charsNoSpace = plain.replace(/\s+/g, '').length;
		const words = plain ? plain.split(/\s+/).length : 0;
		const readMinutes = Math.max(1, Math.ceil(charsNoSpace / 450));
		return { charsWithSpace, charsNoSpace, words, readMinutes };
	});

	function handleReplaceAllInEditor(findText: string, replaceText: string): number {
		if (!editor || !findText) return 0;
		const html = editor.getHTML();
		let count = 0;
		const escaped = findText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
		const re = new RegExp(escaped, 'g');
		const nextHtml = html
			.split(/(<[^>]+>)/g)
			.map((part) => {
				if (part.startsWith('<')) return part;
				const matches = part.match(re);
				if (matches) count += matches.length;
				return part.replace(re, replaceText);
			})
			.join('');
		if (count > 0) {
			editor.commands.setContent(nextHtml, { emitUpdate: true });
		}
		return count;
	}

	async function handleUploadSignatureFile(file: File) {
		await uploadAndInsertDirect([file]);
	}

	function tiptapCustomEvents(node: HTMLElement) {
		const onEditChart = (e: Event) => handleEditChartEvent(e as CustomEvent<any>);
		const onEditSlider = (e: Event) => handleEditSliderEvent(e as CustomEvent<any>);
		const onEditWidget = (e: Event) => handleEditWidgetEvent(e as CustomEvent<any>);
		node.addEventListener('tiptap:edit-chart', onEditChart);
		node.addEventListener('tiptap:edit-slider', onEditSlider);
		node.addEventListener('tiptap:edit-widget', onEditWidget);
		return {
			destroy() {
				node.removeEventListener('tiptap:edit-chart', onEditChart);
				node.removeEventListener('tiptap:edit-slider', onEditSlider);
				node.removeEventListener('tiptap:edit-widget', onEditWidget);
			}
		};
	}
</script>

<div
	bind:this={wrapperEl}
	use:tiptapCustomEvents
	class="tiptap-editor flex flex-col border-2 border-slate-200 bg-white shadow-sm transition focus-within:border-blue-600 selection:bg-blue-100 {isZenMode
		? 'fixed inset-0 z-[9990] h-screen w-screen rounded-none overflow-y-auto'
		: 'relative min-h-[520px] rounded-2xl'}"
>
	{#if editor}
		<TiptapToolbar
			{editor}
			{enableUpload}
			hasPersonalVault={Boolean(auth.user?.id)}
			{isDirectUploading}
			{showUploadModal}
			{showPersonalPicker}
			{showHtmlSource}
			{isZenMode}
			{isTableActive}
			{isCalloutActive}
			{isImageActive}
			{activeImageWidth}
			{activeImageAlign}
			{isSliderActive}
			{activeSliderWidth}
			{activeSliderAlign}
			onUploadFiles={uploadAndInsertDirect}
			onOpenUploadModal={() => (showUploadModal = true)}
			onOpenPersonalPicker={() => (showPersonalPicker = true)}
			onInsertTable={insertTable}
			onInsertCallout={insertCallout}
			onInsertDetails={insertDetails}
			onOpenBlockModal={(type) => (activeBlockModal = type)}
			onOpenExtrasModal={(type) => (activeExtrasModal = type)}
			onToggleZenMode={() => (isZenMode = !isZenMode)}
			onOpenChartModal={openNewChartModal}
			onOpenSliderModal={openNewSliderModal}
			onOpenWidgetModal={openNewWidgetModal}
			onCopyHtmlSource={copyHtmlSource}
			onToggleHtmlSource={toggleHtmlSource}
			onSetImageWidth={setImageWidth}
			onSetImageAlign={setImageAlign}
			onSetSliderWidth={setSliderWidth}
			onSetSliderAlign={setSliderAlign}
		/>
	{/if}

	<!-- 💾 자동 임시저장 복원 / 상태 배너 -->
	{#if recoverableDraft}
		<div class="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs">
			<span class="font-bold text-amber-900">
				💾 이전에 작성하던 임시저장 본문이 있습니다
				{#if recoverableDraft.savedAt}
					({new Date(recoverableDraft.savedAt).toLocaleString('ko-KR')})
				{/if}
			</span>
			<div class="flex items-center gap-1.5">
				<button type="button" onclick={restoreDraft} class="rounded-lg bg-amber-600 px-3 py-1 text-[11px] font-black text-white hover:bg-amber-700">복원하기</button>
				<button type="button" onclick={discardDraft} class="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-bold text-amber-800 hover:bg-amber-100">버리기</button>
			</div>
		</div>
	{:else if draftSavedTime}
		<div class="flex items-center justify-end border-b border-slate-100 bg-slate-50/70 px-4 py-1 text-[11px] font-medium text-slate-400">
			<span>💾 자동 임시저장됨 ({draftSavedTime})</span>
		</div>
	{/if}

	<!-- 🖋️ Editor Body -->
	<div
		class="editor-body prose prose-slate max-w-none flex-1 min-h-[420px] px-6 py-5 outline-none transition-colors {isMounted ? '' : 'invisible'} {showHtmlSource ? 'hidden' : ''}"
		bind:this={element}>
	</div>

	{#if showHtmlSource}
		<div class="flex flex-1 flex-col bg-slate-950 rounded-b-2xl overflow-hidden">
			<div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-4 py-2 text-xs text-slate-300">
				<div class="flex items-center gap-2">
					<span class="inline-flex items-center gap-1 rounded-md bg-blue-600/20 px-2 py-0.5 font-mono text-[11px] font-bold text-blue-300">
						&lt;/&gt; HTML 소스
					</span>
					<span class="text-[11px] text-slate-400">{htmlSourceDraft.length.toLocaleString()}자</span>
				</div>
				<div class="flex items-center gap-1.5">
					<button
						type="button"
						onclick={copyHtmlSource}
						class="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-slate-200 transition hover:bg-slate-700"
					>
						<Icon icon="ph:copy-bold" class="h-3.5 w-3.5" />
						<span>HTML 복사</span>
					</button>
					<button
						type="button"
						onclick={cancelHtmlSource}
						class="rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-slate-300 transition hover:bg-slate-700"
					>
						취소
					</button>
					<button
						type="button"
						onclick={applyHtmlSource}
						class="rounded-lg bg-blue-600 px-3 py-1 text-[11px] font-black text-white transition hover:bg-blue-500"
					>
						에디터에 적용
					</button>
				</div>
			</div>
			<textarea
				bind:value={htmlSourceDraft}
				spellcheck="false"
				class="min-h-[420px] w-full flex-1 resize-y bg-slate-950 p-4 font-mono text-xs leading-relaxed text-emerald-300 outline-none selection:bg-blue-600/40"
				placeholder="<p>HTML 소스를 확인하거나 직접 수정할 수 있습니다.</p>"
			></textarea>
		</div>
	{/if}

	{#if !isMounted}
		<div class="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-white/95">
			<span class="loading loading-md loading-spinner text-blue-600"></span>
			<p class="text-xs font-medium text-slate-400">에디터를 불러오는 중...</p>
		</div>
	{/if}
	<!-- 📊 하단 에디터 상태바 (글자 수 · 단어 수 · 예상 읽기 시간) -->
	<div class="flex flex-wrap items-center justify-between gap-2 rounded-b-2xl border-t border-slate-100 bg-slate-50/80 px-4 py-1.5 text-[11px] font-bold text-slate-400">
		<div class="flex items-center gap-3">
			<span>글자 수 {textStats.charsWithSpace.toLocaleString()}자 (공백제외 {textStats.charsNoSpace.toLocaleString()}자)</span>
			<span>· 단어 {textStats.words.toLocaleString()}개</span>
			<span>· 예상 읽기 약 {textStats.readMinutes}분</span>
		</div>
		{#if isZenMode}
			<button type="button" onclick={() => (isZenMode = false)} class="rounded-lg bg-slate-900 px-2.5 py-0.5 text-[11px] font-black text-white">
				집중 모드 닫기
			</button>
		{/if}
	</div>
</div>

<TiptapExtrasModal
	bind:activeModal={activeExtrasModal}
	onInsertHtml={(html) => editor?.chain().focus().insertContent(html).run()}
	onReplaceAll={handleReplaceAllInEditor}
	onUploadSignatureFile={handleUploadSignatureFile}
	onClose={() => (activeExtrasModal = null)}
/>

<PersonalMediaPickerModal
	bind:open={showPersonalPicker}
	multiple={true}
	onSelect={handleEditorUpload}
/>

<WidgetInsertModal
	bind:open={showWidgetModal}
	initialWidget={widgetInitialId}
	initialAttrs={widgetInitialAttrs}
	isEditing={typeof editingWidgetPos === 'number'}
	onSubmit={handleSaveWidget}
/>

{#if showUploadModal}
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
						PC 업로드 또는 내 파일함(/USERS)에서 선택할 수 있으며, 글 저장 시 {slug ? `PAGES/${slug}` : '공용 영역'}으로 자동 배포됩니다.
					</p>
				</div>
				<button
					type="button"
					onclick={() => (showUploadModal = false)}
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
				onUpload={handleEditorUpload}
			/>
		</div>
	</div>
{/if}

<TiptapBlockModals
	bind:activeBlockModal
	bind:editingChartPos
	bind:chartForm
	bind:actionForm
	bind:embedForm
	bind:qrForm
	onSubmitChart={submitChartModal}
	onSubmitAction={submitActionModal}
	onSubmitEmbed={submitEmbedModal}
	onSubmitQr={submitQrModal}
	onClose={() => {
		editingChartPos = null;
		activeBlockModal = null;
	}}
/>

<SliderBuilderModal
	bind:open={showSliderModal}
	initialAttrs={sliderInitialAttrs}
	isEditing={typeof editingSliderPos === 'number'}
	onSave={handleSaveSlider}
/>

<style>
	:global(.ProseMirror) {
		min-height: 380px;
		outline: none;
		color: #1e293b;
		line-height: 1.7;
		letter-spacing: -0.01em;
	}
	:global(.ProseMirror h1, .ProseMirror h2, .ProseMirror h3, .ProseMirror h4) {
		color: #0f172a !important;
		font-weight: 700;
		margin-top: 1.25em;
		margin-bottom: 0.5em;
	}
	:global(.ProseMirror p) {
		margin-top: 0.5em;
		margin-bottom: 0.5em;
		color: #1e293b;
	}
	:global(.ProseMirror span[style*='color']) {
		color: inherit;
	}
	:global(.ProseMirror p.is-editor-empty:first-child::before) {
		color: #94a3b8;
		content: attr(data-placeholder);
		float: left;
		height: 0;
		pointer-events: none;
	}
	:global(.ProseMirror blockquote) {
		border-left: 3px solid #3b82f6;
		background-color: #f8fafc;
		padding: 0.75rem 1rem;
		border-radius: 0 0.5rem 0.5rem 0;
		color: #475569;
	}
	:global(.ProseMirror pre) {
		background-color: #0f172a;
		color: #f8fafc;
		border-radius: 0.75rem;
		padding: 1rem 1.25rem;
	}
	:global(.ProseMirror img) {
		border-radius: 0.75rem;
		border: 1px solid #e2e8f0;
		box-shadow: 0 4px 12px rgba(15, 23, 42, 0.06);
		transition: box-shadow 0.2s ease, transform 0.2s ease;
	}
	:global(.ProseMirror img:hover) {
		box-shadow: 0 8px 20px rgba(15, 23, 42, 0.1);
	}
	:global(.ProseMirror table) {
		border-collapse: collapse;
		table-layout: fixed;
		width: 100%;
		margin: 1rem 0;
		overflow: hidden;
	}
	:global(.ProseMirror td, .ProseMirror th) {
		border: 1px solid #cbd5e1;
		padding: 0.5rem 0.75rem;
		min-width: 60px;
		vertical-align: top;
		position: relative;
		box-sizing: border-box;
	}
	:global(.ProseMirror th) {
		background-color: #f8fafc;
		font-weight: 700;
		color: #0f172a;
		text-align: left;
	}
	:global(.ProseMirror .selectedCell::after) {
		content: '';
		position: absolute;
		inset: 0;
		background: rgba(59, 130, 246, 0.12);
		pointer-events: none;
		z-index: 2;
	}
	:global(.ProseMirror .column-resize-handle) {
		position: absolute;
		right: -2px;
		top: 0;
		bottom: -2px;
		width: 4px;
		background-color: #3b82f6;
		pointer-events: none;
	}
	:global(.ProseMirror .tableWrapper) {
		overflow-x: auto;
		margin: 1rem 0;
	}

	/* 📱 커스텀 스크롤바 */
	.tiptap-editor ::-webkit-scrollbar {
		width: 6px;
	}
	.tiptap-editor ::-webkit-scrollbar-track {
		background: transparent;
	}
	.tiptap-editor ::-webkit-scrollbar-thumb {
		background: #cbd5e1;
		border-radius: 9999px;
	}
	.tiptap-editor ::-webkit-scrollbar-thumb:hover {
		background: #94a3b8;
	}
</style>
