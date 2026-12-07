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
	<footer class="page-custom-footer mt-12 border-t-2 border-slate-200 pt-6">
		{#if resolvedFooter.html.trim()}
			<div class="footer-layout-body">
				<SafeHtml
					html={resolvedFooter.html}
					class="prose prose-slate prose-sm max-w-none"
				/>
			</div>
		{/if}

		{#if resolvedFooter.remainingMeta.length > 0}
			<div
				class="flex flex-wrap items-center gap-2 {resolvedFooter.html.trim()
					? 'mt-4 border-t border-slate-100 pt-3'
					: ''}"
			>
				{#each resolvedFooter.remainingMeta as item (item.key)}
					<div
						class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px]"
					>
						<span class="font-bold text-slate-500">{item.key}</span>
						<span class="text-slate-300">|</span>
						<span class="font-semibold text-slate-700">{item.value}</span>
					</div>
				{/each}
			</div>
		{/if}
	</footer>
{/if}

<style>
	.footer-layout-body :global(table) {
		width: 100%;
		border-collapse: collapse;
		margin: 0.25rem 0;
		border: none !important;
	}
	.footer-layout-body :global(th),
	.footer-layout-body :global(td) {
		border: none !important;
		background: transparent !important;
		padding: 0.45rem 0.75rem 0.45rem 0;
		vertical-align: top;
	}
	.footer-layout-body :global(p) {
		margin-top: 0.2rem;
		margin-bottom: 0.2rem;
		line-height: 1.65;
	}
	.footer-layout-body :global(hr) {
		margin: 0.75rem 0;
		border-color: #e2e8f0;
	}
	.footer-layout-body :global(a) {
		text-decoration: none;
		font-weight: 600;
	}
	.footer-layout-body :global(a:hover) {
		text-decoration: underline;
	}
	.footer-layout-body :global(img) {
		display: inline-block;
		margin: 0 0.4rem 0 0;
		vertical-align: middle;
	}
	@media (max-width: 640px) {
		.footer-layout-body :global(table),
		.footer-layout-body :global(tbody),
		.footer-layout-body :global(tr),
		.footer-layout-body :global(th),
		.footer-layout-body :global(td) {
			display: block;
			width: 100% !important;
			padding-right: 0;
		}
		.footer-layout-body :global(td p) {
			text-align: left !important;
		}
	}
	@media print {
		.page-custom-footer {
			break-inside: avoid;
			page-break-inside: avoid;
		}
	}
</style>
