import { Node, mergeAttributes } from '@tiptap/core';
import { mount, unmount } from 'svelte';
import Chart from '$lib/components/Chart.svelte';
import ImageSlider, { type SliderImageItem } from '$lib/components/ImageSlider.svelte';

const CHART_COLORS = [
	'rgba(37, 99, 235, 0.85)',
	'rgba(16, 185, 129, 0.85)',
	'rgba(245, 158, 11, 0.85)',
	'rgba(239, 68, 68, 0.85)',
	'rgba(139, 92, 246, 0.85)',
	'rgba(236, 72, 153, 0.85)',
	'rgba(20, 184, 166, 0.85)'
];

const CHART_BORDERS = [
	'rgb(37, 99, 235)',
	'rgb(16, 185, 129)',
	'rgb(245, 158, 11)',
	'rgb(239, 68, 68)',
	'rgb(139, 92, 246)',
	'rgb(236, 72, 153)',
	'rgb(20, 184, 166)'
];

export type ChartKind = 'bar' | 'line' | 'pie' | 'doughnut';

export interface ChartDatasetInput {
	label: string;
	values: string;
	color?: string;
}

export interface ChartNodeConfig {
	chartType?: string;
	title?: string;
	labels?: string;
	values?: string;
	datasets?: string;
	unit?: string;
	showValues?: boolean | string;
	horizontal?: boolean | string;
	stacked?: boolean | string;
	showLegend?: boolean | string;
}

function hexToRgba(hex: string, alpha: number): string {
	const cleaned = hex.replace('#', '');
	if (cleaned.length !== 6) return `rgba(37, 99, 235, ${alpha})`;
	const r = parseInt(cleaned.slice(0, 2), 16);
	const g = parseInt(cleaned.slice(2, 4), 16);
	const b = parseInt(cleaned.slice(4, 6), 16);
	return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function parseChartDatasets(cfg: ChartNodeConfig): ChartDatasetInput[] {
	if (cfg.datasets) {
		try {
			const parsed = JSON.parse(cfg.datasets);
			if (Array.isArray(parsed) && parsed.length > 0) {
				return parsed;
			}
		} catch {
			// fallback to single values
		}
	}
	return [
		{
			label: cfg.title || '수치',
			values: cfg.values || '10, 25, 18, 32',
			color: '#2563eb'
		}
	];
}

/**
 * ChartNode 및 SafeHtml 공용 Chart.js Props 빌더 (단일/다중 시리즈, 가로/누적 막대 지원)
 */
export function buildChartProps(cfg: ChartNodeConfig) {
	const type = (['bar', 'line', 'pie', 'doughnut'].includes(cfg.chartType || '')
		? cfg.chartType
		: 'bar') as ChartKind;

	const labels = String(cfg.labels || '1월, 2월, 3월, 4월')
		.split(',')
		.map((s) => s.trim())
		.filter(Boolean);

	const rawDatasets = parseChartDatasets(cfg);
	const isCircular = type === 'pie' || type === 'doughnut';
	const isHorizontal = cfg.horizontal === true || cfg.horizontal === 'true';
	const isStacked = cfg.stacked === true || cfg.stacked === 'true';
	const showLegend = cfg.showLegend === undefined ? true : cfg.showLegend === true || cfg.showLegend === 'true';
	const showValues = cfg.showValues === undefined ? true : cfg.showValues === true || cfg.showValues === 'true';
	const unit = String(cfg.unit || '').trim();

	const datasets = rawDatasets.map((ds, idx) => {
		const data = String(ds.values || '')
			.split(',')
			.map((s) => Number(s.trim()))
			.map((n) => (Number.isFinite(n) ? n : 0));

		const baseColor = ds.color || CHART_BORDERS[idx % CHART_BORDERS.length];
		const bg = isCircular
			? labels.map((_, i) => CHART_COLORS[i % CHART_COLORS.length])
			: type === 'line'
				? hexToRgba(baseColor, 0.16)
				: hexToRgba(baseColor, 0.85);
		const border = isCircular
			? labels.map((_, i) => CHART_BORDERS[i % CHART_BORDERS.length])
			: baseColor;

		return {
			label: ds.label || `항목 ${idx + 1}`,
			data,
			backgroundColor: bg,
			borderColor: border,
			borderWidth: 2,
			borderRadius: type === 'bar' ? 6 : 0,
			tension: 0.3,
			fill: type === 'line'
		};
	});

	const tickFormatter = (v: any) => `${Number(v).toLocaleString('ko-KR')}${unit}`;
	const scales = isCircular
		? undefined
		: isHorizontal
			? {
					x: { stacked: isStacked, beginAtZero: true, ticks: { callback: tickFormatter } },
					y: { stacked: isStacked }
				}
			: {
					x: { stacked: isStacked },
					y: { stacked: isStacked, beginAtZero: true, ticks: { callback: tickFormatter } }
				};

	const valueLabelsPlugin = showValues
		? [
				{
					id: 'tiptapChartValueLabels',
					afterDatasetsDraw(chart: any) {
						const ctx = chart.ctx;
						if (!ctx) return;
						ctx.save();
						ctx.font = "700 11px 'Noto Sans KR', sans-serif";

						if (isCircular) {
							const ds = chart.data.datasets[0];
							const meta = chart.getDatasetMeta(0);
							if (ds && meta) {
								const nums = (ds.data as number[]).map((v: any) => Number(v || 0));
								const total = nums.reduce((a: number, b: number) => a + b, 0);
								ctx.textAlign = 'center';
								ctx.textBaseline = 'middle';
								ctx.fillStyle = '#ffffff';
								meta.data.forEach((arc: any, idx: number) => {
									const val = nums[idx];
									if (!val || total <= 0) return;
									const pct = Math.round((val / total) * 100);
									if (pct < 5) return;
									const pos = arc.tooltipPosition();
									ctx.fillText(`${val.toLocaleString('ko-KR')}${unit} (${pct}%)`, pos.x, pos.y);
								});
							}
							ctx.restore();
							return;
						}

						chart.data.datasets.forEach((ds: any, dsIdx: number) => {
							const meta = chart.getDatasetMeta(dsIdx);
							if (!meta || meta.hidden) return;
							meta.data.forEach((el: any, idx: number) => {
								const rawVal = ds.data[idx];
								if (typeof rawVal !== 'number') return;
								const text = `${rawVal.toLocaleString('ko-KR')}${unit}`;
								ctx.fillStyle = '#1e293b';
								if (isHorizontal) {
									ctx.textAlign = 'left';
									ctx.textBaseline = 'middle';
									ctx.fillText(text, el.x + 6, el.y);
								} else {
									ctx.textAlign = 'center';
									ctx.textBaseline = 'bottom';
									ctx.fillText(text, el.x, el.y - 5);
								}
							});
						});
						ctx.restore();
					}
				}
			]
		: [];

	return {
		type,
		ariaLabel: cfg.title || '데이터 차트',
		data: { labels, datasets },
		plugins: valueLabelsPlugin,
		options: {
			responsive: true,
			maintainAspectRatio: false,
			layout: {
				padding: isCircular ? 8 : { top: 20, right: isHorizontal ? 44 : 12 }
			},
			indexAxis: (!isCircular && isHorizontal ? 'y' : 'x') as 'x' | 'y',
			scales,
			plugins: {
				legend: { display: showLegend },
				title: {
					display: Boolean(cfg.title),
					text: unit ? `${cfg.title || ''} (단위: ${unit})` : cfg.title || '',
					font: { size: 15, weight: 'bold' as const }
				},
				tooltip: {
					callbacks: {
						label: (ctxItem: any) => {
							const raw = isHorizontal
								? ctxItem.parsed?.x
								: (ctxItem.parsed?.y ?? ctxItem.parsed);
							return ` ${ctxItem.dataset.label}: ${Number(raw).toLocaleString('ko-KR')}${unit}`;
						}
					}
				}
			}
		}
	};
}

/**
 * 1. 📊 차트 커스텀 노드 (Chart.js · 다중 시리즈 및 에디터 내 수정 지원)
 */
export const ChartNode = Node.create({
	name: 'tiptapChart',
	group: 'block',
	atom: true,
	draggable: true,

	addAttributes() {
		return {
			chartType: { default: 'bar' },
			title: { default: '월별 현황' },
			labels: { default: '1월, 2월, 3월, 4월' },
			values: { default: '10, 25, 18, 32' },
			datasets: { default: '' },
			unit: { default: '' },
			showValues: { default: true },
			horizontal: { default: false },
			stacked: { default: false },
			showLegend: { default: true }
		};
	},

	parseHTML() {
		return [
			{
				tag: 'div[data-tiptap-chart]',
				getAttrs: (el) => {
					const dom = el as HTMLElement;
					return {
						chartType: dom.getAttribute('data-chart-type') || 'bar',
						title: dom.getAttribute('data-title') || '',
						labels: dom.getAttribute('data-labels') || '',
						values: dom.getAttribute('data-values') || '',
						datasets: dom.getAttribute('data-datasets') || '',
						unit: dom.getAttribute('data-unit') || '',
						showValues: dom.getAttribute('data-show-values') !== 'false',
						horizontal: dom.getAttribute('data-horizontal') === 'true',
						stacked: dom.getAttribute('data-stacked') === 'true',
						showLegend: dom.getAttribute('data-show-legend') !== 'false'
					};
				}
			}
		];
	},

	renderHTML({ HTMLAttributes }) {
		return [
			'div',
			mergeAttributes(HTMLAttributes, {
				'data-tiptap-chart': 'true',
				'data-chart-type': HTMLAttributes.chartType || 'bar',
				'data-title': HTMLAttributes.title || '',
				'data-labels': HTMLAttributes.labels || '',
				'data-values': HTMLAttributes.values || '',
				'data-datasets': HTMLAttributes.datasets || '',
				'data-unit': HTMLAttributes.unit || '',
				'data-show-values': String(HTMLAttributes.showValues !== false),
				'data-horizontal': String(Boolean(HTMLAttributes.horizontal)),
				'data-stacked': String(Boolean(HTMLAttributes.stacked)),
				'data-show-legend': String(HTMLAttributes.showLegend !== false)
			})
		];
	},

	addNodeView() {
		return ({ node, getPos, editor }) => {
			let currentNode = node;
			const wrapper = document.createElement('div');
			wrapper.className = 'tiptap-chart-node';
			wrapper.contentEditable = 'false';

			const bar = document.createElement('div');
			bar.className = 'flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-100';

			const labelEl = document.createElement('span');
			labelEl.className = 'text-xs font-bold text-slate-500';
			labelEl.textContent = `📊 ${currentNode.attrs.title || '차트'}`;

			const actions = document.createElement('div');
			actions.className = 'flex items-center gap-1';

			const editBtn = document.createElement('button');
			editBtn.type = 'button';
			editBtn.className =
				'rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100 cursor-pointer';
			editBtn.textContent = '차트 수정';
			editBtn.addEventListener('click', (e) => {
				e.preventDefault();
				e.stopPropagation();
				const pos = typeof getPos === 'function' ? getPos() : null;
				wrapper.dispatchEvent(
					new CustomEvent('tiptap:edit-chart', {
						bubbles: true,
						detail: { pos, attrs: { ...currentNode.attrs } }
					})
				);
			});

			const delBtn = document.createElement('button');
			delBtn.type = 'button';
			delBtn.className =
				'rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-100 cursor-pointer';
			delBtn.textContent = '삭제';
			delBtn.addEventListener('click', (e) => {
				e.preventDefault();
				e.stopPropagation();
				const pos = typeof getPos === 'function' ? getPos() : null;
				if (typeof pos === 'number') {
					editor
						.chain()
						.focus()
						.deleteRange({ from: pos, to: pos + currentNode.nodeSize })
						.run();
				}
			});

			actions.appendChild(editBtn);
			actions.appendChild(delBtn);
			bar.appendChild(labelEl);
			bar.appendChild(actions);
			wrapper.appendChild(bar);

			const canvasBox = document.createElement('div');
			canvasBox.className = 'tiptap-chart-canvas';
			wrapper.appendChild(canvasBox);

			let instance = mount(Chart, {
				target: canvasBox,
				props: buildChartProps(currentNode.attrs)
			});

			return {
				dom: wrapper,
				update(updatedNode) {
					if (updatedNode.type.name !== 'tiptapChart') return false;
					currentNode = updatedNode;
					labelEl.textContent = `📊 ${currentNode.attrs.title || '차트'}`;
					unmount(instance);
					instance = mount(Chart, {
						target: canvasBox,
						props: buildChartProps(currentNode.attrs)
					});
					return true;
				},
				destroy() {
					unmount(instance);
				}
			};
		};
	}
});

/**
 * 2. 📢 콜아웃 박스 (중요 / 주의 / 위험 / 완료)
 */
export const CalloutNode = Node.create({
	name: 'callout',
	group: 'block',
	content: 'block+',
	defining: true,

	addAttributes() {
		return {
			variant: {
				default: 'info',
				parseHTML: (el) => (el as HTMLElement).getAttribute('data-variant') || 'info',
				renderHTML: (attrs) => ({ 'data-variant': attrs.variant || 'info' })
			}
		};
	},

	parseHTML() {
		return [{ tag: 'div[data-tiptap-callout]' }];
	},

	renderHTML({ HTMLAttributes }) {
		return [
			'div',
			mergeAttributes(HTMLAttributes, {
				'data-tiptap-callout': 'true',
				class: `tiptap-callout tiptap-callout-${HTMLAttributes['data-variant'] || 'info'}`
			}),
			0
		];
	}
});

/**
 * 3. 📂 접기/펼치기 아코디언 (네이티브 <details>)
 */
export const DetailsNode = Node.create({
	name: 'detailsBox',
	group: 'block',
	content: 'block+',
	defining: true,

	addAttributes() {
		return {
			title: {
				default: '상세 내용 보기 (클릭)'
			}
		};
	},

	parseHTML() {
		return [
			{
				tag: 'details[data-tiptap-details]',
				getAttrs: (el) => {
					const summary = (el as HTMLElement).querySelector('summary');
					return {
						title: summary?.textContent?.trim() || '상세 내용 보기'
					};
				},
				contentElement: (el) =>
					((el as HTMLElement).querySelector('.details-content') as HTMLElement) || (el as HTMLElement)
			}
		];
	},

	renderHTML({ node, HTMLAttributes }) {
		return [
			'details',
			mergeAttributes(HTMLAttributes, {
				'data-tiptap-details': 'true',
				open: 'open',
				class: 'tiptap-details'
			}),
			['summary', { class: 'tiptap-details-summary' }, node.attrs.title || '상세 내용 보기'],
			['div', { class: 'details-content' }, 0]
		];
	}
});

/**
 * 4. 🔗 바로가기 버튼 카드 (ActionCard)
 */
export const ActionCardNode = Node.create({
	name: 'actionCard',
	group: 'block',
	atom: true,
	draggable: true,

	addAttributes() {
		return {
			label: { default: '바로가기' },
			url: { default: '/v1' },
			description: { default: '' },
			style: { default: 'primary' }
		};
	},

	parseHTML() {
		return [
			{
				tag: 'div[data-tiptap-action]',
				getAttrs: (el) => {
					const dom = el as HTMLElement;
					const link = dom.querySelector('a');
					return {
						label: dom.getAttribute('data-label') || link?.textContent?.trim() || '바로가기',
						url: dom.getAttribute('data-url') || link?.getAttribute('href') || '/v1',
						description: dom.getAttribute('data-description') || '',
						style: dom.getAttribute('data-style') || 'primary'
					};
				}
			}
		];
	},

	renderHTML({ node }) {
		const style = node.attrs.style || 'primary';
		const label = node.attrs.label || '바로가기';
		const url = node.attrs.url || '/v1';
		const description = node.attrs.description || '';
		const isExternal = /^https?:\/\//i.test(url);

		const children: any[] = [
			[
				'a',
				{
					href: url,
					target: isExternal ? '_blank' : undefined,
					rel: isExternal ? 'noopener noreferrer' : undefined,
					class: `tiptap-action-btn tiptap-action-${style}`
				},
				`${label} →`
			]
		];
		if (description) {
			children.unshift(['span', { class: 'tiptap-action-desc' }, description]);
		}

		return [
			'div',
			{
				'data-tiptap-action': 'true',
				'data-label': label,
				'data-url': url,
				'data-description': description,
				'data-style': style,
				class: 'tiptap-action-card'
			},
			...children
		];
	}
});

/**
 * 유튜브/외부 URL을 안전한 Embed URL로 정규화
 */
export function normalizeEmbedUrl(rawUrl: string): string {
	const trimmed = String(rawUrl || '').trim();
	if (!trimmed) return '';
	try {
		const u = new URL(trimmed);
		if (u.hostname.includes('youtu.be')) {
			const id = u.pathname.replace('/', '');
			return id ? `https://www.youtube.com/embed/${id}` : trimmed;
		}
		if (u.hostname.includes('youtube.com')) {
			if (u.pathname.startsWith('/shorts/')) {
				const id = u.pathname.split('/shorts/')[1]?.split('/')[0];
				return id ? `https://www.youtube.com/embed/${id}` : trimmed;
			}
			const v = u.searchParams.get('v');
			if (v) return `https://www.youtube.com/embed/${v}`;
		}
		return trimmed;
	} catch {
		return trimmed;
	}
}

/**
 * 5. 🎬 영상 / 지도 임베드 (Iframe)
 */
export const EmbedNode = Node.create({
	name: 'embedFrame',
	group: 'block',
	atom: true,
	draggable: true,

	addAttributes() {
		return {
			src: { default: '' },
			title: { default: '임베드 콘텐츠' }
		};
	},

	parseHTML() {
		return [
			{
				tag: 'div[data-tiptap-embed]',
				getAttrs: (el) => {
					const dom = el as HTMLElement;
					const iframe = dom.querySelector('iframe');
					return {
						src: dom.getAttribute('data-src') || iframe?.getAttribute('src') || '',
						title: dom.getAttribute('data-title') || iframe?.getAttribute('title') || '임베드 콘텐츠'
					};
				}
			}
		];
	},

	renderHTML({ node }) {
		const src = normalizeEmbedUrl(node.attrs.src || '');
		const title = node.attrs.title || '임베드 콘텐츠';
		return [
			'div',
			{
				'data-tiptap-embed': 'true',
				'data-src': src,
				'data-title': title,
				class: 'tiptap-embed-wrap'
			},
			[
				'iframe',
				{
					src,
					title,
					frameborder: '0',
					allowfullscreen: 'true',
					loading: 'lazy',
					class: 'tiptap-embed-iframe'
				}
			]
		];
	}
});

export function parseSliderImages(raw: string | SliderImageItem[] | null | undefined): SliderImageItem[] {
	if (Array.isArray(raw)) {
		return raw.filter((item) => Boolean(item && typeof item.src === 'string' && item.src.trim()));
	}
	if (typeof raw === 'string' && raw.trim()) {
		try {
			const parsed = JSON.parse(raw);
			if (Array.isArray(parsed)) {
				return parsed.filter((item) => Boolean(item && typeof item.src === 'string' && item.src.trim()));
			}
		} catch {
			// ignore invalid JSON
		}
	}
	return [];
}

/**
 * 🎞️ 이미지 슬라이더 노드 (TiptapEditor & SafeHtml 공용)
 * - 풀 옵션: 화면비율(16/9, 4/3, 1/1, auto), 자동넘김(autoplay + interval), 썸네일 바, 캡션
 * - 반응형 크기(25%/50%/75%/100%/자동) 및 배치(inline/left/center/right) 지원
 */
export const ImageSliderNode = Node.create({
	name: 'tiptapSlider',
	group: 'block',
	atom: true,
	draggable: true,

	addAttributes() {
		return {
			images: { default: '[]' },
			title: { default: '' },
			aspect: { default: '16/9' },
			autoplay: { default: false },
			intervalMs: { default: 4000 },
			showThumbs: { default: true },
			width: { default: null },
			align: { default: 'center' }
		};
	},

	parseHTML() {
		return [
			{
				tag: 'div[data-tiptap-slider]',
				getAttrs: (el) => {
					const dom = el as HTMLElement;
					return {
						images: dom.getAttribute('data-images') || '[]',
						title: dom.getAttribute('data-title') || '',
						aspect: dom.getAttribute('data-aspect') || '16/9',
						autoplay: dom.getAttribute('data-autoplay') === 'true',
						intervalMs: Number(dom.getAttribute('data-interval') || '4000') || 4000,
						showThumbs: dom.getAttribute('data-show-thumbs') !== 'false',
						width: dom.getAttribute('data-width') || null,
						align: dom.getAttribute('data-align') || 'center'
					};
				}
			}
		];
	},

	renderHTML({ HTMLAttributes }) {
		const attrs: Record<string, string> = {
			'data-tiptap-slider': 'true',
			'data-images': typeof HTMLAttributes.images === 'string' ? HTMLAttributes.images : JSON.stringify(HTMLAttributes.images || []),
			'data-title': HTMLAttributes.title || '',
			'data-aspect': HTMLAttributes.aspect || '16/9',
			'data-autoplay': String(Boolean(HTMLAttributes.autoplay)),
			'data-interval': String(Number(HTMLAttributes.intervalMs) || 4000),
			'data-show-thumbs': String(HTMLAttributes.showThumbs !== false),
			'data-align': HTMLAttributes.align || 'center'
		};
		if (HTMLAttributes.width) {
			attrs['data-width'] = HTMLAttributes.width;
		}
		return ['div', mergeAttributes(attrs)];
	},

	addNodeView() {
		return ({ node, getPos, editor }) => {
			let currentNode = node;
			const wrapper = document.createElement('div');
			wrapper.className = 'tiptap-slider-node';
			wrapper.contentEditable = 'false';

			const syncWrapperAttrs = (n: typeof node) => {
				if (n.attrs.width) {
					wrapper.setAttribute('data-width', n.attrs.width);
				} else {
					wrapper.removeAttribute('data-width');
				}
				wrapper.setAttribute('data-align', n.attrs.align || 'center');
			};
			syncWrapperAttrs(currentNode);

			const bar = document.createElement('div');
			bar.className = 'flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-100';

			const labelEl = document.createElement('span');
			labelEl.className = 'text-xs font-bold text-slate-600 truncate';

			const updateLabel = (n: typeof node) => {
				const imgs = parseSliderImages(n.attrs.images);
				const titleTxt = n.attrs.title ? `${n.attrs.title} ` : '이미지 슬라이더 ';
				labelEl.textContent = `🎞️ ${titleTxt}(${imgs.length}장)`;
			};
			updateLabel(currentNode);

			const actions = document.createElement('div');
			actions.className = 'flex items-center gap-1 shrink-0';

			const editBtn = document.createElement('button');
			editBtn.type = 'button';
			editBtn.className =
				'rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100 cursor-pointer';
			editBtn.textContent = '슬라이더 수정';
			editBtn.addEventListener('click', (e) => {
				e.preventDefault();
				e.stopPropagation();
				const pos = typeof getPos === 'function' ? getPos() : null;
				wrapper.dispatchEvent(
					new CustomEvent('tiptap:edit-slider', {
						bubbles: true,
						detail: { pos, attrs: { ...currentNode.attrs } }
					})
				);
			});

			const delBtn = document.createElement('button');
			delBtn.type = 'button';
			delBtn.className =
				'rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-100 cursor-pointer';
			delBtn.textContent = '삭제';
			delBtn.addEventListener('click', (e) => {
				e.preventDefault();
				e.stopPropagation();
				const pos = typeof getPos === 'function' ? getPos() : null;
				if (typeof pos === 'number') {
					editor
						.chain()
						.focus()
						.deleteRange({ from: pos, to: pos + currentNode.nodeSize })
						.run();
				}
			});

			actions.appendChild(editBtn);
			actions.appendChild(delBtn);
			bar.appendChild(labelEl);
			bar.appendChild(actions);

			const host = document.createElement('div');
			wrapper.appendChild(bar);
			wrapper.appendChild(host);

			let sliderInstance: any = null;
			const mountSlider = (n: typeof node) => {
				if (sliderInstance) {
					unmount(sliderInstance);
					sliderInstance = null;
				}
				host.innerHTML = '';
				sliderInstance = mount(ImageSlider, {
					target: host,
					props: {
						images: parseSliderImages(n.attrs.images),
						title: n.attrs.title || '',
						aspect: n.attrs.aspect || '16/9',
						autoplay: Boolean(n.attrs.autoplay),
						intervalMs: Number(n.attrs.intervalMs) || 4000,
						showThumbs: n.attrs.showThumbs !== false,
						enableLightbox: false
					}
				});
			};

			mountSlider(currentNode);

			return {
				dom: wrapper,
				update(updatedNode) {
					if (updatedNode.type.name !== 'tiptapSlider') return false;
					currentNode = updatedNode;
					syncWrapperAttrs(currentNode);
					updateLabel(currentNode);
					mountSlider(currentNode);
					return true;
				},
				destroy() {
					if (sliderInstance) {
						unmount(sliderInstance);
						sliderInstance = null;
					}
				}
			};
		};
	}
});


/**
 * 🧩 범용 실시간 위젯 노드 (<div data-widget="..." data-...></div>)
 * - Tiptap 에디터에서 실시간 위젯 마커가 지워지지 않고 시각적 플레이스홀더 카드로 보존됩니다.
 * - 실제 페이지(SafeHtml)에서는 widgetRegistry.ts가 해당 data-widget ID에 맞는 컴포넌트를 자동 마운트합니다.
 */
export const LiveWidgetNode = Node.create({
	name: 'liveWidget',
	group: 'block',
	atom: true,
	draggable: true,

	addAttributes() {
		return {
			widget: { default: 'board-recent' },
			attrsJson: { default: '{}' }
		};
	},

	parseHTML() {
		return [
			{
				tag: 'div[data-widget]',
				getAttrs: (el) => {
					const dom = el as HTMLElement;
					const widget = (dom.getAttribute('data-widget') || 'board-recent').trim();
					const extra: Record<string, string> = {};
					for (const attr of Array.from(dom.attributes)) {
						if (attr.name.startsWith('data-') && attr.name !== 'data-widget' && attr.value !== '') {
							extra[attr.name.slice(5)] = attr.value;
						}
					}
					return {
						widget,
						attrsJson: JSON.stringify(extra)
					};
				}
			}
		];
	},

	renderHTML({ HTMLAttributes }) {
		const attrs: Record<string, string> = {
			'data-widget': String(HTMLAttributes.widget || 'board-recent')
		};
		try {
			const parsed =
				typeof HTMLAttributes.attrsJson === 'string'
					? JSON.parse(HTMLAttributes.attrsJson || '{}')
					: HTMLAttributes.attrsJson || {};
			if (parsed && typeof parsed === 'object') {
				for (const [k, v] of Object.entries(parsed)) {
					if (k && k !== 'widget' && v !== undefined && v !== null && String(v) !== '') {
						attrs[`data-${k}`] = String(v);
					}
				}
			}
		} catch {
			// ignore malformed json
		}
		return ['div', mergeAttributes(attrs)];
	},

	addNodeView() {
		return ({ node, getPos, editor }) => {
			let currentNode = node;
			const box = document.createElement('div');
			box.className =
				'my-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-dashed border-blue-200 bg-blue-50/70 px-4 py-3 text-xs';
			box.contentEditable = 'false';

			const info = document.createElement('div');
			info.className = 'min-w-0 flex-1';

			const parseAttrs = (n: typeof node): Record<string, string> => {
				try {
					const parsed = JSON.parse(n.attrs.attrsJson || '{}');
					return parsed && typeof parsed === 'object' ? parsed : {};
				} catch {
					return {};
				}
			};

			const escapeText = (s: string) =>
				s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

			const updateInfo = (n: typeof node) => {
				const w = String(n.attrs.widget || 'board-recent');
				const extra = parseAttrs(n);
				const titleText = extra.title || extra.slug || extra.preset || extra.key || '기본 설정';
				const minRank = Number(extra['min-rank'] || '0');
				const rankBadge =
					Number.isFinite(minRank) && minRank > 0
						? `<span class="ml-1.5 inline-flex items-center rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-black text-amber-800">🔒 Lv.${minRank}+ 전용</span>`
						: '';
				const previewPairs = Object.entries(extra)
					.filter(([k]) => k !== 'title' && k !== 'min-rank')
					.slice(0, 4)
					.map(([k, v]) => `${k}=${v.length > 28 ? `${v.slice(0, 28)}…` : v}`)
					.join(' · ');

				info.innerHTML =
					`<div class="flex flex-wrap items-center font-black text-blue-900">🧩 위젯 [${escapeText(w)}] — ${escapeText(titleText)}${rankBadge}</div>` +
					`<div class="mt-0.5 truncate font-mono text-[11px] text-blue-600/80">${escapeText(previewPairs || '기본 속성(default_props) 사용')} · 저장 후 실시간 렌더링</div>`;
			};
			updateInfo(currentNode);

			const btnGroup = document.createElement('div');
			btnGroup.className = 'flex shrink-0 items-center gap-1.5';

			const editBtn = document.createElement('button');
			editBtn.type = 'button';
			editBtn.className =
				'rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-50 cursor-pointer';
			editBtn.textContent = '설정/수정';
			editBtn.addEventListener('click', (e) => {
				e.preventDefault();
				e.stopPropagation();
				const pos = typeof getPos === 'function' ? getPos() : null;
				if (typeof pos === 'number') {
					box.dispatchEvent(
						new CustomEvent('tiptap:edit-widget', {
							bubbles: true,
							detail: {
								pos,
								widget: String(currentNode.attrs.widget || 'board-recent'),
								attrs: parseAttrs(currentNode)
							}
						})
					);
				}
			});

			const delBtn = document.createElement('button');
			delBtn.type = 'button';
			delBtn.className =
				'rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-50 cursor-pointer';
			delBtn.textContent = '삭제';
			delBtn.addEventListener('click', (e) => {
				e.preventDefault();
				e.stopPropagation();
				const pos = typeof getPos === 'function' ? getPos() : null;
				if (typeof pos === 'number') {
					editor
						.chain()
						.focus()
						.deleteRange({ from: pos, to: pos + currentNode.nodeSize })
						.run();
				}
			});

			btnGroup.appendChild(editBtn);
			btnGroup.appendChild(delBtn);
			box.appendChild(info);
			box.appendChild(btnGroup);

			return {
				dom: box,
				update(updatedNode) {
					if (updatedNode.type.name !== 'liveWidget') return false;
					currentNode = updatedNode;
					updateInfo(currentNode);
					return true;
				}
			};
		};
	}
});

/**
 * 🔲 QR 코드 블록 노드 (`<div data-tiptap-qr ...>`)
 * - 에디터 내부에서 실시간 QR 미리보기를 표시하고,
 *   본문 조회(SafeHtml)에서는 QrCodeCard 위젯으로 자동 하이드레이션됩니다.
 */
export const QrCodeNode = Node.create({
	name: 'tiptapQr',
	group: 'block',
	atom: true,
	draggable: true,

	addAttributes() {
		return {
			value: { default: '' },
			title: { default: '' },
			subtitle: { default: '' },
			centerText: { default: '' },
			size: { default: '200' },
			showActions: { default: 'true' }
		};
	},

	parseHTML() {
		return [
			{
				tag: 'div[data-tiptap-qr]',
				getAttrs: (el) => {
					const dom = el as HTMLElement;
					return {
						value: dom.getAttribute('data-value') || '',
						title: dom.getAttribute('data-title') || '',
						subtitle: dom.getAttribute('data-subtitle') || '',
						centerText: dom.getAttribute('data-center-text') || '',
						size: dom.getAttribute('data-size') || '200',
						showActions: dom.getAttribute('data-show-actions') || 'true'
					};
				}
			}
		];
	},

	renderHTML({ HTMLAttributes }) {
		return [
			'div',
			mergeAttributes({
				'data-tiptap-qr': '',
				'data-value': String(HTMLAttributes.value || ''),
				'data-title': String(HTMLAttributes.title || ''),
				'data-subtitle': String(HTMLAttributes.subtitle || ''),
				'data-center-text': String(HTMLAttributes.centerText || ''),
				'data-size': String(HTMLAttributes.size || '200'),
				'data-show-actions': String(HTMLAttributes.showActions || 'true'),
				class: 'my-4 flex justify-center'
			})
		];
	},

	addNodeView() {
		return ({ node, getPos, editor }) => {
			let currentNode = node;
			const box = document.createElement('div');
			box.className =
				'my-3 flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/60 px-4 py-3 text-xs';
			box.contentEditable = 'false';

			const left = document.createElement('div');
			left.className = 'flex items-center gap-3 min-w-0 flex-1';

			const img = document.createElement('img');
			img.className = 'h-20 w-20 shrink-0 rounded-xl border border-slate-200 bg-white p-1 shadow-xs';
			img.alt = 'QR Preview';

			const info = document.createElement('div');
			info.className = 'min-w-0 flex-1';

			const renderPreview = (n: typeof node) => {
				const rawVal = String(n.attrs.value || '').trim();
				const titleText = String(n.attrs.title || 'QR 코드 블록');
				const subText = String(n.attrs.subtitle || '');
				info.innerHTML = `
					<div class="flex items-center gap-1.5">
						<span class="rounded-md bg-emerald-600 px-1.5 py-0.5 text-[10px] font-black text-white">QR 코드</span>
						<span class="truncate font-black text-slate-900">${titleText.replace(/</g, '&lt;')}</span>
					</div>
					${subText ? `<div class="mt-0.5 truncate text-[11px] font-medium text-slate-600">${subText.replace(/</g, '&lt;')}</div>` : ''}
					<div class="mt-1 truncate font-mono text-[11px] font-bold text-emerald-800">${rawVal.replace(/</g, '&lt;')}</div>
				`;
				if (rawVal) {
					const resolved =
						rawVal.startsWith('/') && typeof window !== 'undefined'
							? `${window.location.origin}${rawVal}`
							: rawVal;
					import('$lib/utils/qr')
						.then(({ generateQrDataUrl }) =>
							generateQrDataUrl(resolved, {
								size: 160,
								centerText: String(n.attrs.centerText || '')
							})
						)
						.then((url) => {
							img.src = url;
						})
						.catch(() => {});
				}
			};
			renderPreview(currentNode);

			left.appendChild(img);
			left.appendChild(info);

			const delBtn = document.createElement('button');
			delBtn.type = 'button';
			delBtn.className =
				'rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0';
			delBtn.textContent = '삭제';
			delBtn.addEventListener('click', (e) => {
				e.preventDefault();
				e.stopPropagation();
				const pos = typeof getPos === 'function' ? getPos() : null;
				if (typeof pos === 'number') {
					editor
						.chain()
						.focus()
						.deleteRange({ from: pos, to: pos + currentNode.nodeSize })
						.run();
				}
			});

			box.appendChild(left);
			box.appendChild(delBtn);

			return {
				dom: box,
				update(updatedNode) {
					if (updatedNode.type.name !== 'tiptapQr') return false;
					currentNode = updatedNode;
					renderPreview(currentNode);
					return true;
				}
			};
		};
	}
});
