/**
 * ============================================================================
 * [페이지 하단 고정 Footer 템플릿 3종 정의 (src/lib/config/pageFooterTemplates.ts)]
 * ============================================================================
 * - 에디터 자유 작성 시 반응형 깨짐을 방지하기 위해 검증된 반응형 레이아웃 3종을 고정 제공합니다.
 * - 페이지별 options(JSONB) 값과 {{키}} 치환으로 연동되며, 미사용 속성은 하단 메타 배지로 표시됩니다.
 */

export type FooterTemplateId =
	| 'corporate'
	| 'corporate_light'
	| 'signature'
	| 'notice'
	| 'minimal'
	| 'impact';

export interface FooterTemplateFieldHint {
	key: string;
	placeholder: string;
}

export interface FooterTemplateMeta {
	id: FooterTemplateId;
	label: string;
	description: string;
	fields: FooterTemplateFieldHint[];
}

export const PAGE_FOOTER_TEMPLATES: FooterTemplateMeta[] = [
	{
		id: 'corporate',
		label: '1. 기업 공식 다크형 (브랜드 · 사업자 · 연락처)',
		description: '다크 네이비 기업 공식 푸터 — 상단 브랜드·대표번호 + 중단 사업자/주소/지원 3단 + 하단 저작권 (모바일 1열 · PC 3열)',
		fields: [
			{ key: '회사명', placeholder: '예: (주)제주여객' },
			{ key: '담당부서', placeholder: '예: 안전운행관리팀' },
			{ key: '안내문구', placeholder: '예: 안전하고 신뢰받는 대중교통 서비스를 제공합니다.' },
			{ key: '대표자', placeholder: '예: 홍길동' },
			{ key: '사업자번호', placeholder: '예: 000-00-00000' },
			{ key: '주소', placeholder: '예: 제주특별자치도 제주시 연삼로 000' },
			{ key: '연락처', placeholder: '예: 064-000-0000' },
			{ key: '이메일', placeholder: '예: support@company.co.kr' },
			{ key: '운영시간', placeholder: '예: 평일 09:00 ~ 18:00' },
			{ key: '홈페이지', placeholder: '예: https://www.company.co.kr' },
			{ key: '저작권', placeholder: '예: © 2026 제주여객 All rights reserved.' }
		]
	},
	{
		id: 'corporate_light',
		label: '2. 기업 공식 라이트형 (로고 · 옅은 배경 · 사업자)',
		description: '옅은 배경의 기업 공식 푸터 — 회사 로고 이미지 + 브랜드·대표번호 + 사업자/지원 3단 + 하단 저작권 (모바일 1열 · PC 3열)',
		fields: [
			{ key: '로고URL', placeholder: '예: /icons/icon-192.png 또는 https://...' },
			{ key: '회사명', placeholder: '예: (주)제주여객' },
			{ key: '담당부서', placeholder: '예: 안전운행관리팀' },
			{ key: '안내문구', placeholder: '예: 안전하고 신뢰받는 대중교통 서비스를 제공합니다.' },
			{ key: '대표자', placeholder: '예: 홍길동' },
			{ key: '사업자번호', placeholder: '예: 000-00-00000' },
			{ key: '주소', placeholder: '예: 제주특별자치도 제주시 연삼로 000' },
			{ key: '연락처', placeholder: '예: 064-000-0000' },
			{ key: '이메일', placeholder: '예: support@company.co.kr' },
			{ key: '운영시간', placeholder: '예: 평일 09:00 ~ 18:00' },
			{ key: '홈페이지', placeholder: '예: https://www.company.co.kr' },
			{ key: '저작권', placeholder: '예: © 2026 제주여객 All rights reserved.' }
		]
	},
	{
		id: 'notice',
		label: '3. 공식 문서·공지 카드형 (헤더 · 3열 컬러 카드)',
		description: '문서 확인 헤더 + 발행/문의/시행 3열 컬러 포인트 카드 + 하단 안내문구 (모바일 1열 · 태블릿 2열 · PC 3열)',
		fields: [
			{ key: '문서제목', placeholder: '예: 사내 공식 안내문' },
			{ key: '발행부서', placeholder: '예: 총무인사팀' },
			{ key: '담당자', placeholder: '예: 홍길동 팀장' },
			{ key: '연락처', placeholder: '예: 내선 102 / 064-000-0000' },
			{ key: '문의안내', placeholder: '예: 업무시간 내 유선 및 메신저 문의' },
			{ key: '시행일', placeholder: '예: 2026-12-10' },
			{ key: '문서번호', placeholder: '예: 제2026-12호' },
			{ key: '안내문구', placeholder: '예: 본 문서는 사내 임직원 열람용이며 외부 유출을 금합니다.' }
		]
	},
	{
		id: 'signature',
		label: '4. 시그니처 에디토리얼형 (로고 · 대형 브랜드 · 정보 표)',
		description: '여백 중심의 고급 기업 푸터 — 로고·대형 사명·슬로건 + 대표번호 강조 + 헤어라인 정보 표 + 워터마크 (모바일 1열 · 태블릿 2열 · PC 4열)',
		fields: [
			{ key: '로고URL', placeholder: '예: /icons/icon-192.png 또는 https://...' },
			{ key: '회사명', placeholder: '예: (주)제주여객' },
			{ key: '영문명', placeholder: '예: JEJU TRANSIT' },
			{ key: '슬로건', placeholder: '예: 시민의 하루를 안전하게 잇습니다.' },
			{ key: '대표자', placeholder: '예: 홍길동' },
			{ key: '사업자번호', placeholder: '예: 000-00-00000' },
			{ key: '주소', placeholder: '예: 제주특별자치도 제주시 연삼로 000' },
			{ key: '연락처', placeholder: '예: 064-000-0000' },
			{ key: '팩스', placeholder: '예: 064-000-0001' },
			{ key: '이메일', placeholder: '예: support@company.co.kr' },
			{ key: '담당부서', placeholder: '예: 경영지원팀' },
			{ key: '운영시간', placeholder: '예: 평일 09:00 ~ 18:00 (주말·공휴일 휴무)' },
			{ key: '홈페이지', placeholder: '예: https://www.company.co.kr' },
			{ key: '저작권', placeholder: '예: © 2026 JEJU TRANSIT. All rights reserved.' }
		]
	},
	{
		id: 'minimal',
		label: '5. 모던 심플 바형 (브랜드 칩 · 연락처)',
		description: '아이콘 배지 + 기관·부서·주소 요약 + 연락처 알약 배지 (모바일 상하 · PC 좌우)',
		fields: [
			{ key: '기관명', placeholder: '예: 제주여객 통합관제' },
			{ key: '부서', placeholder: '예: 운수관리팀' },
			{ key: '주소', placeholder: '예: 제주시 연삼로 000' },
			{ key: '연락처', placeholder: '예: 064-000-0000' },
			{ key: '비고', placeholder: '예: 대외비 · 무단 배포 금지' }
		]
	},
	{
		id: 'impact',
		label: '6. 임팩트 브랜드형 (컬러 CTA 밴드 · 대형 타이포 · 테마색)',
		description: '강렬한 브랜드 컬러 CTA 밴드(헤드라인 · 전화걸기 · 홈페이지) + 다크 정보 영역 + 액센트 라인. 테마: blue / emerald / rose / amber / violet (또는 파랑·초록·빨강·주황·보라)',
		fields: [
			{ key: '테마', placeholder: '예: blue (emerald / rose / amber / violet)' },
			{ key: '로고URL', placeholder: '예: /icons/icon-192.png 또는 https://...' },
			{ key: '회사명', placeholder: '예: (주)제주여객' },
			{ key: '영문명', placeholder: '예: JEJU TRANSIT' },
			{ key: '헤드라인', placeholder: '예: 제주의 모든 길, 우리가 함께 달립니다.' },
			{ key: '서브문구', placeholder: '예: 운행 · 배차 · 안전 관련 문의는 언제든 연락주세요.' },
			{ key: '연락처', placeholder: '예: 064-000-0000' },
			{ key: '이메일', placeholder: '예: support@company.co.kr' },
			{ key: '운영시간', placeholder: '예: 평일 09:00 ~ 18:00' },
			{ key: '주소', placeholder: '예: 제주특별자치도 제주시 연삼로 000' },
			{ key: '대표자', placeholder: '예: 홍길동' },
			{ key: '사업자번호', placeholder: '예: 000-00-00000' },
			{ key: '홈페이지', placeholder: '예: https://www.company.co.kr' },
			{ key: '저작권', placeholder: '예: © 2026 JEJU TRANSIT. All rights reserved.' }
		]
	}
];

const TEMPLATE_ID_SET = new Set<string>(PAGE_FOOTER_TEMPLATES.map((t) => t.id));

export function isFooterTemplateId(value: unknown): value is FooterTemplateId {
	return typeof value === 'string' && TEMPLATE_ID_SET.has(value);
}

export function getFooterTemplateMeta(id: unknown): FooterTemplateMeta | null {
	if (!isFooterTemplateId(id)) return null;
	return PAGE_FOOTER_TEMPLATES.find((t) => t.id === id) || null;
}

export interface PageCustomOption {
	key: string;
	value: string;
}

/**
 * 저장된 page.options(JSONB)에서 푸터 템플릿·레거시 슬러그·커스텀 속성 목록을 정규화해 추출
 */
export function parsePageFooterOptions(rawOpts: Record<string, any> | null | undefined): {
	footerTemplate: string;
	footerSlug: string;
	customOptions: PageCustomOption[];
} {
	const opts = rawOpts && typeof rawOpts === 'object' ? rawOpts : {};
	const footerTemplate = isFooterTemplateId(opts.footer_template) ? opts.footer_template : '';
	const footerSlug = typeof opts.footer_slug === 'string' ? opts.footer_slug : '';
	const customOptions = Object.entries(opts)
		.filter(([k]) => k !== 'footer_slug' && k !== 'footer_template')
		.map(([key, v]) => ({ key, value: v === null || v === undefined ? '' : String(v) }));
	return { footerTemplate, footerSlug, customOptions };
}

/**
 * 편집 폼의 푸터 템플릿·커스텀 속성 배열을 저장용 options(JSONB) 객체로 직렬화
 */
export function buildPageFooterOptions(params: {
	footerTemplate?: string;
	footerSlug?: string;
	customOptions?: PageCustomOption[];
}): Record<string, any> {
	const out: Record<string, any> = {};
	if (params.footerTemplate && isFooterTemplateId(params.footerTemplate)) {
		out.footer_template = params.footerTemplate;
	} else if (params.footerSlug?.trim()) {
		out.footer_slug = params.footerSlug.trim();
	}
	for (const item of params.customOptions || []) {
		const k = (item.key || '').trim();
		if (k && k !== 'footer_slug' && k !== 'footer_template') {
			out[k] = item.value;
		}
	}
	return out;
}

/**
 * 선택한 푸터 템플릿의 권장 치환 키 중 누락된 항목만 기존 배열에 추가
 */
export function fillTemplateOptionFields(
	templateId: string,
	list: PageCustomOption[]
): PageCustomOption[] {
	const meta = getFooterTemplateMeta(templateId);
	if (!meta) return list;
	const existing = new Set(list.map((item) => (item.key || '').trim()).filter(Boolean));
	const next = [...list];
	for (const field of meta.fields) {
		if (!existing.has(field.key)) {
			next.push({ key: field.key, value: '' });
		}
	}
	return next;
}
