/**
 * ============================================================================
 * [위젯 · 서비스앱 프론트엔드 공통 설정 및 동적 폼 스키마 (src/lib/config/widgets.ts)]
 * ============================================================================
 * - 캐시 TTL, 기본 신고 사유, 투표 기본 선택지, 위젯 삽입 모달의 동적 폼 스키마를
 *   단일 진실원(SSOT)으로 관리합니다.
 */

export const WIDGET_RUNTIME_CACHE_TTL_MS = 30_000;
export const DEFAULT_APPROVE_MIN_RANK = 4;
export const DEFAULT_VOTE_OPTIONS = ['찬성', '반대', '보류'];
export const DEFAULT_REPORT_REASONS = [
	'내용 오류 / 수정 요청',
	'부적절한 내용 / 비방',
	'개인정보·기밀 노출',
	'링크·파일 깨짐 / 스팸',
	'기타'
];

export interface ReactionEmojiOption {
	id: string;
	emoji: string;
	label: string;
	activeClass: string;
}

/** 네이버 밴드형 8종 표정짓기 목록 (SSOT: ReactionEngine + ReactionWidget 공용) */
export const REACTION_EMOJIS: ReactionEmojiOption[] = [
	{ id: 'like', emoji: '👍', label: '좋아요', activeClass: 'border-blue-500 bg-blue-50 text-blue-700' },
	{ id: 'ok', emoji: '👌', label: 'OK', activeClass: 'border-emerald-500 bg-emerald-50 text-emerald-700' },
	{ id: 'love', emoji: '❤️', label: '최고예요', activeClass: 'border-rose-500 bg-rose-50 text-rose-700' },
	{ id: 'haha', emoji: '😂', label: '웃겨요', activeClass: 'border-amber-500 bg-amber-50 text-amber-700' },
	{ id: 'clap', emoji: '👏', label: '박수', activeClass: 'border-violet-500 bg-violet-50 text-violet-700' },
	{ id: 'sad', emoji: '😢', label: '슬퍼요', activeClass: 'border-sky-500 bg-sky-50 text-sky-700' },
	{ id: 'angry', emoji: '😠', label: '화나요', activeClass: 'border-orange-500 bg-orange-50 text-orange-700' },
	{ id: 'dislike', emoji: '👎', label: '싫어요', activeClass: 'border-slate-600 bg-slate-100 text-slate-800' }
];

export const EXCLUDED_NON_DATA_WIDGETS = new Set([
	'chart',
	'slider',
	'pdf-embed',
	'video-embed',
	'html-embed'
]);

export const WIDGET_CATEGORY_LABELS: Record<string, string> = {
	all: '전체',
	live: '실시간',
	data: '데이터·차트',
	layout: '레이아웃'
};

export const ENGINES_WITHOUT_TITLE = new Set([
	'alert-banner',
	'bookmark',
	'subscribe',
	'share',
	'report'
]);

export const JSON_ITEMS_ENGINES = new Set([
	'kpi-grid',
	'tabs',
	'timeline',
	'checklist',
	'faq',
	'link-grid'
]);

export interface WidgetFormFieldSpec {
	key: string;
	label: string;
	type: 'text' | 'number' | 'select';
	placeholder?: string;
	min?: number;
	max?: number;
	mono?: boolean;
	fullWidth?: boolean;
	options?: Array<{ value: string; label: string }>;
}

/**
 * 엔진별 에디터 삽입 모달(WidgetInsertModal) 동적 폼 스키마 (SSOT)
 * 신규 위젯 추가 시 모달 컴포넌트 템플릿 수정 없이 이 스키마에만 선언합니다.
 */
export const WIDGET_FORM_SCHEMAS: Record<string, WidgetFormFieldSpec[]> = {
	'board-recent': [
		{ key: 'slug', label: '게시판 슬러그', type: 'text', placeholder: 'notice 또는 free' },
		{ key: 'limit', label: '표시 건수 (1~20)', type: 'number', min: 1, max: 20 },
		{
			key: 'layout',
			label: '레이아웃',
			type: 'select',
			options: [
				{ value: 'list', label: '목록형 (list)' },
				{ value: 'card', label: '카드형 (card)' }
			]
		},
		{ key: 'category', label: '카테고리 필터 (선택)', type: 'text', placeholder: '비워두면 전체' }
	],
	'schedule-upcoming': [
		{ key: 'limit', label: '표시 건수', type: 'number', min: 1, max: 20 },
		{ key: 'days', label: '조회 기간(일)', type: 'number', min: 1, max: 365 },
		{ key: 'category', label: '카테고리', type: 'text', placeholder: 'ALL' }
	],
	'read-confirm': [
		{ key: 'key', label: '고유 확인 키 (data-key)', type: 'text', placeholder: '비워두면 페이지 경로 자동 생성', mono: true },
		{ key: 'button-text', label: '버튼 문구', type: 'text' },
		{ key: 'description', label: '안내 설명', type: 'text', fullWidth: true }
	],
	'biometric-confirm': [
		{ key: 'key', label: '고유 확인 키 (data-key)', type: 'text', placeholder: '비워두면 페이지 경로 자동 생성', mono: true },
		{ key: 'button-text', label: '버튼 문구', type: 'text' },
		{ key: 'description', label: '안내 설명', type: 'text', fullWidth: true }
	],
	approval: [
		{ key: 'key', label: '고유 결재 키 (data-key)', type: 'text', placeholder: '비워두면 페이지 경로 자동 생성', mono: true },
		{
			key: 'approve-rank',
			label: '결재 가능 최소 랭크 (표시용 · 서버 정책 기준 검증)',
			type: 'select',
			options: [
				{ value: '1', label: 'Lv.1 이상 (전체 회원)' },
				{ value: '4', label: 'Lv.4 이상 (중간 관리자 · 권장)' },
				{ value: '8', label: 'Lv.8 이상 (운영 관리자)' },
				{ value: '9', label: 'Lv.9 (최고 관리자 전용)' }
			]
		}
	],
	reaction: [
		{ key: 'key', label: '고유 반응 키 (data-key)', type: 'text', placeholder: '비워두면 페이지 경로 자동 생성', mono: true },
		{
			key: 'mode',
			label: '표시 모드',
			type: 'select',
			options: [
				{ value: 'emoji', label: '표정짓기 8종 (밴드형 · 권장)' },
				{ value: 'basic', label: '기본 좋아요/싫어요 2종' }
			]
		},
		{
			key: 'show-dislike',
			label: '싫어요 표정 포함',
			type: 'select',
			options: [
				{ value: 'true', label: '표시' },
				{ value: 'false', label: '숨김' }
			]
		}
	],
	attendance: [
		{ key: 'key', label: '고유 행사 키 (data-key)', type: 'text', placeholder: '비워두면 페이지 경로 자동 생성', mono: true },
		{ key: 'max-capacity', label: '참석 정원 (0 = 무제한)', type: 'number', min: 0 }
	],
	vote: [
		{ key: 'key', label: '고유 투표 키 (data-key)', type: 'text', placeholder: '비워두면 페이지 경로 자동 생성', mono: true },
		{
			key: 'multiple',
			label: '복수 선택 허용',
			type: 'select',
			options: [
				{ value: 'false', label: '단일 선택 (1인 1표)' },
				{ value: 'true', label: '복수 선택 허용' }
			]
		},
		{ key: 'options', label: '투표 선택지 (쉼표 구분)', type: 'text', placeholder: '예: 찬성, 반대, 보류', fullWidth: true }
	],
	rating: [
		{ key: 'key', label: '고유 평가 키 (data-key)', type: 'text', placeholder: '비워두면 페이지 경로 자동 생성', mono: true, fullWidth: true }
	],
	bookmark: [
		{ key: 'key', label: '고유 키 (data-key)', type: 'text', placeholder: '비워두면 페이지 경로 자동 생성', mono: true },
		{ key: 'label', label: '버튼 문구 (data-label)', type: 'text' }
	],
	subscribe: [
		{ key: 'key', label: '고유 키 (data-key)', type: 'text', placeholder: '비워두면 페이지 경로 자동 생성', mono: true },
		{ key: 'label', label: '버튼 문구 (data-label)', type: 'text' }
	],
	share: [
		{ key: 'key', label: '고유 키 (data-key)', type: 'text', placeholder: '비워두면 페이지 경로 자동 생성', mono: true },
		{ key: 'label', label: '버튼 문구 (data-label)', type: 'text' }
	],
	report: [
		{ key: 'key', label: '고유 키 (data-key)', type: 'text', placeholder: '비워두면 페이지 경로 자동 생성', mono: true },
		{ key: 'label', label: '버튼 문구 (data-label)', type: 'text' }
	],
	countdown: [
		{ key: 'target', label: '목표 일시 (ISO)', type: 'text', placeholder: '2026-12-31T18:00:00+09:00', mono: true },
		{
			key: 'tone',
			label: '색상 톤',
			type: 'select',
			options: [
				{ value: 'blue', label: '블루 (blue)' },
				{ value: 'emerald', label: '에메랄드 (emerald)' },
				{ value: 'amber', label: '앰버 (amber)' },
				{ value: 'rose', label: '로즈 (rose)' }
			]
		},
		{ key: 'done-text', label: '마감 완료 문구', type: 'text', fullWidth: true }
	],
	'alert-banner': [
		{ key: 'limit', label: '최대 노출 건수', type: 'number', min: 1, max: 10 },
		{
			key: 'hide-when-empty',
			label: '공지 없을 때',
			type: 'select',
			options: [
				{ value: 'true', label: '자동 숨김' },
				{ value: 'false', label: '안내 문구 표시' }
			]
		}
	],
	'page-toc': [
		{
			key: 'max-depth',
			label: '탐색 헤딩 깊이',
			type: 'select',
			fullWidth: true,
			options: [
				{ value: '2', label: 'H2만 표시' },
				{ value: '3', label: 'H2 + H3 표시 (권장)' },
				{ value: '4', label: 'H2 + H3 + H4 표시' }
			]
		}
	],
	'chart-advanced': [
		{
			key: 'preset',
			label: '기본 예제 프리셋',
			type: 'select',
			options: [
				{ value: 'basic-bar', label: '기본 막대 차트 (basic-bar)' },
				{ value: 'horizontal-bar', label: '가로 막대 순위 차트 (horizontal-bar)' },
				{ value: 'basic-doughnut', label: '도넛 비율 차트 (basic-doughnut)' },
				{ value: 'stacked-area', label: '누적 비교 막대 차트 (stacked-area)' },
				{ value: 'dual-axis-ops', label: '이중 Y축 복합 차트 (dual-axis-ops)' },
				{ value: 'radar-quality', label: '다차원 비교 레이더 차트 (radar-quality)' }
			]
		},
		{ key: 'height', label: '차트 높이 (px)', type: 'number', min: 240, max: 600 },
		{ key: 'subtitle', label: '부제목 (data-subtitle)', type: 'text', fullWidth: true }
	],
	tabs: [
		{
			key: 'mode',
			label: '표시 모드',
			type: 'select',
			fullWidth: true,
			options: [
				{ value: 'tabs', label: '일반 탭 (tabs)' },
				{ value: 'steps', label: '단계별 스텝 (steps)' }
			]
		}
	],
	checklist: [
		{ key: 'key', label: '저장 키 (data-key)', type: 'text', mono: true, fullWidth: true }
	],
	'link-grid': [
		{
			key: 'cols',
			label: '그리드 열 수',
			type: 'select',
			fullWidth: true,
			options: [
				{ value: '2', label: '2열' },
				{ value: '3', label: '3열 (권장)' },
				{ value: '4', label: '4열' }
			]
		}
	]
};
