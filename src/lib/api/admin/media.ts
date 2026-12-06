import { adminRequest, buildQueryString } from './client';

// 📁 미디어 및 파일·사진 관리 (Media & File Master)
export const adminGetMediaSettings = <T = any>() => adminRequest<T>('/api/media/admin/settings');
export const adminUpdateMediaSettings = <T = any>(data: Record<string, any>) =>
	adminRequest<T>('/api/media/admin/settings', 'PUT', data, { offline: false });
export const adminGetMediaStats = <T = any>() => adminRequest<T>('/api/media/admin/stats');
export const adminGetMediaRecent = <T = any>(limit = 12) =>
	adminRequest<T>(`/api/media/admin/recent?limit=${limit}`);
export const adminGetMediaList = <T = any>(params: Record<string, any> = {}) =>
	adminRequest<T>(`/api/media/admin/list${buildQueryString(params)}`);
export const adminCreateMediaFolder = <T = any>(data: Record<string, any>) =>
	adminRequest<T>('/api/media/admin/folder/create', 'POST', data, { offline: false });
export const adminBackupMedia = <T = any>(data: Record<string, any>) =>
	adminRequest<T>('/api/media/admin/backup', 'POST', data);
export const adminBulkDeleteMedia = <T = any>(data: Record<string, any>) =>
	adminRequest<T>('/api/media/admin/bulk-delete', 'POST', data);
export const adminRunMediaGC = <T = any>(data: Record<string, any>) =>
	adminRequest<T>('/api/media/admin/gc', 'POST', data);
export const adminDeleteMedia = <T = any>(assetId: number | string) =>
	adminRequest<T>(`/api/media/delete/${assetId}`, 'POST');
