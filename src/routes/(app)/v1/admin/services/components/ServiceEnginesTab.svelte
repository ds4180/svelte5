<script lang="ts">
	import Icon from '@iconify/svelte';

	interface Props {
		engines: any[];
		onEdit: (engine: any) => void;
		onDelete: (id: any) => void;
		onCreate: () => void;
	}

	let { engines, onEdit, onDelete, onCreate }: Props = $props();
</script>

<!-- 탭 3: 구동 엔진 목록 -->
<div class="overflow-x-auto rounded-2xl border-2 border-slate-200 bg-white">
	<table class="w-full text-left text-xs">
		<thead
			class="border-b border-slate-200 bg-slate-50 text-[11px] font-black text-slate-400 uppercase"
		>
			<tr>
				<th class="px-6 py-4">ID / Version</th>
				<th class="px-6 py-4">Registry</th>
				<th class="px-6 py-4">Frontend Plugin</th>
				<th class="px-6 py-4 text-right">Actions</th>
			</tr>
		</thead>
		<tbody class="divide-y divide-slate-100 font-bold">
			{#each engines as engine}
				<tr class="hover:bg-slate-50">
					<td class="px-6 py-4 font-mono font-black text-slate-900"
						>{engine.id} ({engine.version || 'v1'})</td
					>
					<td class="px-6 py-4 font-black text-rose-600 uppercase">{engine.registry_id}</td>
					<td class="px-6 py-4">
						<span
							class="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 font-mono text-xs text-blue-700"
						>
							{engine.frontend_plugin || '-'}
						</span>
					</td>
					<td class="space-x-3 px-6 py-4 text-right">
						<button
							onclick={() => onEdit(engine)}
							class="font-bold text-blue-600 hover:underline"
						>
							수정
						</button>
						<button
							onclick={() => onDelete(engine.id)}
							class="font-bold text-rose-500 hover:underline"
						>
							삭제
						</button>
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
	<div class="border-t border-slate-100 bg-slate-50/50 p-5">
		<button
			type="button"
			onclick={onCreate}
			class="inline-flex items-center gap-1.5 rounded-2xl border-2 border-slate-300 bg-white px-4 py-2.5 text-xs font-black tracking-wider text-slate-700 uppercase transition hover:border-slate-900 hover:bg-slate-900 hover:text-white"
		>
			<Icon icon="ph:plus-bold" />
			<span>엔진 추가 등록</span>
		</button>
	</div>
</div>
