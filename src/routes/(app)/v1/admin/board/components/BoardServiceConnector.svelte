<script lang="ts">
	import {
		SERVICE_READ_POLICY_OPTIONS,
		SERVICE_WRITE_POLICY_OPTIONS
	} from '$lib/utils/servicePermission';
	import {
		getServiceEntryAppId,
		groupServiceAppsByRegistry,
		hasServiceAppId
	} from '$lib/services/serviceAdminHelper';
	import type {
		BoardFormState,
		ServiceAppItem,
		ServiceInstanceItem,
		ServiceRegistryItem
	} from './types';

	interface Props {
		editingBoard: BoardFormState;
		serviceInstances: ServiceInstanceItem[];
		serviceApps: ServiceAppItem[];
		serviceEngines: any[];
		serviceRegistries: ServiceRegistryItem[];
		serviceSearchQuery: string;
		onApplyBundlePreset: (bundleId: number | null) => void;
		onToggleServiceApp: (appId: number) => void;
		onMoveServiceApp: (idx: number, delta: number) => void;
		onSetServicePermission: (
			serviceId: string,
			field: 'read_policy' | 'write_policy',
			value: string
		) => void;
	}

	let {
		editingBoard = $bindable<BoardFormState>(),
		serviceInstances,
		serviceApps,
		serviceEngines,
		serviceRegistries,
		serviceSearchQuery = $bindable(''),
		onApplyBundlePreset,
		onToggleServiceApp,
		onMoveServiceApp,
		onSetServicePermission
	}: Props = $props();

	const groupedServiceApps = $derived(
		groupServiceAppsByRegistry(
			serviceApps,
			serviceEngines,
			serviceRegistries,
			serviceSearchQuery
		)
	);
</script>

<!-- 서비스 연결 (공통 번들 연결 + 이 게시판 전용 직접 조립) -->
<div class="space-y-4 rounded-2xl border-2 border-slate-200 bg-slate-50/70 p-4 sm:p-5">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div>
			<h4 class="text-xs font-black text-slate-800">
				게시판 서비스 연결 (댓글 · 반응 · 열람확인 · 업로드 등)
			</h4>
			<p class="text-[11px] text-slate-500">
				공통 번들을 연결하거나, 이 게시판에 필요한 서비스만 직접 체크해 순서를 지정할 수 있습니다.
			</p>
		</div>
		{#if (editingBoard.service_app_ids || []).length > 0}
			<span
				class="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-black text-blue-700"
			>
				직접 구성 우선 적용 중 ({editingBoard.service_app_ids.length}개)
			</span>
		{:else if editingBoard.service_instance_id}
			<span
				class="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-black text-rose-700"
			>
				공통 번들 적용 중
			</span>
		{/if}
	</div>

	<!-- 1) 공통 번들 선택 + 프리셋 불러오기 -->
	<div class="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-end">
		<div class="space-y-1 sm:col-span-8">
			<label for="board-service-bundle" class="block text-[11px] font-bold text-slate-600">
				공통 조립 번들 (여러 게시판에 동일 세트 일괄 적용 시)
			</label>
			<select
				id="board-service-bundle"
				bind:value={editingBoard.service_instance_id}
				class="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 transition focus:border-blue-600 focus:outline-none"
			>
				<option value={null}>연결 안 함</option>
				{#each serviceInstances as inst}
					<option value={inst.id}>{inst.name} (ID: {inst.id})</option>
				{/each}
			</select>
		</div>
		<div class="flex gap-2 sm:col-span-4">
			<button
				type="button"
				disabled={!editingBoard.service_instance_id}
				onclick={() => onApplyBundlePreset(editingBoard.service_instance_id)}
				class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-[11px] font-black text-slate-700 hover:bg-slate-100 disabled:opacity-40"
			>
				번들 구성을 프리셋으로 복사
			</button>
		</div>
	</div>

	<!-- 2) 이 게시판 전용 직접 조립 (선택 순서 + 카테고리별 그룹 체크) -->
	<div class="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5">
		<div class="flex flex-wrap items-center justify-between gap-2">
			<span class="text-xs font-black text-slate-800"
				>이 게시판 전용 서비스 직접 선택 (선택 시 번들보다 우선 적용)</span
			>
			{#if (editingBoard.service_app_ids || []).length > 0}
				<button
					type="button"
					onclick={() => (editingBoard.service_app_ids = [])}
					class="text-[11px] font-bold text-rose-500 hover:underline"
				>
					직접 선택 비우기 (공통 번들 사용)
				</button>
			{/if}
		</div>

		{#if (editingBoard.service_app_ids || []).length > 0}
			<div class="flex flex-wrap gap-1.5 rounded-xl border border-blue-100 bg-blue-50/50 p-2.5">
				{#each editingBoard.service_app_ids as entry, idx (getServiceEntryAppId(entry) + '-' + idx)}
					{@const appId = getServiceEntryAppId(entry)}
					{@const appObj = serviceApps.find((a) => a.id === appId)}
					{@const layoutDisplay = entry && typeof entry === 'object' ? entry.display : null}
					<div
						class="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-xs shadow-xs"
					>
						<span class="font-black text-blue-600">{idx + 1}.</span>
						<span class="font-bold text-slate-800">{appObj?.name || `모듈 #${appId}`}</span>
						{#if layoutDisplay && layoutDisplay !== 'block'}
							<span class="rounded bg-violet-50 px-1 py-0.5 text-[10px] font-black text-violet-600"
								>{layoutDisplay}</span
							>
						{/if}
						<button
							type="button"
							disabled={idx === 0}
							onclick={() => onMoveServiceApp(idx, -1)}
							class="px-1 text-[10px] font-black text-slate-500 hover:text-slate-900 disabled:opacity-30"
							title="앞으로"
						>
							◀
						</button>
						<button
							type="button"
							disabled={idx === editingBoard.service_app_ids.length - 1}
							onclick={() => onMoveServiceApp(idx, 1)}
							class="px-1 text-[10px] font-black text-slate-500 hover:text-slate-900 disabled:opacity-30"
							title="뒤로"
						>
							▶
						</button>
						<button
							type="button"
							onclick={() => onToggleServiceApp(appId)}
							class="px-1 text-[10px] font-black text-rose-500 hover:text-rose-700"
							title="제거"
						>
							✕
						</button>
					</div>
				{/each}
			</div>
		{/if}

		<input
			type="text"
			bind:value={serviceSearchQuery}
			placeholder="서비스 모듈 검색 (예: 댓글, 좋아요, 열람...)"
			class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
		/>

		{#if serviceApps.length === 0}
			<p class="py-3 text-center text-xs text-slate-400">
				등록된 3단계 서비스 인스턴스가 없습니다. (`/v1/admin/services`에서 먼저 생성하세요.)
			</p>
		{:else}
			<div class="max-h-64 space-y-3 overflow-y-auto pr-1">
				{#each groupedServiceApps as group (group.registryId)}
					<div class="space-y-1.5">
						<div class="flex items-center gap-2 text-[11px] font-black text-slate-500">
							<span class="rounded bg-slate-100 px-2 py-0.5 text-slate-700"
								>{group.registryName}</span
							>
							<span class="font-mono text-[10px] text-slate-400">({group.registryId})</span>
						</div>
						<div class="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
							{#each group.apps as app (app.id)}
								{@const checked = hasServiceAppId(editingBoard.service_app_ids, app.id)}
								<label
									class="flex cursor-pointer items-center gap-2.5 rounded-xl border p-2.5 text-xs transition {checked
										? 'border-blue-300 bg-blue-50/60'
										: 'border-slate-200 bg-white hover:border-slate-300'}"
								>
									<input
										type="checkbox"
										{checked}
										onchange={() => onToggleServiceApp(app.id)}
										class="h-4 w-4 rounded border-slate-300 text-blue-600"
									/>
									<div class="min-w-0 flex-1">
										<div class="truncate font-black text-slate-800">{app.name}</div>
										<div class="truncate font-mono text-[10px] text-slate-400">
											{app.engine_id}
										</div>
									</div>
								</label>
							{/each}
						</div>
					</div>
				{/each}
			</div>
		{/if}
	</div>
</div>

<!-- 인스턴스별 서비스앱 권한 예외 설정 (options.service_permissions) -->
{#if serviceRegistries.length > 0}
	<div class="space-y-3 rounded-2xl border-2 border-slate-200 bg-slate-50/70 p-4 sm:p-5">
		<div>
			<h4 class="text-xs font-black text-slate-800">
				인스턴스별 서비스앱 권한 예외 (options.service_permissions)
			</h4>
			<p class="text-[11px] text-slate-500">
				공용 번들을 공유하더라도 이 게시판에서만 특정 서비스의 조회·쓰기 정책을 다르게 덮어쓸 수
				있습니다.
			</p>
		</div>
		<div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
			{#each serviceRegistries as reg (reg.id)}
				{@const curPerm = editingBoard.options?.service_permissions?.[reg.id] || {}}
				<div class="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
					<div class="flex items-center justify-between gap-2">
						<span class="text-xs font-black text-slate-800">{reg.name}</span>
						<span class="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500"
							>{reg.id}</span
						>
					</div>
					<div class="grid grid-cols-2 gap-2">
						<select
							aria-label="{reg.name} 조회 정책"
							value={curPerm.read_policy || 'inherit'}
							onchange={(e) =>
								onSetServicePermission(reg.id, 'read_policy', e.currentTarget.value)}
							class="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-bold text-slate-700"
						>
							{#each SERVICE_READ_POLICY_OPTIONS as opt (opt.value)}
								<option value={opt.value}>{opt.label}</option>
							{/each}
						</select>
						<select
							aria-label="{reg.name} 쓰기 정책"
							value={curPerm.write_policy || 'inherit_read'}
							onchange={(e) =>
								onSetServicePermission(reg.id, 'write_policy', e.currentTarget.value)}
							class="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-bold text-slate-700"
						>
							{#each SERVICE_WRITE_POLICY_OPTIONS as opt (opt.value)}
								<option value={opt.value}>{opt.label}</option>
							{/each}
						</select>
					</div>
				</div>
			{/each}
		</div>
	</div>
{/if}
