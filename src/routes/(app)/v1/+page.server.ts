import type { PageServerLoad } from './$types';

const SSR_PREFETCH_TIMEOUT_MS = 3000;

async function fetchJsonWithTimeout(
	fetchFn: typeof fetch,
	url: string,
	timeoutMs = SSR_PREFETCH_TIMEOUT_MS
): Promise<any | null> {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), timeoutMs);
	try {
		const res = await fetchFn(url, { signal: controller.signal });
		if (res.ok) {
			return await res.json();
		}
	} catch {
		// 타임아웃/네트워크 오류 시 클라이언트 폴백으로 넘겨 화면 전환 블로킹 방지
	} finally {
		clearTimeout(timer);
	}
	return null;
}

export const load: PageServerLoad = async ({ locals, fetch }) => {
	const user = locals.user || null;
	let dispatchBriefing = null;
	let initialMiniappSummary = null;
	let initialDispatchWorkRates = null;

	if (user) {
		const rank = Number(user.rank_level ?? 0);
		// 랭크 2: 기사 화면 전용 당일/명일 근무·휴무 브리핑 선조회
		if (rank === 2) {
			dispatchBriefing = await fetchJsonWithTimeout(fetch, '/api/v1/custom/my-dispatch-briefing');
		} else if (rank >= 3) {
			// 랭크 3+: 사무실/관리자 미니앱 요약 SSR 선조회 (+ 랭크 8+ 배차 작업률 병렬 선조회)
			const tasks: Promise<void>[] = [
				(async () => {
					initialMiniappSummary = await fetchJsonWithTimeout(fetch, '/api/v1/miniapps/summary');
				})()
			];

			if (rank >= 8) {
				tasks.push(
					(async () => {
						initialDispatchWorkRates = await fetchJsonWithTimeout(
							fetch,
							'/api/v1/admin/dispatch/work-rates?days=10'
						);
					})()
				);
			}

			await Promise.all(tasks);
		}
	}

	return {
		user,
		username: user?.username || null,
		dispatchBriefing,
		initialMiniappSummary,
		initialDispatchWorkRates
	};
};
