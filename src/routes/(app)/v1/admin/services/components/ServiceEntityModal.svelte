<script lang="ts">
	import Icon from '@iconify/svelte';
	import { fade, fly } from 'svelte/transition';
	import { AVAILABLE_SERVICE_PLUGINS } from '$lib/engines/loader';
	import {
		SERVICE_READ_POLICY_OPTIONS,
		SERVICE_WRITE_POLICY_OPTIONS
	} from '$lib/utils/servicePermission';
	import InstanceLayoutBuilder from './InstanceLayoutBuilder.svelte';

	interface Props {
		showModal: boolean;
		modalType: string;
		isEditMode: boolean;
		formData: any;
		registries: any[];
		engines: any[];
		serviceApps: any[];
		onClose: () => void;
		onSubmit: () => void;
	}

	let {
		showModal,
		modalType,
		isEditMode,
		formData = $bindable<any>({}),
		registries,
		engines,
		serviceApps,
		onClose,
		onSubmit
	}: Props = $props();

	const AVAILABLE_PLUGINS = AVAILABLE_SERVICE_PLUGINS;
</script>

<!-- 모달 다이얼로그 (생성/수정) -->
{#if showModal}
	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		transition:fade
		onclick={onClose}
		class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
	>
		<div
			transition:fly={{ y: 30 }}
			onclick={(e) => e.stopPropagation()}
			class="w-full {modalType === 'instance'
				? 'max-w-3xl'
				: 'max-w-xl'} flex max-h-[90vh] flex-col overflow-hidden rounded-3xl border-2 border-slate-200 bg-white shadow-2xl"
		>
			<header
				class="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-6 py-5 sm:px-8"
			>
				<div>
					<span class="text-[10px] font-black tracking-widest text-rose-600 uppercase"
						>Service Architecture</span
					>
					<h3 class="text-xl font-black text-slate-900">
						{#if modalType === 'registry'}
							1단계 · 서비스 분류(레지스트리) {isEditMode ? '수정' : '등록'}
						{:else if modalType === 'engine'}
							2단계 · 구현 엔진(플러그인) {isEditMode ? '수정' : '등록'}
						{:else if modalType === 'app'}
							3단계 · 엔진 인스턴스 {formData.id ? '수정' : '생성'}
						{:else}
							4단계 · 조립 번들(장착 세트) {formData.id ? '수정' : '생성'}
						{/if}
					</h3>
				</div>
				<button
					type="button"
					onclick={onClose}
					class="p-1 text-slate-400 hover:text-slate-700"
				>
					<Icon icon="ph:x-bold" class="text-xl" />
				</button>
			</header>

			<div class="space-y-5 overflow-y-auto p-6 sm:p-8">
				{#if modalType === 'registry'}
					<div>
						<label for="reg-id-input" class="mb-1.5 block text-xs font-black text-slate-700"
							>분류 ID (영문 키)</label
						>
						<input
							id="reg-id-input"
							type="text"
							bind:value={formData.id}
							disabled={isEditMode}
							class="w-full rounded-2xl border-2 border-slate-200 px-4 py-3 font-mono text-xs font-bold transition focus:border-rose-600 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
							placeholder="예: comment, upload, reaction"
						/>
					</div>
					<div>
						<label for="reg-name-input" class="mb-1.5 block text-xs font-black text-slate-700"
							>표시 이름</label
						>
						<input
							id="reg-name-input"
							type="text"
							bind:value={formData.name}
							class="w-full rounded-2xl border-2 border-slate-200 px-4 py-3 text-xs font-bold transition focus:border-rose-600 focus:outline-none"
							placeholder="예: 댓글 서비스"
						/>
					</div>
					<div>
						<label for="reg-desc-input" class="mb-1.5 block text-xs font-black text-slate-700"
							>설명</label
						>
						<textarea
							id="reg-desc-input"
							bind:value={formData.description}
							rows="2"
							class="w-full rounded-2xl border-2 border-slate-200 px-4 py-3 text-xs font-medium transition focus:border-rose-600 focus:outline-none"
							placeholder="이 서비스 분류의 역할을 간단히 입력하세요."
						></textarea>
					</div>
				{:else if modalType === 'engine'}
					<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
						<div>
							<label for="engine-id-input" class="mb-1.5 block text-xs font-black text-slate-700"
								>엔진 ID</label
							>
							<input
								id="engine-id-input"
								type="text"
								bind:value={formData.id}
								disabled={isEditMode}
								class="w-full rounded-2xl border-2 border-slate-200 px-4 py-3 font-mono text-xs font-bold transition focus:border-rose-600 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
								placeholder="예: comment_v1"
							/>
						</div>
						<div>
							<label for="engine-reg-select" class="mb-1.5 block text-xs font-black text-slate-700"
								>소속 서비스 분류</label
							>
							<select
								id="engine-reg-select"
								bind:value={formData.registry_id}
								disabled={isEditMode}
								class="w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-3 text-xs font-bold transition focus:border-rose-600 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
							>
								<option value="">-- 레지스트리 선택 --</option>
								{#each registries as r}
									<option value={r.id}>{r.name} ({r.id})</option>
								{/each}
							</select>
						</div>
					</div>
					<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
						<div>
							<label
								for="engine-plugin-input"
								class="mb-1.5 block text-xs font-black text-slate-700"
								>프론트엔드 플러그인 (Svelte)</label
							>
							<input
								id="engine-plugin-input"
								type="text"
								bind:value={formData.frontend_plugin}
								class="w-full rounded-2xl border-2 border-slate-200 px-4 py-3 font-mono text-xs font-bold transition focus:border-rose-600 focus:outline-none"
								placeholder="예: CommentEngine"
							/>
							<div class="mt-1.5 flex flex-wrap gap-1.5">
								{#each AVAILABLE_PLUGINS as pluginName}
									<button
										type="button"
										onclick={() => (formData.frontend_plugin = pluginName)}
										class="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-600 hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-700"
									>
										{pluginName}
									</button>
								{/each}
							</div>
						</div>
						<div>
							<label
								for="engine-version-input"
								class="mb-1.5 block text-xs font-black text-slate-700">버전</label
							>
							<input
								id="engine-version-input"
								type="text"
								bind:value={formData.version}
								class="w-full rounded-2xl border-2 border-slate-200 px-4 py-3 font-mono text-xs font-bold transition focus:border-rose-600 focus:outline-none"
								placeholder="1.0.0"
							/>
						</div>
					</div>
					<div>
						<label for="engine-schema-input" class="mb-1.5 block text-xs font-black text-slate-700"
							>설정 스키마 (config_schema JSON)</label
						>
						<textarea
							id="engine-schema-input"
							bind:value={formData.config_schema_str}
							rows="3"
							placeholder={'{}'}
							class="w-full rounded-2xl border-2 border-slate-200 bg-slate-50 p-3 font-mono text-xs transition focus:border-rose-600 focus:bg-white focus:outline-none"
						></textarea>
					</div>
					<label
						class="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700"
					>
						<input
							type="checkbox"
							bind:checked={formData.is_active}
							class="h-4 w-4 rounded border-slate-300 text-emerald-600"
						/>
						<span>엔진 활성화</span>
					</label>
				{:else if modalType === 'app'}
					<div>
						<label for="app-name-input" class="mb-1.5 block text-xs font-black text-slate-700"
							>모듈 이름</label
						>
						<input
							id="app-name-input"
							type="text"
							bind:value={formData.name}
							class="w-full rounded-2xl border-2 border-slate-200 px-4 py-3 text-xs font-bold transition focus:border-rose-600 focus:outline-none"
							placeholder="예: 자유게시판 댓글"
						/>
					</div>
					<div>
						<label for="app-engine-select" class="mb-1.5 block text-xs font-black text-slate-700"
							>기반 구현 엔진</label
						>
						<select
							id="app-engine-select"
							bind:value={formData.engine_id}
							class="w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-3 text-xs font-bold transition focus:border-rose-600 focus:outline-none"
						>
							<option value="">-- 기본 엔진 선택 --</option>
							{#each engines as e}
								<option value={e.id}
									>{e.id} ({e.frontend_plugin || '플러그인 미지정'} · {e.version || 'v1'})</option
								>
							{/each}
						</select>
					</div>
					<!-- 권한 상속 및 예외 정책 (선택형 UI) -->
					<div class="space-y-3 rounded-2xl border-2 border-slate-200 bg-slate-50/70 p-4">
						<div class="flex items-center justify-between">
							<span class="text-xs font-black text-slate-800">권한 정책 (호스트 상속 / 선택형)</span
							>
							<span class="text-[11px] font-bold text-slate-400">config.permissions 자동 반영</span>
						</div>
						<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
							<div>
								<label
									for="app-read-policy"
									class="mb-1 block text-[11px] font-black text-slate-600">조회(Read) 정책</label
								>
								<select
									id="app-read-policy"
									bind:value={formData.perm_read_policy}
									class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold focus:border-rose-600 focus:outline-none"
								>
									{#each SERVICE_READ_POLICY_OPTIONS as opt (opt.value)}
										<option value={opt.value}>{opt.label}</option>
									{/each}
								</select>
							</div>
							<div>
								<label
									for="app-write-policy"
									class="mb-1 block text-[11px] font-black text-slate-600"
									>쓰기/실행(Write) 정책</label
								>
								<select
									id="app-write-policy"
									bind:value={formData.perm_write_policy}
									class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold focus:border-rose-600 focus:outline-none"
								>
									{#each SERVICE_WRITE_POLICY_OPTIONS as opt (opt.value)}
										<option value={opt.value}>{opt.label}</option>
									{/each}
								</select>
							</div>
						</div>

						{#if formData.perm_read_policy === 'custom' || formData.perm_write_policy === 'custom'}
							<div class="grid grid-cols-1 gap-3 border-t border-slate-200 pt-3 sm:grid-cols-2">
								<div>
									<label
										for="app-min-read-rank"
										class="mb-1 block text-[11px] font-bold text-slate-600"
										>최소 조회 랭크 (0~9)</label
									>
									<input
										id="app-min-read-rank"
										type="number"
										min="0"
										max="9"
										bind:value={formData.perm_min_read_rank}
										class="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold"
									/>
								</div>
								<div>
									<label
										for="app-min-write-rank"
										class="mb-1 block text-[11px] font-bold text-slate-600"
										>최소 쓰기 랭크 (0~9)</label
									>
									<input
										id="app-min-write-rank"
										type="number"
										min="0"
										max="9"
										bind:value={formData.perm_min_write_rank}
										class="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold"
									/>
								</div>
								<div>
									<label
										for="app-allow-groups"
										class="mb-1 block text-[11px] font-bold text-slate-600"
										>허용 그룹 (쉼표 구분)</label
									>
									<input
										id="app-allow-groups"
										type="text"
										bind:value={formData.perm_allow_groups_str}
										placeholder="예: 운수팀, 배차담당"
										class="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold"
									/>
								</div>
								<div>
									<label
										for="app-deny-groups"
										class="mb-1 block text-[11px] font-bold text-slate-600"
										>차단 그룹 (쉼표 구분)</label
									>
									<input
										id="app-deny-groups"
										type="text"
										bind:value={formData.perm_deny_groups_str}
										placeholder="예: 휴직자"
										class="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold"
									/>
								</div>
							</div>
						{/if}
					</div>

					<div>
						<label for="app-config-input" class="mb-1.5 block text-xs font-black text-slate-700"
							>모듈 옵션 설정 (JSON)</label
						>
						<textarea
							id="app-config-input"
							bind:value={formData.config_str}
							rows="5"
							placeholder={'{\n  "maxDepth": 3\n}'}
							class="w-full rounded-2xl border-2 border-slate-200 bg-slate-50 p-4 font-mono text-xs transition focus:border-rose-600 focus:bg-white focus:outline-none"
						></textarea>
					</div>
					<label
						class="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700"
					>
						<input
							type="checkbox"
							bind:checked={formData.is_active}
							class="h-4 w-4 rounded border-slate-300 text-purple-600"
						/>
						<span>모듈 활성화</span>
					</label>
				{:else if modalType === 'instance'}
					<div>
						<label for="bundle-name-input" class="mb-1.5 block text-xs font-black text-slate-700"
							>번들 명칭</label
						>
						<input
							id="bundle-name-input"
							type="text"
							bind:value={formData.name}
							class="w-full rounded-2xl border-2 border-slate-200 px-4 py-3 text-xs font-bold transition focus:border-rose-600 focus:outline-none"
							placeholder="예: 표준 게시판 플러그인 세트"
						/>
					</div>

					<InstanceLayoutBuilder bind:layoutRows={formData.layout_rows} {serviceApps} />

					<label
						class="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700"
					>
						<input
							type="checkbox"
							bind:checked={formData.is_active}
							class="h-4 w-4 rounded border-slate-300 text-rose-600"
						/>
						<span>번들 활성화</span>
					</label>
				{/if}
			</div>

			<footer
				class="flex justify-end gap-2.5 border-t border-slate-100 bg-slate-50 px-6 py-4 sm:px-8"
			>
				<button
					type="button"
					onclick={onClose}
					class="rounded-2xl border-2 border-slate-200 bg-white px-5 py-2.5 text-xs font-black text-slate-600 transition hover:border-slate-400"
				>
					취소
				</button>
				<button
					type="button"
					onclick={onSubmit}
					class="rounded-2xl bg-rose-600 px-6 py-2.5 text-xs font-black text-white shadow-sm transition hover:bg-rose-700"
				>
					저장하기
				</button>
			</footer>
		</div>
	</div>
{/if}
