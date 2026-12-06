<script lang="ts">
	import Icon from '@iconify/svelte';

	interface Props {
		registries: any[];
		onEdit: (reg: any) => void;
		onDelete: (id: any) => void;
		onCreate: () => void;
	}

	let { registries, onEdit, onDelete, onCreate }: Props = $props();
</script>

<!-- 탭 4: 레지스트리 목록 -->
<div class="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
	{#each registries as reg}
		<div
			class="flex flex-col justify-between rounded-2xl border-2 border-slate-200 bg-white p-6 shadow-sm transition-all hover:border-amber-400"
		>
			<div>
				<div class="mb-3 flex items-center justify-between">
					<span
						class="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-0.5 font-mono text-xs font-black tracking-widest text-rose-600 uppercase"
					>
						{reg.id}
					</span>
					<div class="flex items-center gap-1.5">
						<button
							type="button"
							onclick={() => onEdit(reg)}
							class="rounded-lg px-2.5 py-1 text-xs font-bold text-blue-600 transition hover:bg-blue-50"
						>
							수정
						</button>
						<button
							type="button"
							onclick={() => onDelete(reg.id)}
							class="rounded-lg px-2.5 py-1 text-xs font-bold text-rose-500 transition hover:bg-rose-50"
						>
							삭제
						</button>
					</div>
				</div>
				<h4 class="text-lg font-black text-slate-900">{reg.name}</h4>
				<p class="mt-1.5 text-xs leading-relaxed text-slate-500">
					{reg.description || '등록된 설명이 없습니다.'}
				</p>
			</div>
		</div>
	{/each}

	<button
		type="button"
		onclick={onCreate}
		class="group flex min-h-[150px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 p-8 text-center transition hover:border-amber-400 hover:bg-amber-50/30"
	>
		<Icon
			icon="ph:plus-circle-bold"
			class="mb-2 text-3xl text-slate-300 transition group-hover:text-amber-500"
		/>
		<span
			class="text-xs font-black text-slate-400 uppercase transition group-hover:text-amber-600"
			>레지스트리 추가</span
		>
	</button>
</div>
