<script lang="ts">
	import { fade } from 'svelte/transition';
	import { portal } from '$lib/actions/portal';
	import Icon from '@iconify/svelte';
	import type { PushBroadcastData } from './types';

	interface Props {
		open: boolean;
		sending: boolean;
		subscriptionCount: number;
		pushData: PushBroadcastData;
		onSend: () => void;
	}

	let {
		open = $bindable(false),
		sending,
		subscriptionCount,
		pushData = $bindable<PushBroadcastData>(),
		onSend
	}: Props = $props();
</script>

{#if open}
	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		use:portal
		class="fixed inset-0 z-[9998] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
		transition:fade={{ duration: 150 }}
		onclick={(e) => {
			if (e.target === e.currentTarget && !sending) open = false;
		}}
	>
		<div class="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl sm:p-8">
			<div class="flex items-center justify-between border-b border-slate-100 pb-4">
				<div class="flex items-center gap-2.5">
					<div
						class="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 text-blue-600"
					>
						<Icon icon="solar:plain-bold" class="text-xl" />
					</div>
					<div>
						<h3 class="text-lg font-black text-slate-900">전체 웹 푸시 즉시 발송</h3>
						<p class="text-[11px] font-bold text-slate-400">
							등록된 {subscriptionCount}대의 활성 기기에 브로드캐스트합니다
						</p>
					</div>
				</div>
				<button
					type="button"
					disabled={sending}
					onclick={() => (open = false)}
					class="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
				>
					<Icon icon="solar:close-circle-bold" class="text-xl" />
				</button>
			</div>

			<div class="mt-6 space-y-4">
				<div>
					<label for="push-title" class="mb-1.5 block text-xs font-black text-slate-700"
						>푸시 알림 제목</label
					>
					<input
						id="push-title"
						type="text"
						class="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
						bind:value={pushData.title}
					/>
				</div>

				<div>
					<label for="push-body" class="mb-1.5 block text-xs font-black text-slate-700"
						>푸시 알림 내용 (Body)</label
					>
					<textarea
						id="push-body"
						rows="4"
						class="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
						placeholder="발송할 핵심 메시지를 입력하세요..."
						bind:value={pushData.body}
					></textarea>
				</div>

				<div>
					<label for="push-url" class="mb-1.5 block text-xs font-black text-slate-700"
						>클릭 시 이동할 URL (선택)</label
					>
					<input
						id="push-url"
						type="text"
						class="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 font-mono text-xs font-bold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
						placeholder="예: /v1/custom/dispatch 또는 /v1/app/board/notice"
						bind:value={pushData.url}
					/>
				</div>
			</div>

			<div class="mt-8 flex justify-end gap-3 border-t border-slate-100 pt-5">
				<button
					type="button"
					disabled={sending}
					class="rounded-xl border border-slate-300 px-5 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
					onclick={() => (open = false)}
				>
					취소
				</button>
				<button
					type="button"
					disabled={sending}
					class="flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-2.5 text-xs font-black text-white shadow-md transition hover:bg-blue-700 active:scale-95 disabled:opacity-50"
					onclick={onSend}
				>
					<Icon icon="solar:plain-bold" class="text-base" />
					<span>{sending ? '발송 중...' : '지금 발송하기'}</span>
				</button>
			</div>
		</div>
	</div>
{/if}
