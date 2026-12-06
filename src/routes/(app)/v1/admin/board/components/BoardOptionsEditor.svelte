<script lang="ts">
	import {
		DEFAULT_POST_CATEGORIES,
		POST_META_CATALOG
	} from '../../../app/board/layouts/boardUtils';
	import type { BoardOptionEntry, MetaModeKey } from './types';

	interface Props {
		options: Record<string, any>;
		optionsJsonMode: boolean;
		optionsJsonText: string;
		onToggleJsonMode: () => void;
		onAddOption: () => void;
		onUpdateOption: (
			oldKey: string,
			newKey: string,
			entry: { label: string; type: string; value: any; dynamic_form: boolean; raw?: any }
		) => void;
		onRemoveOption: (key: string) => void;
		onSyncOptions: (nextOpts: Record<string, any>) => void;
		onToggleMetaKey: (modeKey: MetaModeKey, metaKey: string) => void;
		onSetAllMetaKeys: (modeKey: MetaModeKey, enabled: boolean) => void;
	}

	let {
		options,
		optionsJsonMode,
		optionsJsonText = $bindable('{}'),
		onToggleJsonMode,
		onAddOption,
		onUpdateOption,
		onRemoveOption,
		onSyncOptions,
		onToggleMetaKey,
		onSetAllMetaKeys
	}: Props = $props();

	const optionEntries = $derived.by<BoardOptionEntry[]>(() => {
		const opts = options && typeof options === 'object' ? options : {};
		return Object.entries(opts)
			.filter(
				([key]) =>
					key !== 'view_meta_keys' &&
					key !== 'write_meta_keys' &&
					key !== 'admin_groups' &&
					key !== 'categories' &&
					key !== 'service_permissions'
			)
			.map(([key, raw]) => {
				const isObj =
					raw !== null &&
					typeof raw === 'object' &&
					!Array.isArray(raw) &&
					('value' in raw || 'type' in raw);
				if (isObj) {
					const inferredType =
						raw.type ||
						(typeof raw.value === 'boolean'
							? 'toggle'
							: typeof raw.value === 'number'
								? 'slider'
								: 'text');
					return {
						key,
						label: String(raw.label ?? raw.title ?? ''),
						type: inferredType,
						value:
							raw.value ?? (inferredType === 'toggle' ? false : inferredType === 'slider' ? 0 : ''),
						dynamic_form:
							raw.dynamic_form !== false &&
							raw.show_in_dynamic_form !== false &&
							raw.visible !== false,
						raw
					};
				}
				const inferredType =
					typeof raw === 'boolean' ? 'toggle' : typeof raw === 'number' ? 'slider' : 'text';
				return {
					key,
					label: '',
					type: inferredType,
					value: raw ?? '',
					dynamic_form: true,
					raw: null
				};
			});
	});

	function isMetaKeyEnabled(modeKey: MetaModeKey, metaKey: string): boolean {
		const list = options?.[modeKey];
		if (!Array.isArray(list)) return true;
		return list.includes(metaKey);
	}
</script>

<!-- 게시판 리스트 전역 옵션 (options JSON) -->
<div class="space-y-3 rounded-2xl border-2 border-slate-200 bg-slate-50/70 p-4 sm:p-5">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div>
			<h4 class="text-xs font-black text-slate-800">게시판 리스트 전역 옵션 (options JSON)</h4>
			<p class="text-[11px] text-slate-500">
				목록·상세 전역 동작과 우측 다이나믹 폼 표시 여부(<code class="font-mono">dynamic_form</code
				>)를 설정합니다.
			</p>
		</div>
		<div class="flex items-center gap-2">
			<button
				type="button"
				onclick={onToggleJsonMode}
				class="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
			>
				{optionsJsonMode ? '폼 빌더로 보기' : 'JSON 직접 편집'}
			</button>
			{#if !optionsJsonMode}
				<button
					type="button"
					onclick={onAddOption}
					class="rounded-xl bg-blue-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-blue-700"
				>
					+ 옵션 추가
				</button>
			{/if}
		</div>
	</div>

	{#if optionsJsonMode}
		<textarea
			bind:value={optionsJsonText}
			rows="5"
			class="w-full rounded-xl border-2 border-slate-200 bg-white p-3 font-mono text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
		></textarea>
	{:else if optionEntries.length === 0}
		<p
			class="rounded-xl border border-dashed border-slate-300 bg-white py-4 text-center text-xs text-slate-400"
		>
			정의된 세부 옵션이 없습니다. `+ 옵션 추가`로 항목을 추가하세요.
		</p>
	{:else}
		<div class="space-y-2">
			{#each optionEntries as entry (entry.key)}
				<div
					class="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-white p-2.5 sm:grid-cols-12 sm:items-center"
				>
					<input
						type="text"
						value={entry.key}
						onchange={(e) => onUpdateOption(entry.key, e.currentTarget.value, entry)}
						placeholder="키 (예: use_comment)"
						class="rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-xs sm:col-span-3"
					/>
					<input
						type="text"
						value={entry.label}
						onchange={(e) =>
							onUpdateOption(entry.key, entry.key, {
								...entry,
								label: e.currentTarget.value
							})}
						placeholder="한글 라벨 (예: 댓글 허용)"
						class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs sm:col-span-3"
					/>
					<select
						value={entry.type}
						onchange={(e) => {
							const nextType = e.currentTarget.value;
							const nextVal =
								nextType === 'toggle'
									? Boolean(entry.value)
									: nextType === 'slider'
										? Number(entry.value || 0)
										: String(entry.value ?? '');
							onUpdateOption(entry.key, entry.key, {
								...entry,
								type: nextType,
								value: nextVal
							});
						}}
						class="rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-bold sm:col-span-2"
					>
						<option value="toggle">토글</option>
						<option value="slider">슬라이더</option>
						<option value="text">텍스트</option>
					</select>
					<div class="flex items-center sm:col-span-2">
						{#if entry.type === 'toggle'}
							<label
								class="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-slate-700"
							>
								<input
									type="checkbox"
									checked={Boolean(entry.value)}
									onchange={(e) =>
										onUpdateOption(entry.key, entry.key, {
											...entry,
											value: e.currentTarget.checked
										})}
									class="h-4 w-4 rounded border-slate-300 text-blue-600"
								/>
								<span>{entry.value ? '활성' : '비활성'}</span>
							</label>
						{:else if entry.type === 'slider'}
							<input
								type="number"
								value={Number(entry.value || 0)}
								onchange={(e) =>
									onUpdateOption(entry.key, entry.key, {
										...entry,
										value: Number(e.currentTarget.value)
									})}
								class="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
							/>
						{:else}
							<input
								type="text"
								value={String(entry.value ?? '')}
								onchange={(e) =>
									onUpdateOption(entry.key, entry.key, {
										...entry,
										value: e.currentTarget.value
									})}
								placeholder="기본값"
								class="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
							/>
						{/if}
					</div>
					<label
						class="inline-flex cursor-pointer items-center justify-center gap-1 text-[11px] font-bold text-slate-600 sm:col-span-1"
						title="우측 다이나믹 폼에 표시"
					>
						<input
							type="checkbox"
							checked={entry.dynamic_form}
							onchange={(e) =>
								onUpdateOption(entry.key, entry.key, {
									...entry,
									dynamic_form: e.currentTarget.checked
								})}
							class="h-3.5 w-3.5 rounded border-slate-300 text-emerald-600"
						/>
						<span class="sm:hidden">동적폼</span>
					</label>
					<button
						type="button"
						onclick={() => onRemoveOption(entry.key)}
						class="rounded-lg px-2 py-1.5 text-xs font-bold text-rose-500 hover:bg-rose-50 sm:col-span-1"
						title="옵션 삭제"
					>
						삭제
					</button>
				</div>
			{/each}
		</div>
	{/if}

	<!-- 게시판 카테고리 목록 설정 -->
	<div class="rounded-xl border border-slate-200 bg-white p-3.5">
		<label for="board-categories" class="mb-1 block text-xs font-black text-slate-800">
			게시판 카테고리 목록 (<code class="font-mono">categories</code>)
		</label>
		<p class="mb-2 text-[11px] text-slate-500">
			목록 필터 탭과 글 작성·상세 Dynamic Form의 카테고리 선택지에 표시할 항목입니다. (쉼표로 구분,
			비우면 기본 6종 적용)
		</p>
		<input
			id="board-categories"
			type="text"
			value={Array.isArray(options?.categories)
				? options.categories.join(', ')
				: options?.categories || DEFAULT_POST_CATEGORIES.join(', ')}
			onchange={(e) => {
				const list = e.currentTarget.value
					.split(',')
					.map((s) => s.trim())
					.filter(Boolean);
				onSyncOptions({ ...(options || {}), categories: list });
			}}
			placeholder="예: 공지, 긴급, 필독, 안전, 정비, 일반"
			class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
		/>
	</div>

	<!-- 게시판 전용 관리자 그룹 (주그룹/부그룹 위임) -->
	<div class="rounded-xl border border-slate-200 bg-white p-3.5">
		<label for="board-admin-groups" class="mb-1 block text-xs font-black text-slate-800">
			게시판 전용 관리자 그룹 (<code class="font-mono">admin_groups</code>)
		</label>
		<p class="mb-2 text-[11px] text-slate-500">
			기본 게시판 관리자 랭크는 상위 앱(<code class="font-mono">board</code>)의
			<strong>쓰기 최소 랭크(<code class="font-mono">min_write_rank</code>)</strong> 설정과 같으며,
			추가로 여기에 입력한 주그룹/부그룹 소속 사원에게도 이 게시판의 상단고정·메타편집·비밀글 열람·게시물
			관리 권한을 위임할 수 있습니다. (쉼표로 구분)
		</p>
		<input
			id="board-admin-groups"
			type="text"
			value={Array.isArray(options?.admin_groups)
				? options.admin_groups.join(', ')
				: options?.admin_groups || ''}
			onchange={(e) => {
				const list = e.currentTarget.value
					.split(',')
					.map((s) => s.trim())
					.filter(Boolean);
				onSyncOptions({ ...(options || {}), admin_groups: list });
			}}
			placeholder="예: NOTICE_MANAGER, 안전관리팀"
			class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
		/>
	</div>

	<!-- 게시물 메타 Dynamic Form 노출 체크박스 매트릭스 -->
	<div class="mt-4 rounded-xl border border-slate-200 bg-white p-3.5">
		<div class="mb-3 flex flex-wrap items-center justify-between gap-2">
			<div>
				<h5 class="text-xs font-black text-slate-800">게시물 메타 Dynamic Form 노출 설정</h5>
				<p class="text-[11px] text-slate-500">
					체크박스를 클릭하면 위 options JSON의 <code class="font-mono">write_meta_keys</code>
					/ <code class="font-mono">view_meta_keys</code>에 자동 반영됩니다.
				</p>
			</div>
			<div class="flex flex-wrap items-center gap-1.5 text-[11px]">
				<button
					type="button"
					onclick={() => onSetAllMetaKeys('write_meta_keys', true)}
					class="rounded-lg bg-slate-100 px-2 py-1 font-bold text-slate-700 hover:bg-slate-200"
					>작성 전체</button
				>
				<button
					type="button"
					onclick={() => onSetAllMetaKeys('write_meta_keys', false)}
					class="rounded-lg bg-slate-100 px-2 py-1 font-bold text-slate-500 hover:bg-slate-200"
					>작성 해제</button
				>
				<button
					type="button"
					onclick={() => onSetAllMetaKeys('view_meta_keys', true)}
					class="rounded-lg bg-blue-50 px-2 py-1 font-bold text-blue-700 hover:bg-blue-100"
					>상세 전체</button
				>
				<button
					type="button"
					onclick={() => onSetAllMetaKeys('view_meta_keys', false)}
					class="rounded-lg bg-blue-50 px-2 py-1 font-bold text-blue-500 hover:bg-blue-100"
					>상세 해제</button
				>
			</div>
		</div>

		<div class="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
			{#each POST_META_CATALOG as item (item.key)}
				<div
					class="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/60 px-2.5 py-1.5 text-xs"
				>
					<div class="min-w-0">
						<div class="truncate font-bold text-slate-800">{item.label}</div>
						<div class="truncate font-mono text-[10px] text-slate-400">
							{item.key}{item.adminOnly ? ' · 관리자' : ''}
						</div>
					</div>
					<div class="flex shrink-0 items-center gap-2">
						<label
							class="inline-flex cursor-pointer items-center gap-1 text-[11px] font-bold text-slate-600"
						>
							<input
								type="checkbox"
								checked={isMetaKeyEnabled('write_meta_keys', item.key)}
								onchange={() => onToggleMetaKey('write_meta_keys', item.key)}
								class="checkbox checkbox-xs"
							/>
							<span>작성</span>
						</label>
						<label
							class="inline-flex cursor-pointer items-center gap-1 text-[11px] font-bold text-blue-700"
						>
							<input
								type="checkbox"
								checked={isMetaKeyEnabled('view_meta_keys', item.key)}
								onchange={() => onToggleMetaKey('view_meta_keys', item.key)}
								class="checkbox checkbox-xs checkbox-primary"
							/>
							<span>상세</span>
						</label>
					</div>
				</div>
			{/each}
		</div>
	</div>
</div>
