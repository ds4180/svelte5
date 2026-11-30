/**
 * ============================================================================
 * [통합 일정 관리 비즈니스 서비스 레이어 (src/lib/services/scheduleService.ts)]
 * ============================================================================
 * 💡 역할:
 * - 백엔드 `schedule_policy.py`와 1:1 대응하는 등급별 조회·작성 권한(SSOT) 해석
 * - 캘린더 이벤트 필터링/변환, 작년 동월 중요 일정 추출, 일정 등록/수정 폼 생성·검증·저장
 * - `/v1/pages/schedule/+page.svelte` UI 컴포넌트에서 비즈니스 로직을 완전 분리합니다.
 *
 * 📌 등급별 정책 기준:
 * - HOLIDAY    (공휴일)     : 조회 Lv.0+ / 작성 Lv.3+
 * - PERSONAL   (개인 일정)  : 조회 Lv.1+ / 작성 Lv.1+
 * - ATTENDANCE (근태 기록)  : 조회 Lv.1+ / 작성 Lv.1+
 * - GLOBAL     (전사 공지)  : 조회 Lv.1+ / 작성 Lv.3+
 * - OFFICE     (사무실 일정): 조회 Lv.3+ / 작성 Lv.3+
 */

import * as scheduleApi from '$lib/api/schedule';
import type {
	ScheduleCategory,
	ScheduleDisplayMode,
	ScheduleEventDto,
	SchedulePermissionsDto,
	ScheduleRecurrence,
	ScheduleWritePayload
} from '$lib/api/schedule';
import type { CalendarEvent } from '$lib/components/Calendar.svelte';
import { toLocalISOString } from '$lib/utils';

export const MIN_PERSONAL_RANK = 1;
export const MIN_OFFICE_RANK = 3;

export interface SchedulePermissions {
	canViewPersonal: boolean;
	canViewGlobal: boolean;
	canViewOffice: boolean;
	canManageOffice: boolean;
	canViewMyDayoffs: boolean;
	canViewOfficeDayoffs: boolean;
	canUseBackgroundMode: boolean;
	writableCategories: ScheduleCategory[];
}

export interface ScheduleFilterState {
	showPersonal: boolean;
	showOffice: boolean;
	showGlobal: boolean;
}

export interface ScheduleFormState {
	title: string;
	color: string;
	content: string;
	start_at: string;
	end_at: string;
	is_all_day: boolean;
	display_mode: ScheduleDisplayMode;
	is_dday: boolean;
	importance: number;
	category: ScheduleCategory;
	recurrence: ScheduleRecurrence;
}

export interface ScheduleWorkspaceData {
	events: ScheduleEventDto[];
	schedules: ScheduleEventDto[];
	myDayoffs: ScheduleEventDto[];
	officeDayoffs: ScheduleEventDto[];
	userRank: number;
	permissions: SchedulePermissions;
	lastYearImportantSchedules: ScheduleEventDto[];
}

export const SCHEDULE_CATEGORY_META: Record<
	string,
	{ type: CalendarEvent['type']; badge: string; label: string; minWriteRank: number }
> = {
	HOLIDAY: { type: 'HOLIDAY', badge: '공휴일', label: '🚩 공휴일 설정', minWriteRank: MIN_OFFICE_RANK },
	GLOBAL: { type: 'PRIMARY', badge: '전사공지', label: '📢 전사 공지', minWriteRank: MIN_OFFICE_RANK },
	OFFICE: { type: 'INFO', badge: '사무실', label: '🏢 사무실 일정', minWriteRank: MIN_OFFICE_RANK },
	DAYOFF: { type: 'WARNING', badge: '결근계', label: '결근계', minWriteRank: MIN_PERSONAL_RANK },
	ATTENDANCE: { type: 'INFO', badge: '근태', label: '💼 근태 기록', minWriteRank: MIN_PERSONAL_RANK },
	PERSONAL: { type: 'SUCCESS', badge: '개인', label: '🙋 개인 일정', minWriteRank: MIN_PERSONAL_RANK }
};

export const SCHEDULE_FORM_CATEGORY_ORDER: ScheduleCategory[] = [
	'PERSONAL',
	'ATTENDANCE',
	'OFFICE',
	'GLOBAL',
	'HOLIDAY'
];

export function createDefaultRecurrence(): ScheduleRecurrence {
	return {
		freq: 'NONE',
		interval: 1,
		byDay: [],
		byMonthDay: null,
		until: null,
		count: null
	};
}

/**
 * 사용자 랭크 및 서버 응답 권한 스냅샷으로부터 정규화된 권한 객체를 산출합니다.
 */
export function resolveSchedulePermissions(
	rank: number,
	serverPermissions?: SchedulePermissionsDto | null
): SchedulePermissions {
	const safeRank = Number.isFinite(rank) ? rank : 0;
	if (serverPermissions) {
		return {
			canViewPersonal: Boolean(serverPermissions.can_view_personal),
			canViewGlobal: Boolean(serverPermissions.can_view_global),
			canViewOffice: Boolean(serverPermissions.can_view_office),
			canManageOffice: Boolean(serverPermissions.can_manage_office),
			canViewMyDayoffs: Boolean(serverPermissions.can_view_my_dayoffs),
			canViewOfficeDayoffs: Boolean(serverPermissions.can_view_office_dayoffs),
			canUseBackgroundMode: Boolean(serverPermissions.can_use_background_mode),
			writableCategories: Array.isArray(serverPermissions.writable_categories)
				? serverPermissions.writable_categories
				: []
		};
	}

	const canViewPersonal = safeRank >= MIN_PERSONAL_RANK;
	const canManageOffice = safeRank >= MIN_OFFICE_RANK;
	const writableCategories = SCHEDULE_FORM_CATEGORY_ORDER.filter(
		(cat) => safeRank >= SCHEDULE_CATEGORY_META[cat].minWriteRank
	);

	return {
		canViewPersonal,
		canViewGlobal: canViewPersonal,
		canViewOffice: canManageOffice,
		canManageOffice,
		canViewMyDayoffs: canViewPersonal,
		canViewOfficeDayoffs: canManageOffice,
		canUseBackgroundMode: canManageOffice,
		writableCategories
	};
}

/**
 * 작년 동월 일정 중 공휴일을 제외한 중요 일정(배경 강조 또는 중요도 4 이상)을 중복 제거 후 날짜순 추출합니다.
 */
export function extractLastYearImportantSchedules(
	prevSchedules: ScheduleEventDto[],
	targetYear: number,
	targetMonthOneBased: number
): ScheduleEventDto[] {
	const lastYearPrefix = `${targetYear - 1}-${String(targetMonthOneBased).padStart(2, '0')}`;
	const seen = new Set<string>();

	return (prevSchedules || [])
		.filter((s) => {
			if (!s || s.category === 'HOLIDAY' || s.is_holiday) return false;
			const isImportant = s.display_mode === 'background' || Number(s.importance || 0) >= 4;
			if (!isImportant) return false;

			// 달력 패딩(전월/익월) 제외하고 정확히 작년 동월과 겹치는 일정만 추출
			const startYm = String(s.date || '').slice(0, 7);
			const endYm = String(s.endDate || s.date || '').slice(0, 7);
			if (startYm !== lastYearPrefix && endYm !== lastYearPrefix) return false;

			const dedupKey = `${s.schedule_id ?? s.id}-${s.date}-${s.endDate || ''}`;
			if (seen.has(dedupKey)) return false;
			seen.add(dedupKey);
			return true;
		})
		.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
}

/**
 * 월간 일정 워크스페이스 데이터를 로드합니다.
 * - 사무실 관제 권한자(Lv.3+)일 때만 작년 동월 참조 일정을 병렬 조회합니다.
 */
export async function loadScheduleWorkspace(
	year: number,
	monthZeroBased: number,
	fallbackRank: number
): Promise<ScheduleWorkspaceData> {
	const targetMonth = monthZeroBased + 1;
	const optimisticPerms = resolveSchedulePermissions(fallbackRank);

	const [currentRes, lastYearRes] = await Promise.all([
		scheduleApi.getSchedules({ year, month: targetMonth }),
		optimisticPerms.canManageOffice
			? scheduleApi.getSchedules({ year: year - 1, month: targetMonth }).catch(() => null)
			: Promise.resolve(null)
	]);

	const resolvedRank =
		typeof currentRes?.user_rank === 'number' ? currentRes.user_rank : fallbackRank;
	const permissions = resolveSchedulePermissions(resolvedRank, currentRes?.permissions);

	// 초기 fallbackRank가 낮았다가 서버에서 Lv.3+로 확정된 경우에만 작년 동월을 1회 보완 조회
	let resolvedLastYearRes = lastYearRes;
	if (!resolvedLastYearRes && permissions.canManageOffice) {
		resolvedLastYearRes = await scheduleApi
			.getSchedules({ year: year - 1, month: targetMonth })
			.catch(() => null);
	}

	const lastYearImportantSchedules = permissions.canManageOffice
		? extractLastYearImportantSchedules(resolvedLastYearRes?.schedules || [], year, targetMonth)
		: [];

	return {
		events: currentRes?.events || [],
		schedules: currentRes?.schedules || [],
		myDayoffs: currentRes?.my_dayoffs || [],
		officeDayoffs: currentRes?.office_dayoffs || [],
		userRank: resolvedRank,
		permissions,
		lastYearImportantSchedules
	};
}

/**
 * 등급 권한(SSOT)과 상단 필터 체크박스 상태에 따라 Calendar 컴포넌트용 이벤트 목록을 생성합니다.
 * - 공휴일(HOLIDAY): 항상 표시 (Lv.0+)
 * - 전사 일정(GLOBAL): Lv.1+ && showGlobal
 * - 개인 일정(PERSONAL / ATTENDANCE / 본인 DAYOFF): Lv.1+ && showPersonal
 * - 사무실 일정(OFFICE / 타인 사무실 DAYOFF): Lv.3+ && showOffice
 */
export function buildCalendarEvents(
	rawEvents: ScheduleEventDto[],
	filters: ScheduleFilterState,
	currentUserId: number | string | null | undefined,
	permissions: SchedulePermissions
): CalendarEvent[] {
	return (rawEvents || [])
		.filter((ev) => {
			if (ev.is_holiday || ev.category === 'HOLIDAY') return true;

			if (ev.category === 'GLOBAL') {
				return permissions.canViewGlobal && filters.showGlobal;
			}

			const isPersonal =
				ev.category === 'PERSONAL' ||
				ev.category === 'ATTENDANCE' ||
				(ev.source === 'DAYOFF' && (ev.scope === 'PERSONAL' || ev.user_id === currentUserId));

			if (isPersonal) {
				return permissions.canViewPersonal && filters.showPersonal;
			}

			const isOffice =
				ev.category === 'OFFICE' ||
				(ev.source === 'DAYOFF' && ev.scope !== 'PERSONAL' && ev.user_id !== currentUserId);

			if (isOffice) {
				return permissions.canViewOffice && filters.showOffice;
			}

			return false;
		})
		.map((ev) => {
			const meta = SCHEDULE_CATEGORY_META[ev.category] || {
				type: 'PRIMARY' as const,
				badge: String(ev.category || '')
			};
			const isBg = ev.display_mode === 'background';
			return {
				id: ev.id,
				date: ev.date,
				endDate: ev.endDate ?? undefined,
				title: ev.title,
				time: ev.time,
				type: ev.category === 'HOLIDAY' ? 'HOLIDAY' : isBg ? 'DANGER' : meta.type,
				display: isBg ? 'background' : 'bar',
				bgPosition: isBg ? 'full' : 'auto',
				color: ev.color || undefined,
				badge:
					ev.source === 'DAYOFF'
						? ev.dayoff_status === 'APPROVED'
							? '결근확정'
							: '결근대기'
						: meta.badge,
				isDday: Boolean(ev.is_dday),
				isHoliday: Boolean(ev.is_holiday || ev.category === 'HOLIDAY'),
				raw: ev
			};
		});
}

/**
 * 클릭한 일정 이벤트를 현재 사용자가 수정할 수 있는지 판별합니다.
 */
export function canEditScheduleEvent(
	raw: ScheduleEventDto | null | undefined,
	currentUserId: number | string | null | undefined,
	permissions: SchedulePermissions
): boolean {
	if (!raw || raw.source !== 'SCHEDULE' || !raw.schedule_id) return false;
	const category = String(raw.category || 'PERSONAL').toUpperCase() as ScheduleCategory;
	const canWriteCategory = permissions.writableCategories.includes(category);

	if (raw.user_id === currentUserId) {
		return canWriteCategory;
	}
	return permissions.canManageOffice && (raw.scope === 'OFFICE' || raw.scope === 'GLOBAL');
}

/**
 * 신규 일정 등록 모달 초기 폼 상태를 생성합니다.
 */
export function createNewScheduleForm(
	dateObj: Date,
	presetCategory: ScheduleCategory,
	permissions: SchedulePermissions
): { form: ScheduleFormState; timeMode: 'all-day' | 'timed' } {
	const safeCategory: ScheduleCategory = permissions.writableCategories.includes(presetCategory)
		? presetCategory
		: permissions.writableCategories[0] || 'PERSONAL';

	const iso = toLocalISOString(dateObj);
	const dateOnly = iso.slice(0, 10);
	const isAllDayPreset = safeCategory === 'HOLIDAY';

	return {
		timeMode: isAllDayPreset ? 'all-day' : 'timed',
		form: {
			title: '',
			color:
				safeCategory === 'HOLIDAY'
					? '#ef4444'
					: safeCategory === 'OFFICE'
						? '#0ea5e9'
						: '#3b82f6',
			content: '',
			start_at: isAllDayPreset ? dateOnly : iso,
			end_at: isAllDayPreset ? dateOnly : iso,
			is_all_day: isAllDayPreset,
			display_mode: 'bar',
			is_dday: false,
			importance: safeCategory === 'HOLIDAY' || safeCategory === 'GLOBAL' ? 4 : 1,
			category: safeCategory,
			recurrence: createDefaultRecurrence()
		}
	};
}

/**
 * 기존 일정을 수정 모달 폼 상태로 변환합니다.
 */
export function buildEditScheduleForm(raw: ScheduleEventDto): {
	form: ScheduleFormState;
	timeMode: 'all-day' | 'timed';
} {
	const isAllDay = Boolean(raw.is_all_day);
	const rec = raw.recurrence || {};
	return {
		timeMode: isAllDay ? 'all-day' : 'timed',
		form: {
			title: raw.title || '',
			color: raw.color || '#3b82f6',
			content: raw.content || '',
			start_at: isAllDay
				? String(raw.start_at || raw.date).slice(0, 10)
				: String(raw.start_at || '').slice(0, 16),
			end_at: isAllDay
				? String(raw.end_at || raw.endDate || raw.date).slice(0, 10)
				: String(raw.end_at || raw.start_at || '').slice(0, 16),
			is_all_day: isAllDay,
			display_mode: raw.display_mode === 'background' ? 'background' : 'bar',
			is_dday: Boolean(raw.is_dday),
			importance: Number(raw.importance || 1),
			category: (String(raw.category || 'PERSONAL').toUpperCase() as ScheduleCategory),
			recurrence: {
				freq: rec.freq || 'NONE',
				interval: rec.interval || 1,
				byDay: Array.isArray(rec.byDay) ? rec.byDay : [],
				byMonthDay: rec.byMonthDay ?? null,
				until: rec.until ?? null,
				count: rec.count ?? null
			}
		}
	};
}

/**
 * 작년 동월 중요 일정을 올해 동월 날짜로 변환한 신규 등록 폼 상태를 생성합니다.
 */
export function buildCopyLastYearForm(
	schedule: ScheduleEventDto,
	targetYear: number,
	targetMonthZeroBased: number,
	permissions: SchedulePermissions
): { form: ScheduleFormState; timeMode: 'all-day' | 'timed' } {
	const shiftYear = (dateStr: string) => {
		if (!dateStr || dateStr.length < 10) {
			return `${targetYear}-${String(targetMonthZeroBased + 1).padStart(2, '0')}-01`;
		}
		return `${targetYear}${dateStr.slice(4)}`;
	};

	const isAllDay = Boolean(schedule.is_all_day);
	const rawStart = isAllDay
		? String(schedule.start_at || schedule.date).slice(0, 10)
		: String(schedule.start_at || `${schedule.date}T09:00`).slice(0, 16);
	const rawEnd = isAllDay
		? String(schedule.end_at || schedule.endDate || schedule.date).slice(0, 10)
		: String(schedule.end_at || schedule.start_at || `${schedule.date}T18:00`).slice(0, 16);

	const rawCategory = String(schedule.category || 'OFFICE').toUpperCase() as ScheduleCategory;
	const safeCategory: ScheduleCategory = permissions.writableCategories.includes(rawCategory)
		? rawCategory
		: permissions.writableCategories[0] || 'PERSONAL';

	return {
		timeMode: isAllDay ? 'all-day' : 'timed',
		form: {
			title: schedule.title || '',
			color: schedule.color || '#ef4444',
			content: schedule.content || '',
			start_at: shiftYear(rawStart),
			end_at: shiftYear(rawEnd),
			is_all_day: isAllDay,
			display_mode:
				permissions.canUseBackgroundMode && schedule.display_mode === 'background'
					? 'background'
					: 'bar',
			is_dday: Boolean(schedule.is_dday),
			importance: Number(schedule.importance || 4),
			category: safeCategory,
			recurrence: createDefaultRecurrence()
		}
	};
}

/**
 * 일정 폼 데이터를 백엔드 표준 페이로드로 정규화하여 생성/수정 API를 호출합니다.
 */
export async function saveScheduleForm(
	editingScheduleId: number | null,
	form: ScheduleFormState,
	permissions: SchedulePermissions
): Promise<{ mode: 'created' | 'updated' }> {
	const payload: ScheduleWritePayload = {
		title: form.title.trim(),
		content: form.content.trim() || null,
		category: form.category,
		color: form.color,
		start_at: form.start_at,
		end_at: form.end_at || form.start_at,
		is_all_day: form.is_all_day || form.category === 'HOLIDAY',
		display_mode: permissions.canUseBackgroundMode ? form.display_mode : 'bar',
		importance: form.importance,
		is_dday: form.is_dday,
		recurrence: form.recurrence
	};

	if (editingScheduleId) {
		await scheduleApi.updateSchedule(editingScheduleId, payload);
		return { mode: 'updated' };
	}
	await scheduleApi.createSchedule(payload);
	return { mode: 'created' };
}

export async function deleteScheduleById(scheduleId: number): Promise<void> {
	await scheduleApi.deleteSchedule(scheduleId);
}
