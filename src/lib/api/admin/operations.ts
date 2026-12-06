import { ADMIN_BASE_URL, adminRequest } from './client';

// 🚐 노선 마스터 및 구간 관리
export const adminGetRouteMasters = <T = any>() =>
	adminRequest<T>(`${ADMIN_BASE_URL}/route-masters`);
export const adminCreateRouteMaster = <T = any>(data: Record<string, any>) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/route-masters`, 'POST', data);
export const adminUpdateRouteMaster = <T = any>(id: number | string, data: Record<string, any>) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/route-masters/${id}`, 'PUT', data);
export const adminDeleteRouteMaster = <T = any>(id: number | string) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/route-masters/${id}`, 'DELETE');
export const adminAppendRouteRoster = <T = any>(data: Record<string, any>) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/route-masters/append-roster`, 'POST', data);
export const adminGetRouteSegments = <T = any>(routeName?: string) =>
	adminRequest<T>(
		routeName
			? `${ADMIN_BASE_URL}/route-segments?route_name=${encodeURIComponent(routeName)}`
			: `${ADMIN_BASE_URL}/route-segments`
	);
export const adminSaveRouteSegments = <T = any>(data: Record<string, any>) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/route-segments`, 'PUT', data);

// 🚐 일일 배차 관리
export const adminGetActiveRouteMasters = <T = any>(date: string) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/dispatch/active-routes?target_date=${date}`);
export const adminGetDailyDispatch = <T = any>(date: string, routeMasterId: number | string) =>
	adminRequest<T>(
		`${ADMIN_BASE_URL}/dispatch?target_date=${date}&route_master_id=${routeMasterId}`
	);
export const adminSaveDailyDispatch = <T = any>(payload: Record<string, any>) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/dispatch`, 'POST', payload);
