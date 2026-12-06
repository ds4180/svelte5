<script lang="ts">
	import { RANK_LEVELS } from '$lib/config/rank';
	import PushOptionSection from '$lib/components/PushOptionSection.svelte';
	import Icon from '@iconify/svelte';
	import BoardServiceConnector from './BoardServiceConnector.svelte';
	import BoardCustomFieldsEditor from './BoardCustomFieldsEditor.svelte';
	import BoardOptionsEditor from './BoardOptionsEditor.svelte';
	import {
		BOARD_PUSH_OPTION_ITEMS,
		type BoardFormState,
		type MetaModeKey,
		type ServiceAppItem,
		type ServiceInstanceItem,
		type ServiceRegistryItem
	} from './types';

	interface Props {
		editingBoard: BoardFormState;
		serviceInstances: ServiceInstanceItem[];
		serviceApps: ServiceAppItem[];
		serviceEngines: any[];
		serviceRegistries: ServiceRegistryItem[];
		serviceSearchQuery: string;
		fieldsJsonMode: boolean;
		fieldsJsonText: string;
		optionsJsonMode: boolean;
		optionsJsonText: string;
		onSetBoardOptionFlag: (key: string, checked: boolean) => void;
		onApplyBundlePreset: (bundleId: number | null) => void;
		onToggleServiceApp: (appId: number) => void;
		onMoveServiceApp: (idx: number, delta: number) => void;
		onSetServicePermission: (
			serviceId: string,
			field: 'read_policy' | 'write_policy',
			value: string
		) => void;
		onToggleFieldsJsonMode: () => void;
		onAddCustomField: () => void;
		onRemoveCustomField: (idx: number) => void;
		onToggleOptionsJsonMode: () => void;
		onAddOptionEntry: () => void;
		onUpdateOptionEntry: (
			oldKey: string,
			newKey: string,
			entry: { label: string; type: string; value: any; dynamic_form: boolean; raw?: any }
		) => void;
		onRemoveOptionEntry: (key: string) => void;
		onSyncOptions: (nextOpts: Record<string, any>) => void;
		onToggleMetaKey: (modeKey: MetaModeKey, metaKey: string) => void;
		onSetAllMetaKeys: (modeKey: MetaModeKey, enabled: boolean) => void;
		onSave: () => void;
		onCancel: () => void;
	}

	let {
		editingBoard = $bindable<BoardFormState>(),
		serviceInstances,
		serviceApps,
		serviceEngines,
		serviceRegistries,
		serviceSearchQuery = $bindable(''),
		fieldsJsonMode,
		fieldsJsonText = $bindable('[]'),
		optionsJsonMode,
		optionsJsonText = $bindable('{}'),
		onSetBoardOptionFlag,
		onApplyBundlePreset,
		onToggleServiceApp,
		onMoveServiceApp,
		onSetServicePermission,
		onToggleFieldsJsonMode,
		onAddCustomField,
		onRemoveCustomField,
		onToggleOptionsJsonMode,
		onAddOptionEntry,
		onUpdateOptionEntry,
		onRemoveOptionEntry,
		onSyncOptions,
		onToggleMetaKey,
		onSetAllMetaKeys,
		onSave,
		onCancel
	}: Props = $props();
</script>

<!-- 탭 2: 생성/수정 폼 카드 -->
<div class="max-w-4xl rounded-3xl border-2 border-slate-200 bg-white p-6 shadow-sm sm:p-10">
	<div
		class="mb-8 flex flex-wrap items-baseline justify-between gap-3 border-b-2 border-slate-100 pb-4"
	>
		<div>
			<h3 class="text-2xl font-black tracking-tight text-slate-900">
				{editingBoard.id
					? `게시판 인스턴스 수정: ${editingBoard.name}`
					: '새 게시판 인스턴스 설계 및 등록'}
			</h3>
			<p class="mt-1 text-xs font-bold text-slate-400">
				경로(Slug)와 명칭, 레이아웃 규격을 지정하여 새 게시판 서비스를 즉시 활성화합니다.
			</p>
		</div>
		{#if editingBoard.id && editingBoard.slug}
			<a
				href="/v1/app/board/{editingBoard.slug}"
				class="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-black text-blue-700 transition hover:bg-blue-600 hover:text-white"
			>
				<span>게시판 바로가기</span>
				<Icon icon="ph:arrow-square-out-bold" class="text-xs" />
			</a>
		{/if}
	</div>

	<div class="space-y-6">
		<div class="grid grid-cols-1 gap-5 sm:grid-cols-2">
			<div class="space-y-1.5">
				<label for="board-slug-input" class="block text-xs font-black tracking-wide text-slate-700">
					게시판 주소 (Slug / ID) <span class="text-rose-500">*</span>
				</label>
				<input
					id="board-slug-input"
					type="text"
					bind:value={editingBoard.slug}
					class="w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 py-3 font-mono text-xs font-bold text-blue-600 transition focus:border-blue-600 focus:bg-white focus:outline-none"
					placeholder="예: notice, free, gallery, qna"
				/>
				<p class="text-[11px] text-slate-400">URL 경로(/v1/app/board/[slug])로 사용됩니다.</p>
			</div>

			<div class="space-y-1.5">
				<label for="board-name-input" class="block text-xs font-black tracking-wide text-slate-700">
					게시판 공식 명칭 <span class="text-rose-500">*</span>
				</label>
				<input
					id="board-name-input"
					type="text"
					bind:value={editingBoard.name}
					class="w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 py-3 text-xs font-bold text-slate-800 transition focus:border-blue-600 focus:bg-white focus:outline-none"
					placeholder="예: 전사 공지사항"
				/>
				<p class="text-[11px] text-slate-400">화면 상단 및 메뉴에 노출되는 한글 명칭입니다.</p>
			</div>
		</div>

		<div class="space-y-1.5">
			<label for="board-desc-input" class="block text-xs font-black tracking-wide text-slate-700"
				>게시판 상세 설명</label
			>
			<input
				id="board-desc-input"
				type="text"
				bind:value={editingBoard.description}
				class="w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-3 text-xs font-bold text-slate-800 transition focus:border-blue-600 focus:outline-none"
				placeholder="사용자 및 임직원에게 안내할 게시판의 역할과 이용 수칙"
			/>
		</div>

		<div class="grid grid-cols-1 gap-5 sm:grid-cols-2">
			<div class="space-y-1.5">
				<label
					for="board-layout-select"
					class="block text-xs font-black tracking-wide text-slate-700">표준 레이아웃 스타일</label
				>
				<select
					id="board-layout-select"
					bind:value={editingBoard.layout_type}
					class="w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-3 text-xs font-bold text-slate-800 transition focus:border-blue-600 focus:outline-none"
				>
					<option value="list">리스트형 (일반 텍스트 목록 표준)</option>
					<option value="gallery">갤러리형 (현장 사진·이미지 썸네일 카드)</option>
					<option value="blog">블로그형 (피드 본문 요약 카드)</option>
				</select>
			</div>

			<div class="space-y-1.5">
				<label for="board-items-input" class="block text-xs font-black tracking-wide text-slate-700"
					>페이지당 기본 노출 건수</label
				>
				<input
					id="board-items-input"
					type="number"
					bind:value={editingBoard.items_per_page}
					class="w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-3 text-xs font-bold text-slate-800 transition focus:border-blue-600 focus:outline-none"
				/>
			</div>
		</div>

		<div class="grid grid-cols-1 gap-5 sm:grid-cols-2">
			<div class="space-y-1.5">
				<label
					for="board-read-rank-select"
					class="block text-xs font-black tracking-wide text-slate-700"
					>읽기 최소 권한 (min_read_rank)</label
				>
				<select
					id="board-read-rank-select"
					bind:value={editingBoard.min_read_rank}
					class="w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-3 text-xs font-bold text-slate-800 transition focus:border-blue-600 focus:outline-none"
				>
					{#each RANK_LEVELS as r (r.val)}
						<option value={r.val}>Lv.{r.val}</option>
					{/each}
				</select>
			</div>

			<div class="space-y-1.5">
				<label
					for="board-write-rank-select"
					class="block text-xs font-black tracking-wide text-slate-700"
					>쓰기/수정 최소 권한 (min_write_rank)</label
				>
				<select
					id="board-write-rank-select"
					bind:value={editingBoard.min_write_rank}
					class="w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-3 text-xs font-bold text-slate-800 transition focus:border-blue-600 focus:outline-none"
				>
					{#each RANK_LEVELS as r (r.val)}
						<option value={r.val}>Lv.{r.val}</option>
					{/each}
				</select>
			</div>
		</div>

		<div
			class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
		>
			<label class="flex cursor-pointer items-center gap-2">
				<input
					type="checkbox"
					bind:checked={editingBoard.is_active}
					class="checkbox checkbox-sm checkbox-primary"
				/>
				<span class="text-xs font-bold text-slate-700">게시판 활성화 (is_active)</span>
			</label>
			<a
				href="/v1/admin/group-manage"
				class="inline-flex items-center gap-1 text-xs font-black text-blue-600 hover:underline"
			>
				<Icon icon="ph:shield-check-bold" class="text-sm" />
				<span>그룹별 허용/차단(allow/deny) 세부 관리 →</span>
			</a>
		</div>

		<!-- 🔔 웹 푸시 알림 연동 옵션 (공용 컴포넌트) -->
		<PushOptionSection
			subtitle="새 게시글이나 댓글이 등록될 때 모바일·PC 구독자에게 백그라운드 푸시 알림을 발송합니다."
			options={editingBoard.options}
			items={BOARD_PUSH_OPTION_ITEMS}
			onToggle={onSetBoardOptionFlag}
		/>

		<BoardServiceConnector
			bind:editingBoard
			{serviceInstances}
			{serviceApps}
			{serviceEngines}
			{serviceRegistries}
			bind:serviceSearchQuery
			{onApplyBundlePreset}
			{onToggleServiceApp}
			{onMoveServiceApp}
			{onSetServicePermission}
		/>

		<BoardCustomFieldsEditor
			bind:fieldsDef={editingBoard.fields_def}
			{fieldsJsonMode}
			bind:fieldsJsonText
			onToggleJsonMode={onToggleFieldsJsonMode}
			onAddField={onAddCustomField}
			onRemoveField={onRemoveCustomField}
		/>

		<BoardOptionsEditor
			options={editingBoard.options}
			{optionsJsonMode}
			bind:optionsJsonText
			onToggleJsonMode={onToggleOptionsJsonMode}
			onAddOption={onAddOptionEntry}
			onUpdateOption={onUpdateOptionEntry}
			onRemoveOption={onRemoveOptionEntry}
			{onSyncOptions}
			{onToggleMetaKey}
			{onSetAllMetaKeys}
		/>

		<div class="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-6">
			<button
				onclick={onSave}
				class="rounded-2xl bg-blue-600 px-6 py-3 text-xs font-black tracking-wider text-white uppercase shadow-md transition hover:bg-blue-700"
			>
				{editingBoard.id ? '게시판 설정 저장하기' : '새 게시판 인스턴스 활성화'}
			</button>

			<button
				onclick={onCancel}
				class="rounded-2xl border-2 border-slate-200 px-5 py-3 text-xs font-black text-slate-600 uppercase transition hover:bg-slate-50"
			>
				목록으로 돌아가기
			</button>
		</div>
	</div>
</div>
