import type { FastApiOptions } from '$lib/api';
import { ADMIN_BASE_URL, adminRequest, buildQueryString } from './client';

// 📊 대시보드 요약
export const adminGetDashboard = <T = any>() => adminRequest<T>(`${ADMIN_BASE_URL}/dashboard`);

// 🌐 메뉴 관리
export const adminGetMenus = <T = any>() => adminRequest<T>(`${ADMIN_BASE_URL}/menu`);
export const adminCreateMenu = <T = any>(data: Record<string, any>) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/menu`, 'POST', data);
export const adminUpdateMenu = <T = any>(id: number | string, data: Record<string, any>) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/menu/${id}`, 'PUT', data);
export const adminDeleteMenu = <T = any>(id: number | string) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/menu/${id}`, 'DELETE');

// 📦 앱 레지스트리
export const adminGetApps = <T = any>(options?: FastApiOptions) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/apps`, 'GET', null, options);
export const adminGetAppDetail = <T = any>(id: number | string) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/apps/${id}`);
export const adminCreateApp = <T = any>(data: Record<string, any>) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/apps`, 'POST', data);
export const adminUpdateApp = <T = any>(id: number | string, data: Record<string, any>) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/apps/${id}`, 'PATCH', data);
export const adminDeleteApp = <T = any>(id: number | string) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/apps/${id}`, 'DELETE');

// 📑 게시판 관리
export const adminGetBoards = <T = any>(options?: FastApiOptions) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/boards`, 'GET', null, options);
export const adminCreateBoard = <T = any>(data: Record<string, any>) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/boards`, 'POST', data);
export const adminUpdateBoard = <T = any>(id: number | string, data: Record<string, any>) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/boards/${id}`, 'PUT', data);
export const adminDeleteBoard = <T = any>(id: number | string) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/boards/${id}`, 'DELETE');

// 🔧 서비스 레지스트리 / 엔진 / 앱 / 인스턴스
export const adminGetServiceRegistries = <T = any>(options?: FastApiOptions) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/service-registries`, 'GET', null, options);
export const adminCreateServiceRegistry = <T = any>(data: Record<string, any>) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/service-registries`, 'POST', data);
export const adminUpdateServiceRegistry = <T = any>(id: number | string, data: Record<string, any>) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/service-registries/${id}`, 'PUT', data);
export const adminDeleteServiceRegistry = <T = any>(id: number | string) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/service-registries/${id}`, 'DELETE');

export const adminGetServiceEngines = <T = any>(options?: FastApiOptions) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/service-engines`, 'GET', null, options);
export const adminCreateServiceEngine = <T = any>(data: Record<string, any>) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/service-engines`, 'POST', data);
export const adminUpdateServiceEngine = <T = any>(id: number | string, data: Record<string, any>) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/service-engines/${id}`, 'PUT', data);
export const adminDeleteServiceEngine = <T = any>(id: number | string) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/service-engines/${id}`, 'DELETE');

export const adminGetServiceApps = <T = any>(options?: FastApiOptions) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/service-apps`, 'GET', null, options);
export const adminCreateServiceApp = <T = any>(data: Record<string, any>) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/service-apps`, 'POST', data);
export const adminUpdateServiceApp = <T = any>(id: number | string, data: Record<string, any>) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/service-apps/${id}`, 'PUT', data);

export const adminGetServiceInstances = <T = any>(options?: FastApiOptions) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/service-instances`, 'GET', null, options);
export const adminCreateServiceInstance = <T = any>(data: Record<string, any>) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/service-instances`, 'POST', data);
export const adminUpdateServiceInstance = <T = any>(id: number | string, data: Record<string, any>) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/service-instances/${id}`, 'PUT', data);
export const adminDeleteServiceInstance = <T = any>(id: number | string) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/service-instances/${id}`, 'DELETE');

// 🚀 범용 앱 데이터 프로바이더
export const adminGetAppData = <T = any>(
	appId: string,
	slug: string,
	params: Record<string, any> = {}
) => adminRequest<T>(`/api/v1/app/data/${appId}/${slug}${buildQueryString(params)}`);
