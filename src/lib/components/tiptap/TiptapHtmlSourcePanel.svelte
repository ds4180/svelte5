<script lang="ts">
	/**
	 * TiptapHtmlSourcePanel.svelte
	 * @description TipTap HTML 소스 직접 편집 패널
	 */
	import Icon from '@iconify/svelte';

	let {
		draft = $bindable(''),
		onCopy,
		onCancel,
		onApply
	}: {
		draft?: string;
		onCopy: () => void;
		onCancel: () => void;
		onApply: () => void;
	} = $props();
</script>

<div class="flex flex-1 flex-col overflow-hidden rounded-b-2xl bg-slate-950">
	<div
		class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-4 py-2 text-xs text-slate-300"
	>
		<div class="flex items-center gap-2">
			<span
				class="inline-flex items-center gap-1 rounded-md bg-blue-600/20 px-2 py-0.5 font-mono text-[11px] font-bold text-blue-300"
			>
				&lt;/&gt; HTML 소스
			</span>
			<span class="text-[11px] text-slate-400">{draft.length.toLocaleString()}자</span>
		</div>
		<div class="flex items-center gap-1.5">
			<button
				type="button"
				onclick={onCopy}
				class="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-slate-200 transition hover:bg-slate-700"
			>
				<Icon icon="ph:copy-bold" class="h-3.5 w-3.5" />
				<span>HTML 복사</span>
			</button>
			<button
				type="button"
				onclick={onCancel}
				class="rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-slate-300 transition hover:bg-slate-700"
			>
				취소
			</button>
			<button
				type="button"
				onclick={onApply}
				class="rounded-lg bg-blue-600 px-3 py-1 text-[11px] font-black text-white transition hover:bg-blue-500"
			>
				에디터에 적용
			</button>
		</div>
	</div>
	<textarea
		bind:value={draft}
		spellcheck="false"
		class="min-h-[420px] w-full flex-1 resize-y bg-slate-950 p-4 font-mono text-xs leading-relaxed text-emerald-300 outline-none selection:bg-blue-600/40"
		placeholder="<p>HTML 소스를 확인하거나 직접 수정할 수 있습니다.</p>"
	></textarea>
</div>
