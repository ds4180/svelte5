export interface PushSubItem {
	id: number;
	user_id: number;
	username?: string;
	real_name?: string;
	primary_group?: string;
	browser_type?: string;
	browser_icon?: string;
	badge_color?: string;
	endpoint: string;
	endpoint_preview?: string;
}

export interface PushFailedDetail {
	sub_id: number | null;
	user_id: number | null;
	user_label: string;
	status_code: number | null;
	cleaned: boolean;
	still_registered: boolean;
	error: string;
}

export interface PushTaskResult {
	total: number;
	sent: number;
	failed: number;
	cleaned: number;
	status_summary: Record<string, number>;
	failed_sub_ids: number[];
	retryable_failed_count: number;
	failed_details: PushFailedDetail[];
}

export interface PushTaskItem {
	id: number;
	status: string;
	delivery_status: string;
	priority: number;
	progress_pct: number;
	retry_count: number;
	max_retries: number;
	worker_id: string | null;
	mode: string;
	title: string;
	body: string;
	url: string;
	retry_of_task_id: number | null;
	retry_scope: string | null;
	is_test: boolean;
	payload: Record<string, any>;
	result: PushTaskResult;
	error_message: string | null;
	created_at: string | null;
	started_at: string | null;
	completed_at: string | null;
}

export interface PushTaskSummary {
	total: number;
	pending_count: number;
	running_count: number;
	all_sent_count: number;
	partial_failed_count: number;
	all_failed_count: number;
	sent_24h: number;
	failed_24h: number;
	cleaned_24h: number;
}

export type QueueFilter = 'all' | 'active' | 'all_sent' | 'partial_failed' | 'all_failed';

export interface PushBroadcastData {
	title: string;
	body: string;
	url: string;
}

export const DOMAIN_PUSH_OPTION_ITEMS = [
	{
		key: 'dispatch_confirmed',
		title: '배차 확정 알림 (운전원)',
		desc: '/v1/admin/dispatch에서 배차 확정(CONFIRMED) 저장 시 배정된 운전원에게 노선 확정 푸시를 발송합니다.'
	},
	{
		key: 'dayoff_request',
		title: '휴무·결근계 승인 요청 알림 (관리자)',
		desc: '허가제(APPROVAL) 대상자가 휴무를 신청하면 휴무 관리 권한자에게 즉시 푸시를 발송합니다.'
	},
	{
		key: 'dayoff_result',
		title: '휴무 승인·반려 결과 알림 (신청자)',
		desc: '관리자가 휴무 신청을 승인(APPROVED) 또는 반려(REJECTED) 처리하면 신청 사원에게 결과를 발송합니다.'
	},
	{
		key: 'blackbox_request',
		title: '블랙박스 확인·교체 요청 알림 (사무실)',
		desc: '운전원이 블랙박스 영상 확인/교체 요청을 접수하면 담당 사무실/관리자 직원에게 푸시를 발송합니다.'
	},
	{
		key: 'alert_instruction',
		title: '지시·긴급공지(L3 이상) 웹 푸시 기본값',
		desc: '전역 기본값입니다. /v1/admin/alerts에서 별도 지정이 없는 L3 이상 지시(INSTRUCTION)·중요공지(URGENT_NOTICE)에 적용되며, /v1/admin/alerts의 알림별 체크 설정이 항상 우선합니다.'
	},
	{
		key: 'survey_request',
		title: '현장 조사·설문 요청 및 미제출 독촉 알림 (사원)',
		desc: '/v1/admin/survey에서 조사를 배포하거나 미제출자를 독촉할 때 대상 사원에게 Web Push를 발송합니다.'
	}
];
