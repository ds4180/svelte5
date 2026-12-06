<script lang="ts">
	/**
	 * TiptapEditor.svelte (하이드레이션 방어 버전)
	 * @description 브라우저(client) 환경에서만 초기화되도록 가드 적용
	 */
	import { onMount, onDestroy, tick } from 'svelte';
	import { browser } from '$app/environment';
	import { beforeNavigate } from '$app/navigation';
	import { Editor, Extension } from '@tiptap/core';
	import StarterKit from '@tiptap/starter-kit';
	import Placeholder from '@tiptap/extension-placeholder';
	import TextAlign from '@tiptap/extension-text-align';
	import Image from '@tiptap/extension-image';
	import Highlight from '@tiptap/extension-highlight';
	import { TextStyle } from '@tiptap/extension-text-style';
	import Underline from '@tiptap/extension-underline';
	import Link from '@tiptap/extension-link';
	import { Table, TableRow, TableHeader, TableCell } from '@tiptap/extension-table';
	import TaskList from '@tiptap/extension-task-list';
	import TaskItem from '@tiptap/extension-task-item';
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

	// 🎨 Custom Font Size Extension
	const FontSize = Extension.create({
		name: 'fontSize',
		addOptions() { return { types: ['textStyle'] }; },
		addGlobalAttributes() {
			return [{
				types: this.options.types,
				attributes: {
					fontSize: {
						default: null,
						parseHTML: (el: HTMLElement) => el.style.fontSize.replace(/['"]+/g, ''),
						renderHTML: (attr: Record<string, any>) => attr.fontSize ? { style: `font-size: ${attr.fontSize}` } : {}
					}
				}
			}];
		},
		addCommands() {
			return {
				setFontSize: (size: string) => ({ chain }: { chain: any }) => chain().setMark('textStyle', { fontSize: size }).run(),
				unsetFontSize: () => ({ chain }: { chain: any }) => chain().setMark('textStyle', { fontSize: null }).removeEmptyTextStyle().run(),
			} as any;
		}
	});

	// 🖍️ Custom Color Extension
	const Color = Extension.create({
		name: 'color',
		addOptions() { return { types: ['textStyle'] }; },
		addGlobalAttributes() {
			return [{
				types: this.options.types,
				attributes: {
					color: {
						default: null,
						parseHTML: (el: HTMLElement) => el.style.color.replace(/['"]+/g, ''),
						renderHTML: (attr: Record<string, any>) => attr.color ? { style: `color: ${attr.color}` } : {}
					}
				}
			}];
		},
		addCommands() {
			return {
				setColor: (color: string) => ({ chain }: { chain: any }) => chain().setMark('textStyle', { color }).run(),
				unsetColor: () => ({ chain }: { chain: any }) => chain().setMark('textStyle', { color: null }).removeEmptyTextStyle().run(),
			} as any;
		}
	});

	// 🖼️ 반응형 인라인·크기·정렬 지원 이미지 확장 (데스크탑/모바일 자동 대응)
	const ResponsiveImage = Image.extend({
		addAttributes() {
			return {
				...this.parent?.(),
				width: {
					default: null,
					parseHTML: (el) => el.getAttribute('data-width') || null,
					renderHTML: (attrs) => (attrs.width ? { 'data-width': attrs.width } : {})
				},
				align: {
					default: 'inline',
					parseHTML: (el) => el.getAttribute('data-align') || 'inline',
					renderHTML: (attrs) => (attrs.align ? { 'data-align': attrs.align } : {})
				}
			};
		}
	});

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
	let quickImageInput = $state<HTMLInputElement | null>(null);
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
	let activeBlockModal = $state<'chart' | 'action' | 'embed' | 'qr' | null>(null);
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
			if (quickImageInput) quickImageInput.value = '';
		}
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
	class="tiptap-editor relative flex min-h-[520px] flex-col rounded-2xl border-2 border-slate-200 bg-white shadow-sm transition focus-within:border-blue-600 selection:bg-blue-100"
>
	{#if editor}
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
					{#each ['12px', '14px', '16px', '18px', '20px', '24px', '32px', '48px'] as size}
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
				<button type="button" title="굵게" onclick={toggleBold} class="tool-btn {editor.isActive('bold') ? 'active' : ''}"><Icon icon="ph:text-b-bold" /></button>
				<button type="button" title="기울임" onclick={toggleItalic} class="tool-btn {editor.isActive('italic') ? 'active' : ''}"><Icon icon="ph:text-italic-bold" /></button>
				<button type="button" title="밑줄" onclick={toggleUnderline} class="tool-btn {editor.isActive('underline') ? 'active' : ''}"><Icon icon="ph:text-underline-bold" /></button>
				<button type="button" title="취소선" onclick={toggleStrike} class="tool-btn {editor.isActive('strike') ? 'active' : ''}"><Icon icon="ph:text-strikethrough-bold" /></button>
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
				] as item}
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
				] as item}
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
				<button type="button" title="글머리 기호 목록" onclick={toggleBulletList} class="tool-btn {editor.isActive('bulletList') ? 'active' : ''}"><Icon icon="ph:list-bullets-bold" /></button>
				<button type="button" title="번호 매기기 목록" onclick={toggleOrderedList} class="tool-btn {editor.isActive('orderedList') ? 'active' : ''}"><Icon icon="ph:list-numbers-bold" /></button>
				<button type="button" title="체크리스트 (할 일)" onclick={toggleTaskList} class="tool-btn {editor.isActive('taskList') ? 'active' : ''}"><Icon icon="ph:check-square-bold" /></button>
				<button type="button" title="인용구" onclick={toggleBlockquote} class="tool-btn {editor.isActive('blockquote') ? 'active' : ''}"><Icon icon="ph:quotes-bold" /></button>
				<button type="button" title="코드 블록" onclick={toggleCodeBlock} class="tool-btn {editor.isActive('codeBlock') ? 'active' : ''}"><Icon icon="ph:terminal-window-bold" /></button>
			</div>

			<div class="mx-1 h-5 w-px bg-slate-200"></div>

			<!-- 7. Media & Table -->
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
						onclick={() => (showUploadModal = true)}
						class="tool-btn {showUploadModal ? 'active' : ''}"
					>
						<Icon icon="ph:upload-simple-bold" />
					</button>
					{#if auth.user?.id}
						<button
							type="button"
							title="내 파일함(/USERS)에서 선택"
							onclick={() => (showPersonalPicker = true)}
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
						onchange={(e) => uploadAndInsertDirect(e.currentTarget.files)}
						class="hidden"
					/>
				{/if}
				<button type="button" title="표 삽입 (3×3)" onclick={insertTable} class="tool-btn {isTableActive ? 'active' : ''}"><Icon icon="ph:table-bold" /></button>
				<button type="button" title="콜아웃 박스" onclick={() => insertCallout('info')} class="tool-btn {isCalloutActive ? 'active' : ''}"><Icon icon="ph:megaphone-bold" /></button>
				<button type="button" title="접기 / 펼치기" onclick={insertDetails} class="tool-btn"><Icon icon="ph:caret-circle-down-bold" /></button>
				<button type="button" title="바로가기 버튼 카드" onclick={() => (activeBlockModal = 'action')} class="tool-btn"><Icon icon="ph:cursor-click-bold" /></button>
				<button type="button" title="영상 / 지도 임베드" onclick={() => (activeBlockModal = 'embed')} class="tool-btn"><Icon icon="ph:video-bold" /></button>
				<button type="button" title="차트 삽입" onclick={openNewChartModal} class="tool-btn"><Icon icon="ph:chart-bar-bold" /></button>
				<button type="button" title="이미지 슬라이더 삽입" onclick={openNewSliderModal} class="tool-btn {isSliderActive ? 'active' : ''}"><Icon icon="ph:slideshow-bold" /></button>
				<button type="button" title="QR 코드 카드 삽입" onclick={() => (activeBlockModal = 'qr')} class="tool-btn text-emerald-700 hover:bg-emerald-50"><Icon icon="ph:qr-code-bold" /></button>
				<button type="button" title="동적 위젯 삽입" onclick={openNewWidgetModal} class="tool-btn text-blue-700 hover:bg-blue-50"><Icon icon="ph:puzzle-piece-bold" /></button>
				<button type="button" title="구분선" onclick={() => editor?.chain().focus().setHorizontalRule().run()} class="tool-btn"><Icon icon="ph:minus-bold" /></button>
			</div>

			<!-- 8. HTML 소스 / 복사 & History -->
			<div class="flex items-center gap-0.5 sm:ml-auto">
				<div class="mx-1 h-5 w-px bg-slate-200 sm:hidden"></div>
				<button
					type="button"
					title="본문 HTML 복사"
					aria-label="본문 HTML 복사"
					onclick={copyHtmlSource}
					class="tool-btn text-slate-600 hover:text-blue-700"
				>
					<Icon icon="ph:copy-bold" />
				</button>
				<button
					type="button"
					title="HTML 소스 보기 / 직접 편집"
					aria-label="HTML 소스 보기 / 직접 편집"
					onclick={toggleHtmlSource}
					class="tool-btn {showHtmlSource ? 'active' : 'text-slate-600 hover:text-blue-700'}"
				>
					<Icon icon="ph:code-bold" />
				</button>
				<div class="mx-1 h-5 w-px bg-slate-200"></div>
				<button type="button" title="실행 취소" aria-label="실행 취소" onclick={undo} class="tool-btn text-slate-400 hover:text-slate-700"><Icon icon="ph:arrow-counter-clockwise-bold" /></button>
				<button type="button" title="다시 실행" aria-label="다시 실행" onclick={redo} class="tool-btn text-slate-400 hover:text-slate-700"><Icon icon="ph:arrow-clockwise-bold" /></button>
			</div>
			</div>

			{#if isTableActive}
				<div class="flex flex-wrap items-center gap-1 border-t border-blue-100 bg-blue-50/80 px-3 py-1.5 text-xs">
					<span class="mr-1 inline-flex items-center gap-1 font-bold text-blue-700">
						<Icon icon="ph:table-bold" class="h-3.5 w-3.5" />
						표 편집
					</span>
					<button type="button" onclick={() => editor?.chain().focus().addRowBefore().run()} class="table-btn">위 행 추가</button>
					<button type="button" onclick={() => editor?.chain().focus().addRowAfter().run()} class="table-btn">아래 행 추가</button>
					<button type="button" onclick={() => editor?.chain().focus().deleteRow().run()} class="table-btn">행 삭제</button>
					<div class="mx-1 h-4 w-px bg-blue-200"></div>
					<button type="button" onclick={() => editor?.chain().focus().addColumnBefore().run()} class="table-btn">왼쪽 열 추가</button>
					<button type="button" onclick={() => editor?.chain().focus().addColumnAfter().run()} class="table-btn">오른쪽 열 추가</button>
					<button type="button" onclick={() => editor?.chain().focus().deleteColumn().run()} class="table-btn">열 삭제</button>
					<div class="mx-1 h-4 w-px bg-blue-200"></div>
					<button type="button" onclick={() => editor?.chain().focus().mergeCells().run()} class="table-btn">셀 병합</button>
					<button type="button" onclick={() => editor?.chain().focus().splitCell().run()} class="table-btn">셀 분할</button>
					<button type="button" onclick={() => editor?.chain().focus().toggleHeaderRow().run()} class="table-btn">헤더 행</button>
					<button type="button" onclick={() => editor?.chain().focus().deleteTable().run()} class="table-btn text-rose-600 hover:bg-rose-100 hover:text-rose-700">표 삭제</button>
				</div>
			{/if}

			{#if isCalloutActive}
				<div class="flex flex-wrap items-center gap-1 border-t border-slate-200 bg-slate-100/90 px-3 py-1.5 text-xs">
					<span class="mr-1 font-bold text-slate-700">콜아웃 스타일:</span>
					<button type="button" onclick={() => insertCallout('info')} class="table-btn">안내(파랑)</button>
					<button type="button" onclick={() => insertCallout('warning')} class="table-btn">주의(노랑)</button>
					<button type="button" onclick={() => insertCallout('danger')} class="table-btn">위험(빨강)</button>
					<button type="button" onclick={() => insertCallout('success')} class="table-btn">완료(초록)</button>
					<button type="button" onclick={() => editor?.chain().focus().lift('callout').run()} class="table-btn text-rose-600">박스 해제</button>
				</div>
			{/if}

			{#if isImageActive}
				<div class="flex flex-wrap items-center gap-1 border-t border-emerald-200 bg-emerald-50/90 px-3 py-1.5 text-xs">
					<span class="mr-1 font-bold text-emerald-800">이미지 크기:</span>
					{#each [{ label: '25%', val: '25%' }, { label: '50%', val: '50%' }, { label: '75%', val: '75%' }, { label: '100%', val: '100%' }, { label: '자동', val: null }] as opt}
						<button
							type="button"
							onclick={() => setImageWidth(opt.val)}
							class="table-btn {activeImageWidth === opt.val ? 'bg-emerald-600! text-white! border-emerald-600!' : ''}"
						>
							{opt.label}
						</button>
					{/each}
					<div class="mx-1 h-4 w-px bg-emerald-200"></div>
					<span class="mr-1 font-bold text-emerald-800">배치:</span>
					{#each [{ label: '인라인(나란히)', val: 'inline' }, { label: '왼쪽', val: 'left' }, { label: '가운데', val: 'center' }, { label: '오른쪽', val: 'right' }] as opt}
						<button
							type="button"
							onclick={() => setImageAlign(opt.val)}
							class="table-btn {activeImageAlign === opt.val ? 'bg-emerald-600! text-white! border-emerald-600!' : ''}"
						>
							{opt.label}
						</button>
					{/each}
				</div>
			{/if}
			{#if isSliderActive}
				<div class="flex flex-wrap items-center gap-1 border-t border-blue-200 bg-blue-50/90 px-3 py-1.5 text-xs">
					<span class="mr-1 font-bold text-blue-800">슬라이더 크기:</span>
					{#each [{ label: '25%', val: '25%' }, { label: '50%', val: '50%' }, { label: '75%', val: '75%' }, { label: '100%', val: '100%' }, { label: '자동', val: null }] as opt}
						<button
							type="button"
							onclick={() => setSliderWidth(opt.val)}
							class="table-btn {activeSliderWidth === opt.val ? 'bg-blue-600! text-white! border-blue-600!' : ''}"
						>
							{opt.label}
						</button>
					{/each}
					<div class="mx-1 h-4 w-px bg-blue-200"></div>
					<span class="mr-1 font-bold text-blue-800">배치:</span>
					{#each [{ label: '인라인(나란히)', val: 'inline' }, { label: '왼쪽', val: 'left' }, { label: '가운데', val: 'center' }, { label: '오른쪽', val: 'right' }] as opt}
						<button
							type="button"
							onclick={() => setSliderAlign(opt.val)}
							class="table-btn {activeSliderAlign === opt.val ? 'bg-blue-600! text-white! border-blue-600!' : ''}"
						>
							{opt.label}
						</button>
					{/each}
				</div>
			{/if}
		</div>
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
</div>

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

{#if activeBlockModal}
	<div
		use:portal
		class="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
		role="dialog"
		aria-modal="true"
	>
		<div class="w-full max-w-md rounded-3xl border-2 border-slate-200 bg-white p-6 shadow-2xl">
			<div class="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
				<h3 class="text-base font-black text-slate-900">
					{#if activeBlockModal === 'chart'}차트 삽입
					{:else if activeBlockModal === 'action'}바로가기 버튼 카드 삽입
					{:else if activeBlockModal === 'qr'}QR 코드 카드 삽입
					{:else}영상 · 지도 임베드{/if}
				</h3>
				<button
					type="button"
					onclick={() => (activeBlockModal = null)}
					class="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
					aria-label="닫기"
				>
					<Icon icon="ph:x-bold" class="h-4 w-4" />
				</button>
			</div>

			{#if activeBlockModal === 'chart'}
				<div class="space-y-3">
					<div class="grid grid-cols-3 gap-2">
						<div>
							<label class="mb-1 block text-xs font-bold text-slate-700">차트 종류</label>
							<select bind:value={chartForm.chartType} class="w-full rounded-xl border-2 border-slate-200 px-2.5 py-2 text-xs font-bold">
								<option value="bar">막대 (Bar)</option>
								<option value="line">선형 (Line)</option>
								<option value="pie">원형 (Pie)</option>
								<option value="doughnut">도넛 (Doughnut)</option>
							</select>
						</div>
						<div>
							<label class="mb-1 block text-xs font-bold text-slate-700">제목</label>
							<input type="text" bind:value={chartForm.title} class="w-full rounded-xl border-2 border-slate-200 px-2.5 py-2 text-xs font-bold" />
						</div>
						<div>
							<label class="mb-1 block text-xs font-bold text-slate-700">값 단위</label>
							<input type="text" bind:value={chartForm.unit} placeholder="예: 건, 명, %" class="w-full rounded-xl border-2 border-slate-200 px-2.5 py-2 text-xs font-bold" />
						</div>
					</div>
					<div>
						<label class="mb-1 block text-xs font-bold text-slate-700">항목 라벨 (쉼표 구분)</label>
						<input type="text" bind:value={chartForm.labels} class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-bold" placeholder="1월, 2월, 3월, 4월" />
					</div>

					<div class="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-3">
						<div class="flex items-center justify-between">
							<span class="text-xs font-black text-slate-700">데이터 시리즈 ({chartForm.datasets.length})</span>
							<button
								type="button"
								onclick={() => {
									const palette = ['#2563eb', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];
									const idx = chartForm.datasets.length;
									chartForm.datasets = [
										...chartForm.datasets,
										{ label: `시리즈 ${idx + 1}`, values: '10, 20, 15, 30', color: palette[idx % palette.length] }
									];
								}}
								class="rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-blue-600"
							>
								+ 시리즈 추가
							</button>
						</div>
						{#each chartForm.datasets as ds, i}
							<div class="flex items-center gap-1.5">
								<input type="color" bind:value={ds.color} class="h-8 w-8 shrink-0 cursor-pointer rounded border border-slate-200 bg-white p-0.5" title="시리즈 색상" />
								<input type="text" bind:value={ds.label} placeholder="시리즈명" class="w-24 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold" />
								<input type="text" bind:value={ds.values} placeholder="10, 20, 30" class="flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-mono font-bold" />
								{#if chartForm.datasets.length > 1}
									<button
										type="button"
										onclick={() => (chartForm.datasets = chartForm.datasets.filter((_, idx) => idx !== i))}
										class="px-1.5 text-xs font-bold text-rose-500 hover:text-rose-700"
										title="시리즈 삭제"
									>
										✕
									</button>
								{/if}
							</div>
						{/each}
					</div>

					<div class="flex flex-wrap items-center gap-4 text-xs font-bold text-slate-600">
						<label class="flex items-center gap-1.5 cursor-pointer">
							<input type="checkbox" bind:checked={chartForm.showValues} class="checkbox checkbox-xs checkbox-primary" />
							<span>값 표시</span>
						</label>
						<label class="flex items-center gap-1.5 cursor-pointer">
							<input type="checkbox" bind:checked={chartForm.showLegend} class="checkbox checkbox-xs checkbox-primary" />
							<span>범례 표시</span>
						</label>
						{#if chartForm.chartType === 'bar' || chartForm.chartType === 'line'}
							<label class="flex items-center gap-1.5 cursor-pointer">
								<input type="checkbox" bind:checked={chartForm.stacked} class="checkbox checkbox-xs checkbox-primary" />
								<span>누적(Stacked)</span>
							</label>
						{/if}
						{#if chartForm.chartType === 'bar'}
							<label class="flex items-center gap-1.5 cursor-pointer">
								<input type="checkbox" bind:checked={chartForm.horizontal} class="checkbox checkbox-xs checkbox-primary" />
								<span>가로 막대</span>
							</label>
						{/if}
					</div>

					<div class="flex justify-end gap-2 pt-2">
						<button type="button" onclick={() => { editingChartPos = null; activeBlockModal = null; }} class="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600">취소</button>
						<button type="button" onclick={submitChartModal} class="rounded-xl bg-blue-600 px-5 py-2 text-xs font-black text-white hover:bg-blue-700">
							{editingChartPos !== null ? '차트 수정 반영' : '차트 넣기'}
						</button>
					</div>
				</div>
			{:else if activeBlockModal === 'action'}
				<div class="space-y-3">
					<div>
						<label class="mb-1 block text-xs font-bold text-slate-700">버튼 문구</label>
						<input type="text" bind:value={actionForm.label} class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-bold" />
					</div>
					<div>
						<label class="mb-1 block text-xs font-bold text-slate-700">이동 URL</label>
						<input type="text" bind:value={actionForm.url} class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-mono font-bold" placeholder="/v1/custom/dayoff 또는 https://..." />
					</div>
					<div>
						<label class="mb-1 block text-xs font-bold text-slate-700">보조 설명 (선택)</label>
						<input type="text" bind:value={actionForm.description} class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-bold" />
					</div>
					<div>
						<label class="mb-1 block text-xs font-bold text-slate-700">스타일</label>
						<select bind:value={actionForm.style} class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-bold">
							<option value="primary">파란 강조 (Primary)</option>
							<option value="dark">다크 (Dark)</option>
							<option value="outline">테두리 (Outline)</option>
						</select>
					</div>
					<div class="flex justify-end gap-2 pt-2">
						<button type="button" onclick={() => (activeBlockModal = null)} class="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600">취소</button>
						<button type="button" onclick={submitActionModal} class="rounded-xl bg-blue-600 px-5 py-2 text-xs font-black text-white hover:bg-blue-700">버튼 넣기</button>
					</div>
				</div>
			{:else if activeBlockModal === 'embed'}
				<div class="space-y-3">
					<div>
						<label class="mb-1 block text-xs font-bold text-slate-700">유튜브 또는 임베드 URL</label>
						<input type="text" bind:value={embedForm.src} class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-mono font-bold" placeholder="https://www.youtube.com/watch?v=..." />
					</div>
					<div>
						<label class="mb-1 block text-xs font-bold text-slate-700">제목 (접근성 라벨)</label>
						<input type="text" bind:value={embedForm.title} class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-bold" />
					</div>
					<div class="flex justify-end gap-2 pt-2">
						<button type="button" onclick={() => (activeBlockModal = null)} class="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600">취소</button>
						<button type="button" onclick={submitEmbedModal} class="rounded-xl bg-blue-600 px-5 py-2 text-xs font-black text-white hover:bg-blue-700">임베드 넣기</button>
					</div>
				</div>
			{:else if activeBlockModal === 'qr'}
				<div class="space-y-3">
					<div class="flex flex-wrap gap-1.5">
						{#each [
							{ label: '배차표', path: '/v1/custom/dispatch', title: '배차표 확인 QR' },
							{ label: '블랙박스', path: '/v1/custom/blackbox', title: '블랙박스 요청 QR' },
							{ label: '휴무신청', path: '/v1/custom/dayoff', title: '휴무 신청 QR' },
							{ label: '설문조사', path: '/v1/custom/survey', title: '현장 설문 QR' }
						] as preset (preset.path)}
							<button
								type="button"
								onclick={() => {
									qrForm.value = preset.path;
									qrForm.title = preset.title;
								}}
								class="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-black text-emerald-800 hover:bg-emerald-100"
							>
								{preset.label}
							</button>
						{/each}
					</div>
					<div>
						<label class="mb-1 block text-xs font-bold text-slate-700">QR URL 또는 사내 경로</label>
						<input type="text" bind:value={qrForm.value} class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 font-mono text-xs font-bold" placeholder="/v1/custom/dispatch 또는 https://..." />
					</div>
					<div>
						<label class="mb-1 block text-xs font-bold text-slate-700">카드 제목</label>
						<input type="text" bind:value={qrForm.title} class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-bold" />
					</div>
					<div class="grid grid-cols-2 gap-2">
						<div>
							<label class="mb-1 block text-xs font-bold text-slate-700">부제목</label>
							<input type="text" bind:value={qrForm.subtitle} class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-bold" />
						</div>
						<div>
							<label class="mb-1 block text-xs font-bold text-slate-700">중앙 배지 문구</label>
							<input type="text" bind:value={qrForm.centerText} maxlength={8} class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-bold" placeholder="JEJU" />
						</div>
					</div>
					<div class="flex justify-end gap-2 pt-2">
						<button type="button" onclick={() => (activeBlockModal = null)} class="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600">취소</button>
						<button type="button" onclick={submitQrModal} class="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-black text-white hover:bg-emerald-700">QR 코드 넣기</button>
					</div>
				</div>
			{/if}
		</div>
	</div>
{/if}

<SliderBuilderModal
	bind:open={showSliderModal}
	initialAttrs={sliderInitialAttrs}
	isEditing={typeof editingSliderPos === 'number'}
	onSave={handleSaveSlider}
/>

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
