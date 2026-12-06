<script lang="ts">
	import Icon from '@iconify/svelte';
	import type { PushSubItem } from './types';

	interface Props {
		subscriptions: PushSubItem[];
		filteredSubscriptions: PushSubItem[];
		loading: boolean;
		deletingAll: boolean;
		deletingId: number | null;
		testingSubId: number | null;
		searchKeyword: string;
		platformFilter: string;
		onDeleteAll: () => void;
		onCopyEndpoint: (text: string) => void;
		onSendTest: (sub: PushSubItem) => void;
		onDeleteSub: (id: number, label: string) => void;
	}

	let {
		subscriptions,
		filteredSubscriptions,
		loading,
		deletingAll,
		deletingId,
		testingSubId,
		searchKeyword = $bindable(''),
		platformFilter = $bindable(''),
		onDeleteAll,
		onCopyEndpoint,
		onSendTest,
		onDeleteSub
	}: Props = $props();
</script>

<!-- 검색 · 필터 · 일괄 초기화 툴바 -->
<div class="rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-sm print:hidden">
	<div class="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
		<div class="flex flex-1 flex-wrap items-center gap-3">
			<div class="relative min-w-[220px] flex-1 md:max-w-xs">
				<Icon
					icon="solar:magnifer-linear"
					class="absolute top-1/2 left-3.5 -translate-y-1/2 text-base text-slate-400"
				/>
				<input
					type="text"
					placeholder="이름, 아이디, 소속 그룹, 엔드포인트 검색..."
					bind:value={searchKeyword}
					class="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pr-3 pl-9 text-xs font-bold text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
				/>
			</div>

			<select
				bind:value={platformFilter}
				class="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
			>
				<option value="">모든 플랫폼 (All)</option>
				<option value="Chrome">Chrome / Google FCM</option>
				<option value="Firefox">Mozilla Firefox</option>
				<option value="Safari">Apple Safari</option>
			</select>
		</div>

		<div class="flex items-center justify-between gap-3 md:justify-end">
			<span class="text-xs font-bold text-slate-400">
				검색 결과 <span class="font-black text-blue-600">{filteredSubscriptions.length}</span>대
			</span>
			<button
				type="button"
				onclick={onDeleteAll}
				disabled={subscriptions.length === 0 || deletingAll}
				class="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-black text-rose-700 transition hover:bg-rose-600 hover:text-white active:scale-95 disabled:opacity-40"
			>
				<Icon icon="solar:trash-bin-trash-bold" class="text-sm" />
				<span>{deletingAll ? '삭제 중...' : '전체 초기화'}</span>
			</button>
		</div>
	</div>
</div>

<!-- 구독 기기 목록 -->
<div
	data-print-section="구독자 기기 목록"
	class="overflow-hidden rounded-2xl border-2 border-slate-200 bg-white shadow-sm print:overflow-visible print:border-slate-300 print:shadow-none"
>
	{#if loading}
		<div class="flex flex-col items-center justify-center py-20 text-slate-400">
			<Icon icon="solar:refresh-circle-bold-duotone" class="h-10 w-10 animate-spin text-blue-600" />
			<span class="mt-3 text-xs font-bold">웹 푸시 구독 기기 목록을 동기화하고 있습니다...</span>
		</div>
	{:else if filteredSubscriptions.length === 0}
		<div class="py-20 text-center text-slate-400">
			<Icon icon="solar:bell-off-bold" class="mx-auto h-12 w-12 text-slate-300" />
			<p class="mt-2 text-sm font-bold">조건에 해당하는 활성 푸시 구독 기기가 없습니다.</p>
		</div>
	{:else}
		<div class="overflow-x-auto print:overflow-visible">
			<table class="w-full text-left text-xs">
				<thead
					class="border-b border-slate-200 bg-slate-50/80 font-black tracking-wider text-slate-500 uppercase"
				>
					<tr>
						<th class="px-5 py-3.5">사원 / 사용자 정보</th>
						<th class="px-4 py-3.5">소속 그룹</th>
						<th class="px-4 py-3.5">기기 / 브라우저 플랫폼</th>
						<th class="px-4 py-3.5">엔드포인트 (Preview)</th>
						<th class="px-5 py-3.5 text-right print:hidden">구독 제어</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-slate-100 font-medium text-slate-700">
					{#each filteredSubscriptions as sub (sub.id)}
						<tr class="transition hover:bg-slate-50/80">
							<td class="px-5 py-4">
								<div class="flex items-center gap-3">
									<div
										class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 font-black text-blue-600"
									>
										{(sub.real_name || sub.username || '?')[0].toUpperCase()}
									</div>
									<div>
										<div class="flex items-center gap-1.5 text-sm font-black text-slate-900">
											{sub.real_name || sub.username}
											<span class="text-xs font-normal text-slate-400">(@{sub.username})</span>
										</div>
										<div class="mt-0.5 text-[11px] font-normal text-slate-400">
											사원 식별번호 #{sub.user_id}
										</div>
									</div>
								</div>
							</td>

							<td class="px-4 py-4">
								<span
									class="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700"
								>
									<Icon icon="solar:users-group-rounded-bold" class="text-xs text-slate-400" />
									{sub.primary_group || '소속 미정'}
								</span>
							</td>

							<td class="px-4 py-4">
								<span
									class="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold {sub.badge_color ||
										'border-slate-200 bg-slate-50 text-slate-700'}"
								>
									<Icon icon={sub.browser_icon || 'mdi:cellphone-wireless'} class="text-sm" />
									{sub.browser_type || 'Web Push'}
								</span>
							</td>

							<td class="px-4 py-4">
								<div class="flex items-center gap-2">
									<span
										class="max-w-xs truncate font-mono text-[11px] text-slate-500"
										title={sub.endpoint}
									>
										{sub.endpoint_preview || sub.endpoint}
									</span>
									<button
										type="button"
										onclick={() => onCopyEndpoint(sub.endpoint)}
										class="text-slate-400 transition hover:text-slate-700 print:hidden"
										title="엔드포인트 URL 전체 복사"
									>
										<Icon icon="solar:copy-linear" class="text-sm" />
									</button>
								</div>
							</td>

							<td class="px-5 py-4 text-right print:hidden">
								<div class="inline-flex items-center justify-end gap-1.5">
									<button
										type="button"
										disabled={testingSubId === sub.id}
										onclick={() => onSendTest(sub)}
										class="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-bold text-blue-700 shadow-xs transition hover:bg-blue-600 hover:text-white active:scale-95 disabled:opacity-40"
										title="이 기기에만 테스트 푸시 발송"
									>
										<Icon icon="solar:plain-bold" class="text-sm" />
										{testingSubId === sub.id ? '등록 중...' : '테스트'}
									</button>
									<button
										type="button"
										disabled={deletingId === sub.id}
										onclick={() =>
											onDeleteSub(sub.id, sub.real_name || sub.username || String(sub.id))}
										class="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-700 shadow-xs transition hover:bg-rose-600 hover:text-white active:scale-95 disabled:opacity-40"
										title="구독 취소 및 삭제"
									>
										<Icon icon="solar:trash-bin-trash-bold" class="text-sm" />
										{deletingId === sub.id ? '삭제 중...' : '삭제'}
									</button>
								</div>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</div>
