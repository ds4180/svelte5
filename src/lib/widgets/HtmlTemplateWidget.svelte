<script lang="ts">
	/**
	 * ============================================================================
	 * [HTML/CSS 템플릿 커스텀 위젯 렌더러 (src/lib/widgets/HtmlTemplateWidget.svelte)]
	 * ============================================================================
	 * - Lv.9 관리자가 /v1/admin/widgets 에서 직접 등록한 HTML+CSS 템플릿을 렌더링합니다.
	 * - {{key}} 변수는 HTML 이스케이프 후 치환되며, 최종 HTML은 sanitizeHtml()로 살균되어 XSS를 원천 차단합니다.
	 */
	import { sanitizeHtml } from '$lib/utils/sanitizeHtml';

	let {
		template = '',
		vars = {}
	}: {
		template?: string;
		vars?: Record<string, any>;
	} = $props();

	function escapeHtmlValue(val: unknown): string {
		return String(val ?? '')
			.replace(/&/g, '&amp;')
			.replace(/</g, '&lt;')
			.replace(/>/g, '&gt;')
			.replace(/"/g, '&quot;')
			.replace(/'/g, '&#39;');
	}

	const renderedHtml = $derived.by(() => {
		if (!template) return '';
		const interpolated = template.replace(/\{\{\s*([a-zA-Z0-9_-]+)\s*\}\}/g, (_match, key: string) => {
			if (vars && Object.prototype.hasOwnProperty.call(vars, key)) {
				return escapeHtmlValue(vars[key]);
			}
			return '';
		});
		return sanitizeHtml(interpolated);
	});
</script>

{#if renderedHtml}
	<div class="not-prose my-3">
		{@html renderedHtml}
	</div>
{/if}
