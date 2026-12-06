import { fastApi, type FastApiOptions } from '$lib/api';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';

export const ADMIN_BASE_URL = '/api/v1/admin';

export async function adminRequest<T = any>(
	url: string,
	method: HttpMethod = 'GET',
	body: any = null,
	options: FastApiOptions = {}
): Promise<T> {
	return fastApi<T>(method, url, body || undefined, options);
}

export function buildQueryString(params: Record<string, any> = {}): string {
	const query = new URLSearchParams();
	Object.entries(params || {}).forEach(([key, val]) => {
		if (val !== undefined && val !== null && val !== '') {
			query.append(key, String(val));
		}
	});
	const qs = query.toString();
	return qs ? `?${qs}` : '';
}
