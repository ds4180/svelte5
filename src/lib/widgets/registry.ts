/**
 * ============================================================================
 * [동적 위젯 레지스트리 (src/lib/widgets/registry.ts)]
 * ============================================================================
 * 💡 Islands Architecture + Widget Registry 패턴 (SSOT):
 * - SafeHtml은 개별 위젯 컴포넌트를 직접 import하지 않고 이 레지스트리만 순회합니다.
 * - 각 위젯은 `load: () => import(...)`로 지연 로드되므로, 해당 위젯 마커가 실제 본문에
 *   존재할 때만 JS 청크를 내려받습니다 (일반 글 초기 로딩 비용 0).
 * - 도메인 전용 위젯은 `registerWidgets([...])`로 코어 코드를 건드리지 않고 플러그인 확장합니다.
 */

import { mount, unmount } from 'svelte';
import { fastApi } from '$lib/api';
import { WIDGET_RUNTIME_CACHE_TTL_MS } from '$lib/config/widgets';
import { buildChartProps, parseSliderImages } from '$lib/components/tiptap/extensions';

function parseJsonArrayAttr(el: HTMLElement, attr: string): any[] | undefined {
	const raw = el.getAttribute(attr);
	if (!raw) return undefined;
	try {
		const parsed = JSON.parse(raw);
		return Array.isArray(parsed) ? parsed : undefined;
	} catch {
		return undefined;
	}
}

export type WidgetCategory = 'media' | 'data' | 'live' | 'layout';

export interface WidgetDefinition {
	id: string;
	category: WidgetCategory;
	label: string;
	icon: string;
	description: string;
	selector: string;
	load: () => Promise<{ default: any }>;
	mapProps: (el: HTMLElement) => Record<string, any> | null;
	/** 마운트 대상 내부에 별도 컨테이너가 필요한 경우 반환 (기본값: el 자체) */
	prepareTarget?: (el: HTMLElement) => HTMLElement;
	/** 현재 로그인 사용자 객체(auth.user)를 props.user로 전달할지 여부 */
	passUser?: boolean;
}

const registryMap = new Map<string, WidgetDefinition>();

export function registerWidgets(defs: WidgetDefinition[]): void {
	for (const def of defs) {
		registryMap.set(def.id, def);
	}
}

export function getWidgetCatalog(): WidgetDefinition[] {
	return Array.from(registryMap.values());
}

/**
 * 코어 기본 위젯 5종 등록 (기존 data-tiptap-* 마커 100% 하위 호환)
 */
registerWidgets([
	{
		id: 'chart',
		category: 'data',
		label: '차트',
		icon: 'ph:chart-bar-bold',
		description: '막대·선·원형·도넛 데이터 차트 (Chart.js)',
		selector: '[data-tiptap-chart]',
		load: () => import('$lib/components/Chart.svelte'),
		prepareTarget: (el) => {
			el.innerHTML = '';
			const canvasBox = document.createElement('div');
			canvasBox.className = 'tiptap-chart-canvas';
			el.appendChild(canvasBox);
			return canvasBox;
		},
		mapProps: (el) =>
			buildChartProps({
				chartType: el.getAttribute('data-chart-type') || 'bar',
				title: el.getAttribute('data-title') || '',
				labels: el.getAttribute('data-labels') || '',
				values: el.getAttribute('data-values') || '',
				datasets: el.getAttribute('data-datasets') || '',
				unit: el.getAttribute('data-unit') || '',
				showValues: el.getAttribute('data-show-values') !== 'false',
				horizontal: el.getAttribute('data-horizontal') === 'true',
				stacked: el.getAttribute('data-stacked') === 'true',
				showLegend: el.getAttribute('data-show-legend') !== 'false'
			})
	},
	{
		id: 'tiptap-qr',
		category: 'media',
		label: 'QR 코드 카드',
		icon: 'ph:qr-code-bold',
		description: 'URL·사내 경로·안내 문구를 스캔 가능한 QR 카드로 표시',
		selector: '[data-tiptap-qr]',
		load: () => import('$lib/components/qr/QrCodeCard.svelte'),
		mapProps: (el) => {
			const value = (el.getAttribute('data-value') || '').trim();
			if (!value) return null;
			const resolvedValue =
				value.startsWith('/') && typeof window !== 'undefined'
					? `${window.location.origin}${value}`
					: value;
			return {
				value: resolvedValue,
				title: el.getAttribute('data-title') || '',
				subtitle: el.getAttribute('data-subtitle') || '',
				centerText: el.getAttribute('data-center-text') || '',
				size: Math.min(360, Math.max(120, Number(el.getAttribute('data-size') || '200') || 200)),
				showActions: el.getAttribute('data-show-actions') !== 'false'
			};
		}
	},
	{
		id: 'slider',
		category: 'media',
		label: '이미지 슬라이더',
		icon: 'ph:slideshow-bold',
		description: '여러 장의 사진을 스와이프 슬라이더로 표시',
		selector: '[data-tiptap-slider]',
		load: () => import('$lib/components/ImageSlider.svelte'),
		mapProps: (el) => {
			const images = parseSliderImages(el.getAttribute('data-images'));
			if (images.length === 0) return null;
			return {
				images,
				title: el.getAttribute('data-title') || '',
				aspect: el.getAttribute('data-aspect') || '16/9',
				autoplay: el.getAttribute('data-autoplay') === 'true',
				intervalMs: Number(el.getAttribute('data-interval') || '4000') || 4000,
				showThumbs: el.getAttribute('data-show-thumbs') !== 'false',
				enableLightbox: true
			};
		}
	},
	{
		id: 'pdf-embed',
		category: 'media',
		label: 'PDF 카드',
		icon: 'ph:file-pdf-bold',
		description: 'Gmail 스타일 PDF 1페이지 썸네일 미리보기 카드',
		selector: '[data-pdf-embed]',
		load: () => import('$lib/components/PdfCard.svelte'),
		prepareTarget: (el) => {
			el.innerHTML = '';
			el.setAttribute('data-media-card-host', 'pdf');
			return el;
		},
		mapProps: (el) => {
			const url = (el.getAttribute('data-pdf-embed') || '').trim();
			if (!url) return null;
			return {
				url,
				title: el.getAttribute('data-title') || '',
				downloadUrl: el.getAttribute('data-download-url') || '',
				subtitle: el.getAttribute('data-subtitle') || 'PDF 문서'
			};
		}
	},
	{
		id: 'video-embed',
		category: 'media',
		label: '동영상 카드',
		icon: 'ph:video-camera-bold',
		description: '16:9 첫 프레임 썸네일 동영상 스트리밍 카드',
		selector: '[data-video-embed]',
		load: () => import('$lib/components/VideoCard.svelte'),
		prepareTarget: (el) => {
			el.innerHTML = '';
			el.setAttribute('data-media-card-host', 'video');
			return el;
		},
		mapProps: (el) => {
			const url = (el.getAttribute('data-video-embed') || '').trim();
			if (!url) return null;
			return {
				url,
				title: el.getAttribute('data-title') || '',
				downloadUrl: el.getAttribute('data-download-url') || '',
				subtitle: el.getAttribute('data-subtitle') || '동영상'
			};
		}
	},
	{
		id: 'html-embed',
		category: 'media',
		label: 'HTML 문서 카드',
		icon: 'ph:file-html-bold',
		description: '업로드된 .html/.htm 문서를 Gmail 스타일 카드 + PWA 안전 샌드박스 모달로 표시',
		selector: '[data-html-embed]',
		load: () => import('$lib/components/HtmlCard.svelte'),
		prepareTarget: (el) => {
			el.innerHTML = '';
			el.setAttribute('data-media-card-host', 'html');
			return el;
		},
		mapProps: (el) => {
			const url = (el.getAttribute('data-html-embed') || '').trim();
			if (!url) return null;
			return {
				url,
				title: el.getAttribute('data-title') || '',
				downloadUrl: el.getAttribute('data-download-url') || '',
				subtitle: el.getAttribute('data-subtitle') || 'HTML 문서'
			};
		}
	},
	{
		id: 'board-recent',
		category: 'live',
		label: '최신 게시물',
		icon: 'ph:newspaper-bold',
		description: '특정 게시판의 최신 글 목록을 실시간으로 표시',
		selector: '[data-widget="board-recent"]',
		load: () => import('$lib/widgets/BoardRecentWidget.svelte'),
		mapProps: (el) => {
			const slug = (el.getAttribute('data-slug') || 'notice').trim();
			if (!slug) return null;
			const rawLimit = Number(el.getAttribute('data-limit') || '5');
			return {
				slug,
				limit: Number.isFinite(rawLimit) ? Math.max(1, Math.min(20, rawLimit)) : 5,
				title: el.getAttribute('data-title') || '',
				layout: el.getAttribute('data-layout') === 'card' ? 'card' : 'list',
				category: el.getAttribute('data-category') || ''
			};
		}
	},
	{
		id: 'kpi-grid',
		category: 'data',
		label: 'KPI / 현황 숫자 카드',
		icon: 'ph:chart-line-up-bold',
		description: '핵심 지표 2~4개를 반응형 숫자 카드로 표시',
		selector: '[data-widget="kpi-grid"]',
		load: () => import('$lib/widgets/KpiGridWidget.svelte'),
		mapProps: (el) => {
			let items: any[] | undefined = undefined;
			const rawItems = el.getAttribute('data-items');
			if (rawItems) {
				try {
					const parsed = JSON.parse(rawItems);
					if (Array.isArray(parsed)) items = parsed;
				} catch {
					// fallback to default_props
				}
			}
			return {
				title: el.getAttribute('data-title') || '',
				...(items ? { items } : {})
			};
		}
	},
	{
		id: 'tabs',
		category: 'layout',
		label: '탭 / 단계별 매뉴얼',
		icon: 'ph:tabs-bold',
		description: '긴 안내문이나 매뉴얼을 깔끔한 탭 또는 단계별 스텝 UI로 전환',
		selector: '[data-widget="tabs"]',
		load: () => import('$lib/widgets/TabsWidget.svelte'),
		mapProps: (el) => {
			let items: any[] | undefined = undefined;
			const rawItems = el.getAttribute('data-items');
			if (rawItems) {
				try {
					const parsed = JSON.parse(rawItems);
					if (Array.isArray(parsed)) items = parsed;
				} catch {
					// fallback to default_props
				}
			}
			return {
				title: el.getAttribute('data-title') || '',
				mode: el.getAttribute('data-mode') || '',
				...(items ? { items } : {})
			};
		}
	},
	{
		id: 'schedule-upcoming',
		category: 'live',
		label: '다가오는 사내 일정',
		icon: 'ph:calendar-dots-bold',
		description: '향후 사내 일정을 실시간으로 조회해 D-Day 배지와 함께 표시',
		selector: '[data-widget="schedule-upcoming"]',
		load: () => import('$lib/widgets/ScheduleUpcomingWidget.svelte'),
		mapProps: (el) => {
			const rawLimit = Number(el.getAttribute('data-limit') || '5');
			const rawDays = Number(el.getAttribute('data-days') || '30');
			return {
				title: el.getAttribute('data-title') || '',
				limit: Number.isFinite(rawLimit) ? Math.max(1, Math.min(20, rawLimit)) : 5,
				days: Number.isFinite(rawDays) ? Math.max(1, Math.min(365, rawDays)) : 30,
				category: el.getAttribute('data-category') || ''
			};
		}
	},
	{
		id: 'read-confirm',
		category: 'live',
		label: '필독 확인 버튼',
		icon: 'ph:check-square-offset-bold',
		description: '공지·규정 페이지 숙지 확인 버튼 (AuditLog 기록)',
		selector: '[data-widget="read-confirm"]',
		passUser: true,
		load: () => import('$lib/widgets/ReadConfirmWidget.svelte'),
		mapProps: (el) => ({
			key: el.getAttribute('data-key') || '',
			title: el.getAttribute('data-title') || '',
			description: el.getAttribute('data-description') || '',
			buttonText: el.getAttribute('data-button-text') || ''
		})
	},
	{
		id: 'biometric-confirm',
		category: 'live',
		label: '지문인식 필독 서명',
		icon: 'ph:fingerprint-bold',
		description: 'WebAuthn Passkey 지문·생체인증 서명 전용 필독 확인 위젯',
		selector: '[data-widget="biometric-confirm"]',
		passUser: true,
		load: () => import('$lib/widgets/BiometricConfirmWidget.svelte'),
		mapProps: (el) => ({
			key: el.getAttribute('data-key') || '',
			title: el.getAttribute('data-title') || '',
			description: el.getAttribute('data-description') || '',
			buttonText: el.getAttribute('data-button-text') || ''
		})
	},
	{
		id: 'approval',
		category: 'live',
		label: '승인 · 결재 위젯',
		icon: 'ph:stamp-bold',
		description: '페이지 본문 승인·반려·보류 결재 및 결재 의견 이력 (AuditLog 기록)',
		selector: '[data-widget="approval"]',
		passUser: true,
		load: () => import('$lib/widgets/ApprovalWidget.svelte'),
		mapProps: (el) => {
			const rawRank = Number(el.getAttribute('data-approve-rank') || '');
			return {
				key: el.getAttribute('data-key') || '',
				title: el.getAttribute('data-title') || '',
				...(Number.isFinite(rawRank) && rawRank > 0 ? { approveRank: rawRank } : {})
			};
		}
	},
	{
		id: 'reaction',
		category: 'live',
		label: '표정짓기 · 반응 위젯',
		icon: 'ph:smiley-bold',
		description: '네이버 밴드형 8종 표정짓기(좋아요·OK·최고·웃겨요·박수·슬퍼요·화나요·싫어요) 및 반응자 명단',
		selector: '[data-widget="reaction"]',
		passUser: true,
		load: () => import('$lib/widgets/ReactionWidget.svelte'),
		mapProps: (el) => {
			const showDislikeAttr = el.getAttribute('data-show-dislike');
			return {
				key: el.getAttribute('data-key') || '',
				title: el.getAttribute('data-title') || '',
				mode: el.getAttribute('data-mode') || '',
				...(showDislikeAttr !== null ? { showDislike: showDislikeAttr !== 'false' } : {})
			};
		}
	},
	{
		id: 'attendance',
		category: 'live',
		label: '참석 · 신청 여부 위젯',
		icon: 'ph:calendar-check-bold',
		description: '참석/미정/불참 응답 버튼 + 정원 제한 + 응답자 명단',
		selector: '[data-widget="attendance"]',
		passUser: true,
		load: () => import('$lib/widgets/AttendanceWidget.svelte'),
		mapProps: (el) => {
			const rawCap = Number(el.getAttribute('data-max-capacity') || '');
			return {
				key: el.getAttribute('data-key') || '',
				title: el.getAttribute('data-title') || '',
				...(Number.isFinite(rawCap) && rawCap > 0 ? { maxCapacity: rawCap } : {})
			};
		}
	},
	{
		id: 'vote',
		category: 'live',
		label: '간편 투표 위젯',
		icon: 'ph:chart-bar-horizontal-bold',
		description: '찬반·다지선다 실시간 투표 및 득표율 막대그래프',
		selector: '[data-widget="vote"]',
		passUser: true,
		load: () => import('$lib/widgets/VoteWidget.svelte'),
		mapProps: (el) => {
			let options: string[] | undefined = undefined;
			const rawOpts = el.getAttribute('data-options');
			if (rawOpts) {
				try {
					const parsed = JSON.parse(rawOpts);
					if (Array.isArray(parsed)) options = parsed.map(String);
				} catch {
					options = rawOpts.split(',').map((s) => s.trim()).filter(Boolean);
				}
			}
			const multiAttr = el.getAttribute('data-multiple');
			return {
				key: el.getAttribute('data-key') || '',
				title: el.getAttribute('data-title') || '',
				...(options && options.length > 0 ? { options } : {}),
				...(multiAttr !== null ? { multiple: multiAttr === 'true' } : {})
			};
		}
	},
	{
		id: 'rating',
		category: 'live',
		label: '별점 · 평가 위젯',
		icon: 'ph:star-fill',
		description: '1~5점 별점 평가 및 평균 점수·참여 인원 표시',
		selector: '[data-widget="rating"]',
		passUser: true,
		load: () => import('$lib/widgets/RatingWidget.svelte'),
		mapProps: (el) => ({
			key: el.getAttribute('data-key') || '',
			title: el.getAttribute('data-title') || ''
		})
	},
	{
		id: 'bookmark',
		category: 'live',
		label: '북마크 · 스크랩 위젯',
		icon: 'ph:bookmark-simple-bold',
		description: '페이지 북마크/스크랩 토글 및 누적 수 표시',
		selector: '[data-widget="bookmark"]',
		passUser: true,
		load: () => import('$lib/widgets/BookmarkWidget.svelte'),
		mapProps: (el) => ({
			key: el.getAttribute('data-key') || '',
			label: el.getAttribute('data-label') || ''
		})
	},
	{
		id: 'subscribe',
		category: 'live',
		label: '알림 구독 위젯',
		icon: 'ph:bell-bold',
		description: '페이지 업데이트 알림 구독 토글 및 구독자 수 표시',
		selector: '[data-widget="subscribe"]',
		passUser: true,
		load: () => import('$lib/widgets/SubscribeWidget.svelte'),
		mapProps: (el) => ({
			key: el.getAttribute('data-key') || '',
			label: el.getAttribute('data-label') || ''
		})
	},
	{
		id: 'share',
		category: 'live',
		label: '공유하기 위젯',
		icon: 'ph:share-network-bold',
		description: '링크 복사·모바일 네이티브 공유 및 공유 횟수 집계',
		selector: '[data-widget="share"]',
		passUser: true,
		load: () => import('$lib/widgets/ShareWidget.svelte'),
		mapProps: (el) => ({
			key: el.getAttribute('data-key') || '',
			label: el.getAttribute('data-label') || ''
		})
	},
	{
		id: 'report',
		category: 'live',
		label: '신고 접수 위젯',
		icon: 'ph:flag-bold',
		description: '페이지 오류·부적절 내용 신고 접수 및 보안 감사로그 기록',
		selector: '[data-widget="report"]',
		passUser: true,
		load: () => import('$lib/widgets/ReportWidget.svelte'),
		mapProps: (el) => ({
			key: el.getAttribute('data-key') || '',
			label: el.getAttribute('data-label') || ''
		})
	},
	{
		id: 'my-status',
		category: 'live',
		label: '내 현황 대시보드 카드',
		icon: 'ph:user-circle-check-bold',
		description: '로그인 사용자 정보 및 실시간 미확인 공지·지시사항 카운트 표시',
		selector: '[data-widget="my-status"]',
		passUser: true,
		load: () => import('$lib/widgets/MyStatusWidget.svelte'),
		mapProps: (el) => ({
			title: el.getAttribute('data-title') || ''
		})
	},
	{
		id: 'alert-banner',
		category: 'live',
		label: '실시간 긴급공지 배너',
		icon: 'ph:siren-bold',
		description: '발령 중인 사내 긴급 공지가 있을 때만 자동 노출',
		selector: '[data-widget="alert-banner"]',
		load: () => import('$lib/widgets/AlertBannerWidget.svelte'),
		mapProps: (el) => {
			const rawLimit = Number(el.getAttribute('data-limit') || '3');
			const hideAttr = el.getAttribute('data-hide-when-empty');
			return {
				limit: Number.isFinite(rawLimit) ? Math.max(1, Math.min(10, rawLimit)) : 3,
				...(hideAttr !== null ? { hideWhenEmpty: hideAttr !== 'false' } : {})
			};
		}
	},
	{
		id: 'page-toc',
		category: 'layout',
		label: '페이지 자동 목차',
		icon: 'ph:list-bullets-bold',
		description: '본문 H2/H3 제목을 자동 추출해 스무스 스크롤 목차 생성',
		selector: '[data-widget="page-toc"]',
		load: () => import('$lib/widgets/PageTocWidget.svelte'),
		mapProps: (el) => {
			const rawDepth = Number(el.getAttribute('data-max-depth') || '3');
			return {
				title: el.getAttribute('data-title') || '',
				maxDepth: Number.isFinite(rawDepth) ? Math.max(2, Math.min(4, rawDepth)) : 3
			};
		}
	},
	{
		id: 'countdown',
		category: 'data',
		label: '디데이 / 카운트다운',
		icon: 'ph:timer-bold',
		description: '목표 일시까지 남은 일·시·분·초를 실시간 카운트다운',
		selector: '[data-widget="countdown"]',
		load: () => import('$lib/widgets/CountdownWidget.svelte'),
		mapProps: (el) => ({
			title: el.getAttribute('data-title') || '',
			target: el.getAttribute('data-target') || '',
			doneText: el.getAttribute('data-done-text') || '',
			tone: el.getAttribute('data-tone') || ''
		})
	},
	{
		id: 'timeline',
		category: 'layout',
		label: '타임라인 / 진행 단계',
		icon: 'ph:git-commit-bold',
		description: '연혁·진행 단계·마일스톤을 세로 타임라인으로 표시',
		selector: '[data-widget="timeline"]',
		load: () => import('$lib/widgets/TimelineWidget.svelte'),
		mapProps: (el) => {
			let items: any[] | undefined = undefined;
			const rawItems = el.getAttribute('data-items');
			if (rawItems) {
				try {
					const parsed = JSON.parse(rawItems);
					if (Array.isArray(parsed)) items = parsed;
				} catch {
					// fallback to default_props
				}
			}
			return {
				title: el.getAttribute('data-title') || '',
				...(items ? { items } : {})
			};
		}
	},
	{
		id: 'checklist',
		category: 'layout',
		label: '인터랙티브 체크리스트',
		icon: 'ph:list-checks-bold',
		description: '진행률(%) 바 및 브라우저 자동 저장 점검표',
		selector: '[data-widget="checklist"]',
		load: () => import('$lib/widgets/ChecklistWidget.svelte'),
		mapProps: (el) => {
			let items: string[] | undefined = undefined;
			const rawItems = el.getAttribute('data-items');
			if (rawItems) {
				try {
					const parsed = JSON.parse(rawItems);
					if (Array.isArray(parsed)) items = parsed.map(String);
				} catch {
					// fallback to default_props
				}
			}
			return {
				key: el.getAttribute('data-key') || '',
				title: el.getAttribute('data-title') || '',
				...(items ? { items } : {})
			};
		}
	},
	{
		id: 'faq',
		category: 'layout',
		label: '검색형 FAQ 아코디언',
		icon: 'ph:question-bold',
		description: '키워드 필터 검색 + 펼치기/접기 FAQ UI',
		selector: '[data-widget="faq"]',
		load: () => import('$lib/widgets/FaqAccordionWidget.svelte'),
		mapProps: (el) => {
			let items: any[] | undefined = undefined;
			const rawItems = el.getAttribute('data-items');
			if (rawItems) {
				try {
					const parsed = JSON.parse(rawItems);
					if (Array.isArray(parsed)) items = parsed;
				} catch {
					// fallback to default_props
				}
			}
			return {
				title: el.getAttribute('data-title') || '',
				...(items ? { items } : {})
			};
		}
	},
	{
		id: 'link-grid',
		category: 'layout',
		label: '퀵링크 포털 그리드',
		icon: 'ph:squares-four-bold',
		description: '자주 가는 내부/외부 링크를 반응형 카드 그리드로 배치',
		selector: '[data-widget="link-grid"]',
		load: () => import('$lib/widgets/LinkGridWidget.svelte'),
		mapProps: (el) => {
			let items: any[] | undefined = undefined;
			const rawItems = el.getAttribute('data-items');
			if (rawItems) {
				try {
					const parsed = JSON.parse(rawItems);
					if (Array.isArray(parsed)) items = parsed;
				} catch {
					// fallback to default_props
				}
			}
			const rawCols = Number(el.getAttribute('data-cols') || '');
			return {
				title: el.getAttribute('data-title') || '',
				...(Number.isFinite(rawCols) && rawCols > 0 ? { cols: rawCols } : {}),
				...(items ? { items } : {})
			};
		}
	},
	{
		id: 'chart-advanced',
		category: 'data',
		label: '고급 복합 차트 (Chart.js Pro)',
		icon: 'ph:chart-line-bold',
		description: '이중 Y축·복합 차트·그라데이션·목표 기준선·데이터 라벨·레이더·PNG 저장 지원',
		selector: '[data-widget="chart-advanced"]',
		load: () => import('$lib/widgets/AdvancedChartWidget.svelte'),
		mapProps: (el) => {
			let config: any = undefined;
			const rawConfig = el.getAttribute('data-config');
			if (rawConfig) {
				try {
					config = JSON.parse(rawConfig);
				} catch {
					// fallback to preset/default_props
				}
			}
			const rawHeight = Number(el.getAttribute('data-height') || '');
			return {
				preset: el.getAttribute('data-preset') || '',
				title: el.getAttribute('data-title') || '',
				subtitle: el.getAttribute('data-subtitle') || '',
				...(Number.isFinite(rawHeight) && rawHeight > 0 ? { height: rawHeight } : {}),
				...(config ? { config } : {})
			};
		}
	}
]);

export interface WidgetRuntimePolicy {
	engine_id?: string;
	is_builtin?: boolean;
	label?: string;
	category?: string;
	icon?: string;
	description?: string;
	is_active: boolean;
	min_read_rank: number;
	allowed: boolean;
	show_in_editor: boolean;
	default_props?: Record<string, any>;
	html_template?: string;
}

let cachedRuntimePolicies: Record<string, WidgetRuntimePolicy> | null = null;
let cachedRuntimeAt = 0;
let inflightRuntimePromise: Promise<Record<string, WidgetRuntimePolicy>> | null = null;

export function invalidateWidgetRuntimeCache(): void {
	cachedRuntimePolicies = null;
	cachedRuntimeAt = 0;
	inflightRuntimePromise = null;
}

export async function loadWidgetRuntimePolicies(
	force = false
): Promise<Record<string, WidgetRuntimePolicy>> {
	if (typeof window === 'undefined') return {};
	const now = Date.now();
	if (!force && cachedRuntimePolicies && now - cachedRuntimeAt < WIDGET_RUNTIME_CACHE_TTL_MS) {
		return cachedRuntimePolicies;
	}
	if (!force && inflightRuntimePromise) {
		return inflightRuntimePromise;
	}

	inflightRuntimePromise = fastApi<{ policies?: Record<string, WidgetRuntimePolicy> }>(
		'GET',
		'/api/v1/admin/widgets/runtime',
		{},
		{ offline: false }
	)
		.then((data) => {
			const policies = (data?.policies && typeof data.policies === 'object' ? data.policies : {}) as Record<
				string,
				WidgetRuntimePolicy
			>;
			cachedRuntimePolicies = policies;
			cachedRuntimeAt = Date.now();
			return policies;
		})
		.catch(() => cachedRuntimePolicies || {})
		.finally(() => {
			inflightRuntimePromise = null;
		});

	return inflightRuntimePromise;
}

export interface HydrationHandle {
	destroy: () => void;
}

export interface HydrationOptions {
	user?: any;
	onComplete?: () => void;
}

export function buildUserTemplateVars(user: any): Record<string, string | number> {
	if (!user) {
		return {
			user_id: '',
			username: '손님',
			user_name: '손님',
			user_rank: 'Lv.0',
			user_group: ''
		};
	}
	return {
		user_id: user.id ?? '',
		username: user.username || '손님',
		user_name: user.real_name || user.username || '손님',
		user_rank: `Lv.${user.rank_level ?? 0}`,
		user_group: user.primary_group || ''
	};
}

function escapeHtmlAttrValue(val: string): string {
	return val
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

const USER_VAR_REGEX = /\{\{\s*(user_id|username|user_name|user_rank|user_group)\s*\}\}/g;

/**
 * 일반 본문 HTML 및 모든 위젯 data-* 속성 내부의 {{user_name}}, {{username}} 등
 * 로그인 사용자 변수를 안전하게(HTML 이스케이프) 치환합니다.
 */
export function interpolateUserVarsInHtml(html: string, user: any): string {
	if (!html || !html.includes('{{')) return html;
	const vars = buildUserTemplateVars(user);
	return html.replace(USER_VAR_REGEX, (_, key: string) =>
		escapeHtmlAttrValue(String(vars[key] ?? ''))
	);
}

function interpolateUserVarsInValue(val: any, vars: Record<string, string | number>): any {
	if (typeof val === 'string') {
		if (!val.includes('{{')) return val;
		return val.replace(USER_VAR_REGEX, (_, key: string) => String(vars[key] ?? ''));
	}
	if (Array.isArray(val)) {
		return val.map((item) => interpolateUserVarsInValue(item, vars));
	}
	if (val && typeof val === 'object') {
		const next: Record<string, any> = {};
		for (const [k, v] of Object.entries(val)) {
			next[k] = interpolateUserVarsInValue(v, vars);
		}
		return next;
	}
	return val;
}

/**
 * 주어진 DOM 컨테이너 내부에서 등록된 위젯 마커를 탐색하여
 * 백엔드 런타임 정책(is_active · min_read_rank) 검증 후 비동기 지연 로드 + Svelte mount를 수행합니다.
 * 반환된 handle.destroy() 호출 시 진행 중인 로드를 취소하고 마운트된 모든 위젯을 안전하게 unmount합니다.
 */
export function hydrateWidgets(
	container: HTMLElement,
	options?: HydrationOptions
): HydrationHandle {
	let cancelled = false;
	const mountedInstances: any[] = [];

	const run = async () => {
		const defs = getWidgetCatalog();
		const matchedPairs = defs
			.map((def) => ({
				def,
				nodes: Array.from(container.querySelectorAll<HTMLElement>(def.selector))
			}))
			.filter((pair) => pair.nodes.length > 0);

		const allCustomNodes = Array.from(container.querySelectorAll<HTMLElement>('[data-widget]')).filter((el) => {
			const wid = (el.getAttribute('data-widget') || '').trim();
			return Boolean(wid) && !registryMap.has(wid);
		});

		if (matchedPairs.length === 0 && allCustomNodes.length === 0) {
			if (!cancelled) options?.onComplete?.();
			return;
		}

		// 본문에 실제 위젯 마커가 존재할 때만 런타임 정책 1회 조회 (일반 글 네트워크 요청 0)
		const policies = await loadWidgetRuntimePolicies();
		if (cancelled) return;

		const jobs: Promise<void>[] = [];

		// 1) 내장 위젯 하이드레이션
		for (const { def, nodes } of matchedPairs) {
			const policy = policies[def.id];
			if (policy && !policy.allowed) {
				for (const el of nodes) {
					el.innerHTML = '';
					el.style.display = 'none';
				}
				continue;
			}

			const job = def
				.load()
				.then((mod) => {
					if (cancelled) return;
					const Component = mod?.default;
					if (!Component) return;

					const userRank = Number(options?.user?.rank_level ?? 0);
					for (const el of nodes) {
						if (cancelled || !container.contains(el)) continue;
						const instanceMinRank = Number(el.getAttribute('data-min-rank') || '0');
						if (Number.isFinite(instanceMinRank) && instanceMinRank > 0 && userRank < 9 && userRank < instanceMinRank) {
							el.innerHTML = '';
							el.style.display = 'none';
							continue;
						}
						const rawProps = def.mapProps(el);
						if (!rawProps) continue;

						const userVars = buildUserTemplateVars(options?.user);
						const mergedProps = interpolateUserVarsInValue(
							{
								...(policy?.default_props || {}),
								...Object.fromEntries(
									Object.entries(rawProps).filter(([, v]) => v !== undefined && v !== '')
								)
							},
							userVars
						);
						if (def.passUser) {
							mergedProps.user = options?.user ?? null;
						}

						const target = def.prepareTarget ? def.prepareTarget(el) : ((el.innerHTML = ''), el);
						const instance = mount(Component, { target, props: mergedProps });
						mountedInstances.push(instance);
					}
				})
				.catch((err) => {
					console.error(`[WidgetRegistry] 위젯 로드 실패 (${def.id}):`, err);
				});

			jobs.push(job);
		}

		// 2) 관리자 등록 커스텀 위젯 하이드레이션 (기존 엔진 프리셋 + HTML 템플릿)
		if (allCustomNodes.length > 0) {
			const customJob = Promise.all(
				allCustomNodes.map(async (el) => {
					const wid = (el.getAttribute('data-widget') || '').trim();
					const policy = policies[wid];
					const userRank = Number(options?.user?.rank_level ?? 0);
					const instanceMinRank = Number(el.getAttribute('data-min-rank') || '0');
					if (
						!policy ||
						!policy.allowed ||
						(Number.isFinite(instanceMinRank) && instanceMinRank > 0 && userRank < 9 && userRank < instanceMinRank)
					) {
						el.innerHTML = '';
						el.style.display = 'none';
						return;
					}

					const engineId = policy.engine_id || 'html-template';
					const datasetVars: Record<string, any> = {};
					for (const [k, v] of Object.entries(el.dataset)) {
						if (k !== 'widget' && v !== undefined && v !== '') {
							datasetVars[k] = v;
						}
					}

					if (engineId === 'html-template') {
						const mod = await import('$lib/widgets/HtmlTemplateWidget.svelte');
						if (cancelled || !container.contains(el)) return;
						el.innerHTML = '';
						const userVars = buildUserTemplateVars(options?.user);
						const instance = mount(mod.default, {
							target: el,
							props: {
								template: policy.html_template || '',
								vars: { ...userVars, ...(policy.default_props || {}), ...datasetVars }
							}
						});
						mountedInstances.push(instance);
						return;
					}

					const baseDef = registryMap.get(engineId);
					if (!baseDef) return;
					const mod = await baseDef.load();
					if (cancelled || !container.contains(el)) return;

					const mapped = baseDef.mapProps(el) || {};
					const userVars = buildUserTemplateVars(options?.user);
					const mergedProps = interpolateUserVarsInValue(
						{
							...(policy.default_props || {}),
							...Object.fromEntries(
								Object.entries(mapped).filter(([, v]) => v !== undefined && v !== '')
							),
							...datasetVars
						},
						userVars
					);
					if (baseDef.passUser) {
						mergedProps.user = options?.user ?? null;
					}
					const target = baseDef.prepareTarget ? baseDef.prepareTarget(el) : ((el.innerHTML = ''), el);
					const instance = mount(mod.default, { target, props: mergedProps });
					mountedInstances.push(instance);
				})
			).then(() => {});
			jobs.push(customJob);
		}

		await Promise.all(jobs);
		if (!cancelled) {
			options?.onComplete?.();
		}
	};

	void run();

	return {
		destroy() {
			cancelled = true;
			while (mountedInstances.length > 0) {
				const inst = mountedInstances.pop();
				try {
					unmount(inst);
				} catch {
					// ignore
				}
			}
		}
	};
}
