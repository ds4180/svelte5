<script lang="ts">
	import Icon from '@iconify/svelte';
	import {
		parseBundleToRows,
		getBundleDisplayLabel as getDisplayLabel
	} from '$lib/services/serviceAdminHelper';

	interface Props {
		serviceInstances: any[];
		serviceApps: any[];
		onEdit: (inst: any) => void;
		onDelete: (id: any) => void;
		onCreate: () => void;
	}

	let { serviceInstances, serviceApps, onEdit, onDelete, onCreate }: Props = $props();
</script>

<!-- 탭 1: 서비스 번들 카드 목록 -->
<div class="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
	{#each serviceInstances as inst}
		<div
			class="flex flex-col justify-between rounded-2xl border-2 border-slate-200 bg-white p-6 shadow-sm transition-all hover:border-rose-400"
		>
			<div>
				<div class="mb-3 flex items-start justify-between">
					<div
						class="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-50 text-2xl text-rose-600"
					>
						<Icon icon="ph:package-bold" />
					</div>
					<div class="flex items-center gap-1.5">
						<button
							type="button"
							onclick={() => onEdit(inst)}
							class="rounded-lg px-2.5 py-1 text-xs font-bold text-blue-600 transition hover:bg-blue-50"
						>
							수정
						</button>
						<button
							type="button"
							onclick={() => onDelete(inst.id)}
							class="rounded-lg px-2.5 py-1 text-xs font-bold text-rose-500 transition hover:bg-rose-50"
						>
							삭제
						</button>
					</div>
				</div>
				<h3 class="text-xl font-black tracking-tight text-slate-900">{inst.name}</h3>
				<!-- 행(div) 단위 배치 구조 요약 미리보기 -->
				<div class="mt-3 space-y-1.5">
					{#each parseBundleToRows(inst.service_app_ids || []) as row, rIdx (row.id)}
						<div
							class="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-100 bg-slate-50/80 px-2.5 py-1.5"
						>
							<span
								class="rounded px-1.5 py-0.5 text-[9px] font-black {row.display === 'inline'
									? 'bg-emerald-100 text-emerald-700'
									: row.display === 'grid-2'
										? 'bg-purple-100 text-purple-700'
										: 'bg-slate-200 text-slate-600'}"
							>
								{rIdx + 1}행 · {getDisplayLabel(row.display)}
							</span>
							{#each row.app_ids as appId}
								<span
									class="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700"
								>
									{serviceApps.find((a) => a.id === appId)?.name || `#${appId}`}
								</span>
							{/each}
						</div>
					{:else}
						<span class="text-[11px] font-bold text-slate-400">배치된 모듈 없음</span>
					{/each}
				</div>
			</div>

			<div class="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
				<span class="font-mono text-xs text-slate-400">id: {inst.id}</span>
				<a
					href="/v1/admin/services/binding"
					class="flex items-center gap-1 text-xs font-bold text-rose-600 hover:underline"
				>
					<span>바인딩 관리</span>
					<Icon icon="ph:arrow-right-bold" class="text-xs" />
				</a>
			</div>
		</div>
	{/each}

	<button
		type="button"
		onclick={onCreate}
		class="group flex min-h-[180px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 p-8 text-center transition hover:border-rose-400 hover:bg-rose-50/30"
	>
		<Icon
			icon="ph:plus-circle-bold"
			class="mb-2 text-3xl text-slate-300 transition group-hover:text-rose-500"
		/>
		<span class="text-xs font-black text-slate-400 uppercase transition group-hover:text-rose-600"
			>새 번들 생성</span
		>
	</button>
</div>
