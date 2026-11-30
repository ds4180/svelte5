/**
 * ============================================================================
 * [통합 일정 및 사무실·개인 결근계 연동 API 모듈 (src/lib/api/schedule.ts)]
 * ============================================================================
 */

import { fastApi } from '$lib/api';

const BASE_URL = '/api/v1/schedule';

export type ScheduleCategory = 'PERSONAL' | 'ATTENDANCE' | 'OFFICE' | 'GLOBAL' | 'HOLIDAY';
export type ScheduleDisplayMode = 'bar' | 'background';
export type RecurrenceFreq = 'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';

export interface ScheduleRecurrence {
	freq: RecurrenceFreq | string;
	interval: number;
	byDay: string[];
	byMonthDay: number | null;
	until: string | null;
	count: number | null;
}

export interface SchedulePermissionsDto {
	can_view_personal: boolean;
	can_view_global: boolean;
	can_view_office: boolean;
	can_manage_office: boolean;
	can_view_my_dayoffs: boolean;
	can_view_office_dayoffs: boolean;
	can_use_background_mode: boolean;
	readable_categories: ScheduleCategory[];
	writable_categories: ScheduleCategory[];
}

export interface ScheduleEventDto {
	id: string | number;
	schedule_id?: number;
	dayoff_id?: number;
	source: 'SCHEDULE' | 'DAYOFF';
	user_id: number;
	owner_name?: string | null;
	staff_name?: string | null;
	primary_group?: string | null;
	is_mine?: boolean;
	is_office_staff?: boolean;
	title: string;
	content?: string | null;
	category: ScheduleCategory | 'DAYOFF' | string;
	scope: 'PERSONAL' | 'OFFICE' | 'GLOBAL' | string;
	color?: string | null;
	start_at?: string;
	end_at?: string;
	date: string;
	endDate?: string | null;
	days_count?: number;
	time?: string;
	is_all_day?: boolean;
	display_mode?: ScheduleDisplayMode | string;
	importance?: number;
	is_dday?: boolean;
	is_holiday?: boolean;
	dayoff_type?: string;
	dayoff_status?: string;
	recurrence?: Partial<ScheduleRecurrence> | null;
}

export interface ScheduleListResponse {
	events: ScheduleEventDto[];
	schedules: ScheduleEventDto[];
	my_dayoffs: ScheduleEventDto[];
	office_dayoffs: ScheduleEventDto[];
	user_rank: number;
	permissions?: SchedulePermissionsDto;
	can_manage_office: boolean;
	start_date: string;
	end_date: string;
}

export interface ScheduleWritePayload {
	title: string;
	content: string | null;
	category: ScheduleCategory;
	color: string;
	start_at: string;
	end_at: string;
	is_all_day: boolean;
	display_mode: ScheduleDisplayMode;
	importance: number;
	is_dday: boolean;
	recurrence: ScheduleRecurrence;
}

export const getSchedules = <T = ScheduleListResponse>(
	params: {
		year?: number;
		month?: number;
		start_date?: string;
		end_date?: string;
	} = {}
) => {
	const clean: Record<string, any> = {};
	for (const [k, v] of Object.entries(params)) {
		if (v !== undefined && v !== null && v !== '') clean[k] = v;
	}
	return fastApi<T>('GET', BASE_URL, clean);
};

export const createSchedule = <T = { message: string; id: number }>(data: ScheduleWritePayload) =>
	fastApi<T>('POST', BASE_URL, data);

export const updateSchedule = <T = { message: string; id: number }>(
	scheduleId: number | string,
	data: Partial<ScheduleWritePayload>
) => fastApi<T>('PATCH', `${BASE_URL}/${scheduleId}`, data);

export const deleteSchedule = <T = { message: string; id: number }>(scheduleId: number | string) =>
	fastApi<T>('DELETE', `${BASE_URL}/${scheduleId}`);
