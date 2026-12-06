import type { FastApiOptions } from '$lib/api';
import { ADMIN_BASE_URL, adminRequest } from './client';

// 👤 유저 관리
export const adminGetUsers = <T = any>(options?: FastApiOptions) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/users`, 'GET', null, options);
export const adminGetUserDetail = <T = any>(userId: number | string) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/users/${userId}`);
export const adminCreateUser = <T = any>(data: Record<string, any>) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/users`, 'POST', data);
export const adminDeleteUser = <T = any>(userId: number | string) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/users/${userId}`, 'DELETE');
export const adminRestoreUser = <T = any>(userId: number | string) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/users/${userId}/restore`, 'PUT');
export const adminUpdateUserRank = <T = any>(userId: number | string, rankLevel: number) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/users/${userId}/rank`, 'PUT', { rank_level: rankLevel });
export const adminGetRegisterMode = <T = any>() =>
	adminRequest<T>(`${ADMIN_BASE_URL}/users/config/register-mode`);
export const adminUpdateRegisterMode = <T = any>(mode: string) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/users/config/register-mode`, 'PUT', { register_mode: mode });

// 👥 타겟 그룹 관리 (Redis 기반)
export const adminGetGroups = <T = any>(options?: FastApiOptions) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/groups`, 'GET', null, options);
export const adminGetTargetGroupUsers = <T = any>(options?: FastApiOptions) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/groups/candidates`, 'GET', null, options);
export const adminGetGroupMembers = <T = any>(name: string) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/groups/${encodeURIComponent(name)}/members`);
export const adminCreateManualGroup = <T = any>(data: Record<string, any>) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/groups/manual`, 'POST', data);
export const adminRefreshDynamicGroups = <T = any>() =>
	adminRequest<T>(`${ADMIN_BASE_URL}/groups/dynamic/refresh`, 'POST');
export const adminCombineGroups = <T = any>(data: Record<string, any>) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/groups/combine`, 'POST', data);
export const adminDeleteGroup = <T = any>(name: string) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/groups/${name}`, 'DELETE');

export const adminGetSessions = <T = any>() => adminRequest<T>('/api/users/sessions');
export const adminKickSession = <T = any>(sessionId: number | string) =>
	adminRequest<T>(`/api/users/sessions/kick/${sessionId}`, 'POST');

// 🔐 조직·권한 그룹 마스터 (PostgreSQL)
export const adminGetAuthGroupSettings = <T = any>() =>
	adminRequest<T>(`${ADMIN_BASE_URL}/auth-groups/settings`);
export const adminUpdateAuthGroupSettings = <T = any>(data: Record<string, any>) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/auth-groups/settings`, 'PUT', data, { offline: false });

export const adminGetAuthGroupsMaster = <T = any>(groupType?: string) =>
	adminRequest<T>(
		`${ADMIN_BASE_URL}/auth-groups/master${groupType ? `?group_type=${groupType}` : ''}`
	);
export const adminCreateAuthGroupMaster = <T = any>(data: Record<string, any>) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/auth-groups/master`, 'POST', data);
export const adminUpdateAuthGroupMaster = <T = any>(
	groupId: number | string,
	data: Record<string, any>
) => adminRequest<T>(`${ADMIN_BASE_URL}/auth-groups/master/${groupId}`, 'PUT', data);
export const adminDeleteAuthGroupMaster = <T = any>(groupId: number | string) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/auth-groups/master/${groupId}`, 'DELETE');

export const adminGetAuthGroupUsers = <T = any>(query?: string) =>
	adminRequest<T>(
		`${ADMIN_BASE_URL}/auth-groups/users${query ? `?query=${encodeURIComponent(query)}` : ''}`
	);
export const adminUpdateUserPrimaryGroup = <T = any>(
	userId: number | string,
	primaryGroup: string | null
) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/auth-groups/users/${userId}/primary`, 'PATCH', {
		primary_group: primaryGroup
	});
export const adminAddUserSecondaryGroup = <T = any>(userId: number | string, code: string) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/auth-groups/users/${userId}/secondary`, 'POST', { code });
export const adminRemoveUserSecondaryGroup = <T = any>(userId: number | string, code: string) =>
	adminRequest<T>(
		`${ADMIN_BASE_URL}/auth-groups/users/${userId}/secondary/${encodeURIComponent(code)}`,
		'DELETE'
	);
export const adminUpdateUserGroupsBatch = <T = any>(
	userId: number | string,
	data: Record<string, any>
) => adminRequest<T>(`${ADMIN_BASE_URL}/auth-groups/users/${userId}/groups`, 'PUT', data);

export const adminGetAuthGroupApps = <T = any>() =>
	adminRequest<T>(`${ADMIN_BASE_URL}/auth-groups/apps`);
export const adminUpdateAppPermissions = <T = any>(
	appId: number | string,
	data: Record<string, any>
) => adminRequest<T>(`${ADMIN_BASE_URL}/auth-groups/apps/${appId}/permissions`, 'PATCH', data);

export const adminGetAuthGroupInstances = <T = any>() =>
	adminRequest<T>(`${ADMIN_BASE_URL}/auth-groups/instances`);
export const adminUpdateInstancePermissions = <T = any>(
	instanceType: string,
	targetId: number | string,
	data: Record<string, any>
) =>
	adminRequest<T>(
		`${ADMIN_BASE_URL}/auth-groups/instances/${instanceType}/${targetId}/permissions`,
		'PATCH',
		data
	);
