<script lang="ts">
	import Icon from '@iconify/svelte';

	interface Props {
		serviceApps: any[];
		onEdit: (app: any) => void;
		onCreate: () => void;
	}

	let { serviceApps, onEdit, onCreate }: Props = $props();
</script>

<!-- 탭 2: 서비스 앱 카드 목록 -->
<div class="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
	{#each serviceApps as app}
		<div
			class="flex flex-col justify-between rounded-2xl border-2 border-slate-200 bg-white p-6 shadow-sm transition-all hover:border-purple-400"
		>
			<div>
				<div class="mb-3 flex items-center justify-between">
					<div
						class="flex h-11 w-11 items-center justify-center rounded-2xl bg-purple-50 text-2xl text-purple-600"
					>
						<Icon icon="ph:puzzle-piece-bold" />
					</div>
					<button
						type="button"
						onclick={() => onEdit(app)}
						class="rounded-lg px-2.5 py-1 text-xs font-bold text-blue-600 transition hover:bg-blue-50"
					>
						수정
					</button>
				</div>
				<h3 class="text-xl font-black tracking-tight text-slate-900">{app.name}</h3>
				<div class="mt-3 space-y-1 text-xs text-slate-500">
					<p>
						<span class="font-bold text-slate-400">기반 엔진:</span>
						<span class="font-mono">{app.engine_id}</span>
					</p>
					<p class="truncate">
						<span class="font-bold text-slate-400">옵션:</span>
						<span class="font-mono">{JSON.stringify(app.config || {})}</span>
					</p>
				</div>
			</div>

			<div class="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
				<span
					class="rounded border px-2 py-0.5 text-[10px] font-bold {app.is_active !== false
						? 'border-emerald-200 bg-emerald-50 text-emerald-700'
						: 'border-slate-200 bg-slate-100 text-slate-500'}"
				>
					{app.is_active !== false ? '활성' : '비활성'}
				</span>
				<span class="font-mono text-xs text-slate-400">id: {app.id}</span>
			</div>
		</div>
	{/each}

	<button
		type="button"
		onclick={onCreate}
		class="group flex min-h-[180px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 p-8 text-center transition hover:border-purple-400 hover:bg-purple-50/30"
	>
		<Icon
			icon="ph:plus-circle-bold"
			class="mb-2 text-3xl text-slate-300 transition group-hover:text-purple-500"
		/>
		<span
			class="text-xs font-black text-slate-400 uppercase transition group-hover:text-purple-600"
			>새 서비스 앱 추가</span
		>
	</button>
</div>
