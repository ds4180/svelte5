<script lang="ts">
	/**
	 * PageFooterView.svelte
	 * @description 페이지 하단 Footer 렌더러
	 * - options.footer_slug로 연결된 푸터 페이지(예: /page/footer01) 본문 렌더링
	 * - 푸터 본문에 {{키}}가 있으면 현재 페이지의 options(JSONB) 값으로 자동 치환
	 * - 치환에 쓰이지 않은 나머지 options(JSONB) 커스텀 속성은 푸터 하단 메타 바로 출력
	 */
	import SafeHtml from '$lib/components/SafeHtml.svelte';
	import type { PageFooterSnippet } from '$lib/api/page';

	interface Props {
		footerPage?: PageFooterSnippet | null;
		options?: Record<string, any> | null;
	}

	let { footerPage = null, options = null }: Props = $props();

	const RESERVED_KEYS = new Set(['footer_slug']);

	function escapeHtml(raw: string): string {
		return raw
			.replace(/&/g, '&amp;')
			.replace(/</g, '&lt;')
			.replace(/>/g, '&gt;')
			.replace(/"/g, '&quot;')
			.replace(/'/g, '&#39;');
	}

	const extraEntries = $derived.by(() => {
		if (!options || typeof options !== 'object') return [] as Array<{ key: string; value: string }>;
		return Object.entries(options)
			.filter(([k, v]) => !RESERVED_KEYS.has(k) && v !== null && v !== undefined && String(v).trim() !== '')
			.map(([key, v]) => ({
				key,
				value: typeof v === 'object' ? JSON.stringify(v) : String(v)
			}));
	});

	const resolvedFooter = $derived.by(() => {
		const rawHtml = footerPage?.content || '';
		const usedKeys = new Set<string>();
		let html = rawHtml;

		if (rawHtml && extraEntries.length > 0) {
			const map = new Map(extraEntries.map((e) => [e.key, e.value]));
			html = rawHtml.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (match, rawKey) => {
				const k = String(rawKey || '').trim();
				if (map.has(k)) {
					usedKeys.add(k);
					return escapeHtml(map.get(k) || '');
				}
				return match;
			});
		}

		const remainingMeta = extraEntries.filter((e) => !usedKeys.has(e.key));
		return { html, remainingMeta };
	});

	const hasContent = $derived(
		Boolean(resolvedFooter.html.trim() || resolvedFooter.remainingMeta.length > 0)
	);
</script>

{#if hasContent}
	<footer
		class="page-custom-footer mt-10 rounded-2xl border border-slate-200/90 bg-slate-50/70 px-5 py-5 sm:px-7 sm:py-6"
	>
		{#if resolvedFooter.html.trim()}
			<div class="footer-layout-body">
				<SafeHtml
					html={resolvedFooter.html}
					class="prose prose-slate prose-sm max-w-none prose-headings:font-bold prose-p:my-1.5 prose-p:leading-relaxed"
				/>
			</div>
		{/if}

		{#if resolvedFooter.remainingMeta.length > 0}
			<div
				class="flex flex-wrap items-center gap-2 {resolvedFooter.html.trim()
					? 'mt-4 border-t border-slate-200/80 pt-4'
					: ''}"
			>
				{#each resolvedFooter.remainingMeta as item (item.key)}
					<div
						class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs shadow-2xs"
					>
						<span class="font-black text-slate-500">{item.key}</span>
						<span class="text-slate-300">|</span>
						<span class="font-bold text-slate-800">{item.value}</span>
					</div>
				{/each}
			</div>
		{/if}
	</footer>
{/if}
