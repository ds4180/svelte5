/**
 * ============================================================================
 * [/v1 랜딩 페이지 정적 링크 · 메타데이터 상수 (landingData.ts)]
 * ============================================================================
 */

export const DAYOFF_TYPE_LABELS: Record<string, string> = {
	ANNUAL: '연차',
	SICK: '병가',
	SPECIAL: '경조사',
	OFFICIAL: '공가'
};

export const MINIAPP_CATEGORY_META: Record<string, { label: string; badge: string }> = {
	INSTRUCTION: { label: '요청·지시', badge: 'bg-rose-100 text-rose-700 border-rose-200' },
	NOTIFICATION: { label: '신고·알림', badge: 'bg-amber-100 text-amber-800 border-amber-200' },
	MESSAGE: { label: '메시지', badge: 'bg-blue-100 text-blue-700 border-blue-200' },
	ALARM: { label: '알람', badge: 'bg-purple-100 text-purple-700 border-purple-200' },
	MEMO: { label: '메모', badge: 'bg-slate-100 text-slate-700 border-slate-200' }
};

export const DRIVER_LINKS = [
	{
		href: '/v1/custom/dispatch',
		title: '전체 배차표',
		desc: '노선별 일일 배차 현황 조회',
		icon: 'solar:bus-bold-duotone',
		badge: '배차'
	},
	{
		href: '/v1/custom/dayoff',
		title: '휴무 · 결근계 신청',
		desc: '선착순 휴무 신청 및 내역 확인',
		icon: 'solar:calendar-mark-bold-duotone',
		badge: '휴무'
	},
	{
		href: '/v1/pages/sgv4',
		title: '202번 노선 시뮬레이션',
		desc: '시간대별 버스 운행 위치 보기',
		icon: 'solar:map-point-wave-bold-duotone',
		badge: '노선도'
	},
	{
		href: '/v1/pages/schedule',
		title: '업무 일정',
		desc: '공지 및 주요 운행 일정 확인',
		icon: 'solar:clock-circle-bold-duotone',
		badge: '일정'
	}
];

export const OFFICE_LINKS = [
	{
		href: '/v1/pages/schedule',
		title: '업무 일정 · 캘린더',
		desc: '사무실·전사 일정 및 결근계 확인',
		icon: 'solar:calendar-bold-duotone',
		badge: '일정'
	},
	{
		href: '/v1/custom/dayoff',
		title: '휴무 · 결근계 신청',
		desc: '휴무 신청 및 승인 현황 조회',
		icon: 'solar:calendar-mark-bold-duotone',
		badge: '휴무'
	},
	{
		href: '/v1/custom/dispatch',
		title: '전체 배차표',
		desc: '노선별 일일 배차 현황 조회',
		icon: 'solar:bus-bold-duotone',
		badge: '배차'
	},
	{
		href: '/v1/admin/dayoff',
		title: '근태 · 휴무 관리',
		desc: '사원 휴무 승인 및 결근 내역 조회',
		icon: 'solar:clipboard-check-bold-duotone',
		badge: '관리'
	}
];

export const ADMIN_LINKS = [
	{
		href: '/v1/admin',
		title: '관리자 관제 센터',
		desc: '전체 시스템 요약 및 승인 현황',
		icon: 'solar:shield-user-bold-duotone',
		badge: '관제'
	},
	{
		href: '/v1/admin/dispatch',
		title: '배차 편성 관리',
		desc: '노선별 기사·차량 배정 및 확정',
		icon: 'solar:bus-bold-duotone',
		badge: '배차'
	},
	{
		href: '/v1/admin/dayoff',
		title: '휴무 · 정원 관리',
		desc: '승인 처리 및 선착순 정원 설정',
		icon: 'solar:calendar-bold-duotone',
		badge: '휴무'
	},
	{
		href: '/v1/admin/observability',
		title: '접속기록 · 감사로그',
		desc: '실시간 세션 및 앱별 변경 이력',
		icon: 'solar:eye-bold-duotone',
		badge: '로그'
	}
];

export const MOCK_FIELD_REQUESTS = [
	{
		id: 'video',
		title: '비디오 확인 요청',
		count: 2,
		unit: '건 대기',
		badge: '블랙박스',
		badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
		cardClass: 'border-rose-200 hover:border-rose-400',
		icon: 'solar:videocamera-record-bold-duotone',
		iconClass: 'text-rose-600',
		href: '/v1/custom/blackbox',
		items: ['202번 1421호 · 접촉 의심 (09:15)', '201번 1108호 · 승객 민원 (어제)']
	},
	{
		id: 'fullbus',
		title: '만차 신고',
		count: 3,
		unit: '건 접수',
		badge: '운행현황',
		badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
		cardClass: 'border-amber-200 hover:border-amber-400',
		icon: 'solar:bus-bold-duotone',
		iconClass: 'text-amber-600',
		href: '/v1/custom/dispatch',
		items: ['202번 제주시청 정류장 (08:20)', '201번 한라병원 앞 (08:05)']
	},
	{
		id: 'lost',
		title: '습득물 신고',
		count: 1,
		unit: '건 보관',
		badge: '유실물',
		badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
		cardClass: 'border-blue-200 hover:border-blue-400',
		icon: 'solar:backpack-bold-duotone',
		iconClass: 'text-blue-600',
		href: '/v1/pages/schedule',
		items: ['1421호 검정 장지갑 (기사 인계 대기)']
	},
	{
		id: 'urgent',
		title: '차량 · 현장 요청',
		count: 1,
		unit: '건 확인',
		badge: '정비/지원',
		badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
		cardClass: 'border-emerald-200 hover:border-emerald-400',
		icon: 'solar:wrench-bold-duotone',
		iconClass: 'text-emerald-600',
		href: '/v1/pages/schedule',
		items: ['1305호 단말기 재부팅 요청']
	}
];

export const MOCK_OFFICE_ATTENDANCE = {
	working_staff: [
		{ id: 1, name: '홍길동', group: '배차팀', rank: '팀장', phone: '010-1234-5678' },
		{ id: 2, name: '김미영', group: '총무팀', rank: '대리', phone: '010-2345-6789' },
		{ id: 3, name: '박철수', group: '정비팀', rank: '과장', phone: '010-3456-7890' },
		{ id: 4, name: '이지은', group: '운수관리팀', rank: '주임', phone: '010-4567-8901' }
	],
	dayoff_staff: [
		{ id: 5, name: '최민수', group: '총무팀', type: '연차', phone: '010-5678-9012' },
		{ id: 6, name: '정하나', group: '배차팀', type: '병가', phone: '010-6789-0123' }
	]
};
