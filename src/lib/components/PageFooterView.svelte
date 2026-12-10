<script lang="ts">
	/**
	 * PageFooterView.svelte
	 * @description 페이지 하단 Footer 렌더러
	 * - 1순위: options.footer_template ('corporate' | 'notice' | 'minimal') 고정 반응형 템플릿 렌더링 + JSONB 속성 바인딩
	 * - 2순위(하위 호환): options.footer_slug로 연결된 푸터 페이지(footerPage) 본문 렌더링 + {{키}} 자동 치환
	 * - 치환에 쓰이지 않은 나머지 options(JSONB) 커스텀 속성은 푸터 하단 메타 바로 출력
	 */
	import SafeHtml from '$lib/components/SafeHtml.svelte';
	import Icon from '@iconify/svelte';
	import type { PageFooterSnippet } from '$lib/api/page';
	import { getFooterTemplateMeta, isFooterTemplateId } from '$lib/config/pageFooterTemplates';

	interface Props {
		footerPage?: PageFooterSnippet | null;
		options?: Record<string, any> | null;
	}

	let { footerPage = null, options = null }: Props = $props();

	const RESERVED_KEYS = new Set(['footer_slug', 'footer_template']);

	function escapeHtml(raw: string): string {
		return raw
			.replace(/&/g, '&amp;')
			.replace(/</g, '&lt;')
			.replace(/>/g, '&gt;')
			.replace(/"/g, '&quot;')
			.replace(/'/g, '&#39;');
	}

	const templateId = $derived(
		options && isFooterTemplateId(options.footer_template) ? options.footer_template : null
	);

	const extraEntries = $derived.by(() => {
		if (!options || typeof options !== 'object') return [] as Array<{ key: string; value: string }>;
		return Object.entries(options)
			.filter(([k, v]) => !RESERVED_KEYS.has(k) && v !== null && v !== undefined && String(v).trim() !== '')
			.map(([key, v]) => ({
				key,
				value: typeof v === 'object' ? JSON.stringify(v) : String(v)
			}));
	});

	const optionMap = $derived(new Map(extraEntries.map((e) => [e.key, e.value])));

	function pickField(key: string, fallback = ''): string {
		const val = optionMap.get(key);
		return val !== undefined && val !== '' ? val : fallback;
	}

	function safeHref(raw: string): string | null {
		const trimmed = raw.trim();
		if (!trimmed) return null;
		if (/^https?:\/\//i.test(trimmed)) return trimmed;
		return null;
	}

	const signatureInfo = $derived(
		[
			{ label: '대표자', value: pickField('대표자') },
			{ label: '사업자등록번호', value: pickField('사업자번호'), mono: true },
			{ label: '주관 부서', value: pickField('담당부서') },
			{ label: '이메일', value: pickField('이메일') },
			{ label: '팩스', value: pickField('팩스'), mono: true },
			{ label: '운영시간', value: pickField('운영시간') },
			{ label: '주소', value: pickField('주소'), wide: true }
		].filter((item) => item.value)
	);

	const IMPACT_THEMES = {
		blue: {
			band: 'from-blue-700 via-indigo-700 to-blue-900',
			accentText: 'text-blue-400',
			accentBg: 'bg-blue-500',
			btnText: 'text-blue-800',
			line: 'from-blue-500 via-indigo-400 to-cyan-400'
		},
		emerald: {
			band: 'from-emerald-600 via-teal-700 to-emerald-900',
			accentText: 'text-emerald-400',
			accentBg: 'bg-emerald-500',
			btnText: 'text-emerald-800',
			line: 'from-emerald-500 via-teal-400 to-lime-400'
		},
		rose: {
			band: 'from-rose-600 via-red-700 to-rose-900',
			accentText: 'text-rose-400',
			accentBg: 'bg-rose-500',
			btnText: 'text-rose-800',
			line: 'from-rose-500 via-red-400 to-orange-400'
		},
		amber: {
			band: 'from-amber-500 via-orange-600 to-amber-800',
			accentText: 'text-amber-400',
			accentBg: 'bg-amber-500',
			btnText: 'text-amber-800',
			line: 'from-amber-400 via-orange-400 to-yellow-300'
		},
		violet: {
			band: 'from-violet-600 via-purple-700 to-indigo-900',
			accentText: 'text-violet-400',
			accentBg: 'bg-violet-500',
			btnText: 'text-violet-800',
			line: 'from-violet-500 via-fuchsia-400 to-pink-400'
		}
	} as const;

	const THEME_ALIASES: Record<string, keyof typeof IMPACT_THEMES> = {
		blue: 'blue',
		파랑: 'blue',
		emerald: 'emerald',
		green: 'emerald',
		초록: 'emerald',
		rose: 'rose',
		red: 'rose',
		빨강: 'rose',
		amber: 'amber',
		orange: 'amber',
		주황: 'amber',
		violet: 'violet',
		purple: 'violet',
		보라: 'violet'
	};

	const impactTheme = $derived(
		IMPACT_THEMES[THEME_ALIASES[pickField('테마').trim().toLowerCase()] || 'blue']
	);

	function telHref(raw: string): string | null {
		const digits = raw.replace(/[^0-9+]/g, '');
		return digits.length >= 4 ? `tel:${digits}` : null;
	}

	function safeImageSrc(raw: string): string | null {
		const trimmed = raw.trim();
		if (!trimmed) return null;
		if (trimmed.startsWith('/') || /^https?:\/\//i.test(trimmed)) return trimmed;
		return null;
	}

	const resolvedFooter = $derived.by(() => {
		if (templateId) {
			const meta = getFooterTemplateMeta(templateId);
			const usedKeys = new Set((meta?.fields || []).map((f) => f.key));
			const remainingMeta = extraEntries.filter((e) => !usedKeys.has(e.key));
			return { html: '', remainingMeta };
		}

		const rawHtml = footerPage?.content || '';
		const usedKeys = new Set<string>();
		let html = rawHtml;

		if (rawHtml && extraEntries.length > 0) {
			html = rawHtml.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (match, rawKey) => {
				const k = String(rawKey || '').trim();
				if (optionMap.has(k)) {
					usedKeys.add(k);
					return escapeHtml(optionMap.get(k) || '');
				}
				return match;
			});
		}

		const remainingMeta = extraEntries.filter((e) => !usedKeys.has(e.key));
		return { html, remainingMeta };
	});

	const hasContent = $derived(
		Boolean(templateId || resolvedFooter.html.trim() || resolvedFooter.remainingMeta.length > 0)
	);
</script>

{#if hasContent}
	<footer class="page-custom-footer mt-12 border-t-2 border-slate-200 pt-6">
		{#if templateId === 'corporate'}
			{@const homepageUrl = safeHref(pickField('홈페이지'))}
			<div class="overflow-hidden rounded-3xl border border-slate-800 bg-slate-900 text-slate-200 shadow-lg">
				<div class="h-1.5 w-full bg-gradient-to-r from-blue-600 via-indigo-500 to-emerald-500"></div>

				<div class="space-y-6 p-6 sm:p-8">
					<!-- 상단 브랜드 헤더 & 대표 연락처 하이라이트 -->
					<div class="flex flex-col gap-5 border-b border-slate-800 pb-6 md:flex-row md:items-center md:justify-between">
						<div class="min-w-0 space-y-2">
							<div class="flex flex-wrap items-center gap-2.5">
								<div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-blue-600/20 text-blue-400 ring-1 ring-blue-500/30">
									<Icon icon="ph:buildings-bold" class="text-xl" />
								</div>
								<span class="text-lg font-black tracking-tight text-white">
									{pickField('회사명', '기업 공식 안내')}
								</span>
								{#if pickField('담당부서')}
									<span class="rounded-full border border-blue-500/30 bg-blue-500/15 px-3 py-0.5 text-[11px] font-bold text-blue-300">
										{pickField('담당부서')}
									</span>
								{/if}
							</div>
							{#if pickField('안내문구')}
								<p class="max-w-2xl text-xs leading-relaxed text-slate-400">{pickField('안내문구')}</p>
							{/if}
						</div>

						{#if pickField('연락처') || pickField('운영시간')}
							<div class="shrink-0 rounded-2xl border border-slate-800 bg-slate-950/60 px-4 py-3 md:text-right">
								{#if pickField('연락처')}
									<span class="block text-[10px] font-bold tracking-wider text-slate-400 uppercase">대표 문의</span>
									<span class="mt-0.5 block font-mono text-base font-black text-emerald-400">{pickField('연락처')}</span>
								{/if}
								{#if pickField('운영시간')}
									<span class="mt-0.5 block text-[11px] text-slate-400">{pickField('운영시간')}</span>
								{/if}
							</div>
						{/if}
					</div>

					<!-- 중단 3단 정보 그리드 -->
					<div class="grid grid-cols-1 gap-5 text-xs sm:grid-cols-2 lg:grid-cols-3">
						{#if pickField('대표자') || pickField('사업자번호') || pickField('주소')}
							<div class="min-w-0 space-y-1.5">
								<div class="flex items-center gap-1.5 text-[11px] font-black tracking-wider text-slate-400 uppercase">
									<Icon icon="ph:identification-card-bold" class="text-blue-400" />
									<span>기업 정보</span>
								</div>
								<div class="space-y-1 text-slate-300">
									{#if pickField('대표자') || pickField('사업자번호')}
										<p>
											{#if pickField('대표자')}대표자: <strong class="text-white">{pickField('대표자')}</strong>{/if}
											{#if pickField('대표자') && pickField('사업자번호')}<span class="mx-1.5 text-slate-600">|</span>{/if}
											{#if pickField('사업자번호')}사업자번호: <span class="font-mono text-slate-200">{pickField('사업자번호')}</span>{/if}
										</p>
									{/if}
									{#if pickField('주소')}
										<p class="leading-relaxed text-slate-400">{pickField('주소')}</p>
									{/if}
								</div>
							</div>
						{/if}

						{#if pickField('이메일') || pickField('담당부서') || pickField('운영시간')}
							<div class="min-w-0 space-y-1.5">
								<div class="flex items-center gap-1.5 text-[11px] font-black tracking-wider text-slate-400 uppercase">
									<Icon icon="ph:headset-bold" class="text-emerald-400" />
									<span>고객 · 직원 지원</span>
								</div>
								<div class="space-y-1 text-slate-300">
									{#if pickField('담당부서')}
										<p>주관 부서: <strong class="text-white">{pickField('담당부서')}</strong></p>
									{/if}
									{#if pickField('이메일')}
										<p class="break-all text-slate-300">이메일: {pickField('이메일')}</p>
									{/if}
									{#if pickField('운영시간')}
										<p class="text-slate-400">운영: {pickField('운영시간')}</p>
									{/if}
								</div>
							</div>
						{/if}

						{#if pickField('홈페이지') || pickField('저작권')}
							<div class="min-w-0 space-y-1.5 sm:col-span-2 lg:col-span-1">
								<div class="flex items-center gap-1.5 text-[11px] font-black tracking-wider text-slate-400 uppercase">
									<Icon icon="ph:globe-bold" class="text-indigo-400" />
									<span>공식 채널</span>
								</div>
								<div class="space-y-1.5">
									{#if homepageUrl}
										<a
											href={homepageUrl}
											target="_blank"
											rel="noopener noreferrer"
											class="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-100 transition hover:border-blue-500 hover:text-white"
										>
											<Icon icon="ph:arrow-square-out-bold" class="text-blue-400" />
											<span class="truncate">{pickField('홈페이지')}</span>
										</a>
									{:else if pickField('홈페이지')}
										<p class="break-all text-slate-300">{pickField('홈페이지')}</p>
									{/if}
								</div>
							</div>
						{/if}
					</div>

					<!-- 하단 저작권 바 -->
					<div class="flex flex-col gap-2 border-t border-slate-800 pt-4 text-[11px] text-slate-500 sm:flex-row sm:items-center sm:justify-between">
						<span>{pickField('저작권', `© ${new Date().getFullYear()} ${pickField('회사명', 'Company')} All rights reserved.`)}</span>
						<span class="inline-flex items-center gap-1 font-semibold text-slate-400">
							<Icon icon="ph:shield-check-bold" class="text-emerald-400" />
							<span>공식 확인 문서</span>
						</span>
					</div>
				</div>
			</div>
		{:else if templateId === 'corporate_light'}
			{@const homepageUrl = safeHref(pickField('홈페이지'))}
			{@const logoSrc = safeImageSrc(pickField('로고URL')) || '/icons/icon-192.png'}
			<div class="overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-slate-50 via-white to-blue-50/40 text-slate-700 shadow-sm">
				<div class="h-1.5 w-full bg-gradient-to-r from-blue-500 via-indigo-500 to-emerald-500"></div>

				<div class="space-y-6 p-6 sm:p-8">
					<!-- 상단 로고 + 브랜드 헤더 & 대표 연락처 하이라이트 -->
					<div class="flex flex-col gap-5 border-b border-slate-200/80 pb-6 md:flex-row md:items-center md:justify-between">
						<div class="flex min-w-0 items-start gap-4">
							<div class="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs">
								<img
									src={logoSrc}
									alt="{pickField('회사명', '회사')} 로고"
									class="h-full w-full object-contain"
								/>
							</div>
							<div class="min-w-0 space-y-1.5">
								<div class="flex flex-wrap items-center gap-2">
									<span class="text-lg font-black tracking-tight text-slate-900">
										{pickField('회사명', '기업 공식 안내')}
									</span>
									{#if pickField('담당부서')}
										<span class="rounded-full border border-blue-200 bg-blue-50 px-3 py-0.5 text-[11px] font-bold text-blue-700">
											{pickField('담당부서')}
										</span>
									{/if}
								</div>
								{#if pickField('안내문구')}
									<p class="max-w-2xl text-xs leading-relaxed text-slate-500">{pickField('안내문구')}</p>
								{/if}
							</div>
						</div>

						{#if pickField('연락처') || pickField('운영시간')}
							<div class="shrink-0 rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 shadow-2xs md:text-right">
								{#if pickField('연락처')}
									<span class="block text-[10px] font-bold tracking-wider text-slate-400 uppercase">대표 문의</span>
									<span class="mt-0.5 block font-mono text-base font-black text-blue-600">{pickField('연락처')}</span>
								{/if}
								{#if pickField('운영시간')}
									<span class="mt-0.5 block text-[11px] text-slate-500">{pickField('운영시간')}</span>
								{/if}
							</div>
						{/if}
					</div>

					<!-- 중단 3단 정보 그리드 -->
					<div class="grid grid-cols-1 gap-5 text-xs sm:grid-cols-2 lg:grid-cols-3">
						{#if pickField('대표자') || pickField('사업자번호') || pickField('주소')}
							<div class="min-w-0 space-y-1.5">
								<div class="flex items-center gap-1.5 text-[11px] font-black tracking-wider text-slate-500 uppercase">
									<Icon icon="ph:identification-card-bold" class="text-blue-600" />
									<span>기업 정보</span>
								</div>
								<div class="space-y-1 text-slate-600">
									{#if pickField('대표자') || pickField('사업자번호')}
										<p>
											{#if pickField('대표자')}대표자: <strong class="text-slate-900">{pickField('대표자')}</strong>{/if}
											{#if pickField('대표자') && pickField('사업자번호')}<span class="mx-1.5 text-slate-300">|</span>{/if}
											{#if pickField('사업자번호')}사업자번호: <span class="font-mono text-slate-800">{pickField('사업자번호')}</span>{/if}
										</p>
									{/if}
									{#if pickField('주소')}
										<p class="leading-relaxed text-slate-500">{pickField('주소')}</p>
									{/if}
								</div>
							</div>
						{/if}

						{#if pickField('이메일') || pickField('담당부서') || pickField('운영시간')}
							<div class="min-w-0 space-y-1.5">
								<div class="flex items-center gap-1.5 text-[11px] font-black tracking-wider text-slate-500 uppercase">
									<Icon icon="ph:headset-bold" class="text-emerald-600" />
									<span>고객 · 직원 지원</span>
								</div>
								<div class="space-y-1 text-slate-600">
									{#if pickField('담당부서')}
										<p>주관 부서: <strong class="text-slate-900">{pickField('담당부서')}</strong></p>
									{/if}
									{#if pickField('이메일')}
										<p class="break-all text-slate-600">이메일: {pickField('이메일')}</p>
									{/if}
									{#if pickField('운영시간')}
										<p class="text-slate-500">운영: {pickField('운영시간')}</p>
									{/if}
								</div>
							</div>
						{/if}

						{#if pickField('홈페이지') || pickField('저작권')}
							<div class="min-w-0 space-y-1.5 sm:col-span-2 lg:col-span-1">
								<div class="flex items-center gap-1.5 text-[11px] font-black tracking-wider text-slate-500 uppercase">
									<Icon icon="ph:globe-bold" class="text-indigo-600" />
									<span>공식 채널</span>
								</div>
								<div class="space-y-1.5">
									{#if homepageUrl}
										<a
											href={homepageUrl}
											target="_blank"
											rel="noopener noreferrer"
											class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 shadow-2xs transition hover:border-blue-400 hover:text-blue-600"
										>
											<Icon icon="ph:arrow-square-out-bold" class="text-blue-600" />
											<span class="truncate">{pickField('홈페이지')}</span>
										</a>
									{:else if pickField('홈페이지')}
										<p class="break-all text-slate-600">{pickField('홈페이지')}</p>
									{/if}
								</div>
							</div>
						{/if}
					</div>

					<!-- 하단 저작권 바 -->
					<div class="flex flex-col gap-2 border-t border-slate-200/80 pt-4 text-[11px] text-slate-400 sm:flex-row sm:items-center sm:justify-between">
						<span>{pickField('저작권', `© ${new Date().getFullYear()} ${pickField('회사명', 'Company')} All rights reserved.`)}</span>
						<span class="inline-flex items-center gap-1 font-semibold text-slate-500">
							<Icon icon="ph:shield-check-bold" class="text-emerald-600" />
							<span>공식 확인 문서</span>
						</span>
					</div>
				</div>
			</div>
		{:else if templateId === 'signature'}
			{@const homepageUrl = safeHref(pickField('홈페이지'))}
			{@const logoSrc = safeImageSrc(pickField('로고URL')) || '/icons/icon-192.png'}
			{@const watermark = pickField('영문명') || pickField('회사명')}
			<div class="relative overflow-hidden rounded-[28px] border border-stone-200 bg-stone-50 text-stone-700">
				<!-- 장식: 대형 워터마크 사명 -->
				{#if watermark}
					<span
						aria-hidden="true"
						class="pointer-events-none absolute -right-4 -bottom-6 hidden whitespace-nowrap text-[88px] leading-none font-black tracking-tighter text-stone-900/[0.04] select-none md:block"
					>
						{watermark}
					</span>
				{/if}

				<div class="relative space-y-8 p-6 sm:p-10">
					<!-- 상단: 브랜드 블록 + 대표 문의 -->
					<div class="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
						<div class="min-w-0 space-y-4">
							<div class="flex items-center gap-3">
								<img
									src={logoSrc}
									alt="{pickField('회사명', '회사')} 로고"
									class="h-11 w-11 shrink-0 rounded-xl bg-white object-contain p-1 ring-1 ring-stone-200"
								/>
								<div class="min-w-0">
									<p class="truncate text-xl font-black tracking-tight text-stone-900 sm:text-2xl">
										{pickField('회사명', '기업 공식 안내')}
									</p>
									{#if pickField('영문명')}
										<p class="text-[10px] font-bold tracking-[0.25em] text-stone-400 uppercase">
											{pickField('영문명')}
										</p>
									{/if}
								</div>
							</div>
							{#if pickField('슬로건')}
								<p class="max-w-md border-l-2 border-amber-500 pl-3 text-sm leading-relaxed font-medium text-stone-600">
									{pickField('슬로건')}
								</p>
							{/if}
						</div>

						{#if pickField('연락처') || homepageUrl}
							<div class="flex flex-col gap-3 sm:flex-row sm:items-end lg:flex-col lg:items-end">
								{#if pickField('연락처')}
									<div class="lg:text-right">
										<span class="block text-[10px] font-bold tracking-[0.2em] text-stone-400 uppercase">Customer Center</span>
										<span class="block font-mono text-3xl font-black tracking-tight text-stone-900">
											{pickField('연락처')}
										</span>
									</div>
								{/if}
								{#if homepageUrl}
									<a
										href={homepageUrl}
										target="_blank"
										rel="noopener noreferrer"
										class="group inline-flex items-center gap-2 self-start rounded-full bg-stone-900 px-4 py-2 text-xs font-bold text-white transition hover:bg-amber-600 lg:self-end"
									>
										<span>공식 홈페이지</span>
										<Icon icon="ph:arrow-up-right-bold" class="transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
									</a>
								{/if}
							</div>
						{/if}
					</div>

					<!-- 중단: 헤어라인 정보 표 -->
					{#if signatureInfo.length > 0}
						<dl class="grid grid-cols-1 border-t border-stone-300 sm:grid-cols-2 lg:grid-cols-4">
							{#each signatureInfo as item (item.label)}
								<div class="min-w-0 border-b border-stone-200 py-3 pr-4 {item.wide ? 'sm:col-span-2 lg:col-span-2' : ''}">
									<dt class="text-[10px] font-bold tracking-[0.15em] text-stone-400 uppercase">{item.label}</dt>
									<dd class="mt-1 text-xs font-semibold break-words text-stone-800 {item.mono ? 'font-mono' : ''}">
										{item.value}
									</dd>
								</div>
							{/each}
						</dl>
					{/if}

					<!-- 하단: 저작권 -->
					<div class="flex flex-col gap-2 text-[11px] text-stone-400 sm:flex-row sm:items-center sm:justify-between">
						<span>{pickField('저작권', `© ${new Date().getFullYear()} ${pickField('영문명') || pickField('회사명', 'Company')}. All rights reserved.`)}</span>
						<span class="inline-flex items-center gap-1.5 font-semibold text-stone-500">
							<span class="h-1.5 w-1.5 rounded-full bg-amber-500"></span>
							<span>Official Document</span>
						</span>
					</div>
				</div>
			</div>
		{:else if templateId === 'impact'}
			{@const homepageUrl = safeHref(pickField('홈페이지'))}
			{@const phoneHref = telHref(pickField('연락처'))}
			{@const logoSrc = safeImageSrc(pickField('로고URL')) || '/icons/icon-192.png'}
			<div class="overflow-hidden rounded-[28px] bg-slate-950 shadow-2xl shadow-slate-900/20">
				<!-- ① 컬러 CTA 밴드 -->
				<div class="relative overflow-hidden bg-gradient-to-br {impactTheme.band} px-6 py-8 sm:px-10 sm:py-10">
					<div
						aria-hidden="true"
						class="pointer-events-none absolute inset-0 opacity-60"
						style="background-image: radial-gradient(rgba(255,255,255,0.14) 1px, transparent 1px); background-size: 18px 18px;"
					></div>
					<div aria-hidden="true" class="pointer-events-none absolute -top-24 -right-16 h-64 w-64 rounded-full bg-white/10 blur-3xl"></div>

					<div class="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
						<div class="min-w-0 space-y-2">
							{#if pickField('영문명')}
								<span class="inline-block rounded-full bg-white/15 px-3 py-1 text-[10px] font-black tracking-[0.25em] text-white/90 uppercase ring-1 ring-white/25">
									{pickField('영문명')}
								</span>
							{/if}
							<p class="text-2xl leading-tight font-black tracking-tight break-keep text-white sm:text-3xl">
								{pickField('헤드라인', pickField('회사명', '무엇이든 물어보세요.'))}
							</p>
							{#if pickField('서브문구')}
								<p class="max-w-xl text-sm font-medium text-white/75">{pickField('서브문구')}</p>
							{/if}
						</div>

						{#if phoneHref || homepageUrl}
							<div class="flex shrink-0 flex-col gap-2.5 sm:flex-row">
								{#if phoneHref}
									<a
										href={phoneHref}
										class="inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3.5 text-sm font-black {impactTheme.btnText} shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl"
									>
										<Icon icon="ph:phone-call-fill" class="text-lg" />
										<span class="font-mono">{pickField('연락처')}</span>
									</a>
								{/if}
								{#if homepageUrl}
									<a
										href={homepageUrl}
										target="_blank"
										rel="noopener noreferrer"
										class="inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-white/40 px-5 py-3 text-sm font-black text-white transition hover:border-white hover:bg-white/10"
									>
										<span>홈페이지</span>
										<Icon icon="ph:arrow-up-right-bold" />
									</a>
								{/if}
							</div>
						{/if}
					</div>
				</div>

				<!-- ② 다크 정보 영역 -->
				<div class="grid grid-cols-1 gap-8 px-6 py-8 text-slate-300 sm:px-10 lg:grid-cols-[1.2fr_2fr]">
					<div class="min-w-0 space-y-3">
						<div class="flex items-center gap-3">
							<img
								src={logoSrc}
								alt="{pickField('회사명', '회사')} 로고"
								class="h-12 w-12 shrink-0 rounded-2xl bg-white object-contain p-1.5"
							/>
							<span class="truncate text-xl font-black tracking-tight text-white">
								{pickField('회사명', '기업 공식 안내')}
							</span>
						</div>
						{#if pickField('대표자') || pickField('사업자번호')}
							<p class="text-xs text-slate-400">
								{#if pickField('대표자')}대표 {pickField('대표자')}{/if}
								{#if pickField('대표자') && pickField('사업자번호')}<span class="mx-1.5 text-slate-600">·</span>{/if}
								{#if pickField('사업자번호')}<span class="font-mono">사업자 {pickField('사업자번호')}</span>{/if}
							</p>
						{/if}
					</div>

					<div class="grid grid-cols-1 gap-5 sm:grid-cols-3">
						{#if pickField('주소')}
							<div class="min-w-0">
								<div class="mb-2 flex items-center gap-2">
									<span class="h-4 w-1 rounded-full {impactTheme.accentBg}"></span>
									<span class="text-[11px] font-black tracking-wider text-white uppercase">Location</span>
								</div>
								<p class="text-xs leading-relaxed break-keep">{pickField('주소')}</p>
							</div>
						{/if}
						{#if pickField('이메일')}
							<div class="min-w-0">
								<div class="mb-2 flex items-center gap-2">
									<span class="h-4 w-1 rounded-full {impactTheme.accentBg}"></span>
									<span class="text-[11px] font-black tracking-wider text-white uppercase">E-mail</span>
								</div>
								<p class="text-xs break-all">{pickField('이메일')}</p>
							</div>
						{/if}
						{#if pickField('운영시간')}
							<div class="min-w-0">
								<div class="mb-2 flex items-center gap-2">
									<span class="h-4 w-1 rounded-full {impactTheme.accentBg}"></span>
									<span class="text-[11px] font-black tracking-wider text-white uppercase">Hours</span>
								</div>
								<p class="text-xs">{pickField('운영시간')}</p>
							</div>
						{/if}
					</div>
				</div>

				<!-- ③ 액센트 라인 + 저작권 -->
				<div class="h-px w-full bg-gradient-to-r {impactTheme.line} opacity-70"></div>
				<div class="flex flex-col gap-2 px-6 py-4 text-[11px] text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-10">
					<span>{pickField('저작권', `© ${new Date().getFullYear()} ${pickField('영문명') || pickField('회사명', 'Company')}. All rights reserved.`)}</span>
					<span class="inline-flex items-center gap-1.5 font-bold {impactTheme.accentText}">
						<Icon icon="ph:seal-check-fill" />
						<span>Official</span>
					</span>
				</div>
			</div>
		{:else if templateId === 'notice'}
			<div class="overflow-hidden rounded-3xl border-2 border-slate-200 bg-white shadow-sm">
				<!-- 상단 문서 헤더 바 -->
				<div class="flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 px-5 py-3.5 text-white">
					<div class="flex items-center gap-2">
						<Icon icon="ph:seal-check-bold" class="text-lg text-emerald-400" />
						<span class="text-xs font-black tracking-tight sm:text-sm">
							{pickField('문서제목', '공식 안내 및 문의처')}
						</span>
					</div>
					{#if pickField('문서번호') || pickField('시행일')}
						<div class="flex flex-wrap items-center gap-2 text-[11px] font-bold text-slate-300">
							{#if pickField('문서번호')}
								<span class="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-white">{pickField('문서번호')}</span>
							{/if}
							{#if pickField('시행일')}
								<span>시행: {pickField('시행일')}</span>
							{/if}
						</div>
					{/if}
				</div>

				<!-- 중단 3열 컬러 포인트 카드 -->
				<div class="grid grid-cols-1 gap-3.5 p-5 sm:grid-cols-2 lg:grid-cols-3">
					<div class="min-w-0 rounded-2xl border border-blue-100 border-l-4 border-l-blue-600 bg-blue-50/40 p-4">
						<div class="flex items-center gap-1.5 text-[10px] font-black tracking-wider text-blue-700 uppercase">
							<Icon icon="ph:buildings-bold" class="text-sm" />
							<span>발행 · 주관</span>
						</div>
						<p class="mt-1.5 text-sm font-black text-slate-900">{pickField('발행부서', '-')}</p>
						{#if pickField('담당자')}
							<p class="mt-0.5 text-xs font-semibold text-slate-600">담당: {pickField('담당자')}</p>
						{/if}
					</div>

					<div class="min-w-0 rounded-2xl border border-emerald-100 border-l-4 border-l-emerald-600 bg-emerald-50/40 p-4">
						<div class="flex items-center gap-1.5 text-[10px] font-black tracking-wider text-emerald-700 uppercase">
							<Icon icon="ph:phone-call-bold" class="text-sm" />
							<span>문의 · 지원</span>
						</div>
						<p class="mt-1.5 text-sm font-black text-slate-900">{pickField('연락처', '-')}</p>
						{#if pickField('문의안내')}
							<p class="mt-0.5 text-xs font-semibold text-slate-600">{pickField('문의안내')}</p>
						{/if}
					</div>

					<div class="min-w-0 rounded-2xl border border-amber-100 border-l-4 border-l-amber-500 bg-amber-50/40 p-4 sm:col-span-2 lg:col-span-1">
						<div class="flex items-center gap-1.5 text-[10px] font-black tracking-wider text-amber-700 uppercase">
							<Icon icon="ph:calendar-check-bold" class="text-sm" />
							<span>기준 · 시행</span>
						</div>
						<p class="mt-1.5 text-sm font-black text-slate-900">{pickField('시행일', '-')}</p>
						{#if pickField('문서번호')}
							<p class="mt-0.5 font-mono text-xs font-semibold text-slate-600">{pickField('문서번호')}</p>
						{/if}
					</div>
				</div>

				{#if pickField('안내문구')}
					<div class="border-t border-slate-100 bg-slate-50 px-5 py-3 text-[11px] font-medium text-slate-500">
						{pickField('안내문구')}
					</div>
				{/if}
			</div>
		{:else if templateId === 'minimal'}
			<div class="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-gradient-to-r from-slate-50 to-white px-5 py-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
				<div class="flex min-w-0 items-center gap-3">
					<div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
						<Icon icon="ph:compass-bold" class="text-lg" />
					</div>
					<div class="min-w-0">
						<div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-black text-slate-900">
							<span>{pickField('기관명', '안내')}</span>
							{#if pickField('부서')}
								<span class="rounded-md bg-slate-200/80 px-2 py-0.5 text-[10px] font-bold text-slate-700">
									{pickField('부서')}
								</span>
							{/if}
						</div>
						{#if pickField('주소')}
							<p class="mt-0.5 truncate text-[11px] text-slate-500">{pickField('주소')}</p>
						{/if}
					</div>
				</div>

				<div class="flex flex-wrap items-center gap-2 text-xs">
					{#if pickField('연락처')}
						<span class="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 font-bold text-slate-800 shadow-2xs">
							<Icon icon="ph:phone-bold" class="text-blue-600" />
							<span>{pickField('연락처')}</span>
						</span>
					{/if}
					{#if pickField('비고')}
						<span class="text-[11px] font-medium text-slate-500">{pickField('비고')}</span>
					{/if}
				</div>
			</div>
		{:else if resolvedFooter.html.trim()}
			<div class="footer-layout-body">
				<SafeHtml
					html={resolvedFooter.html}
					class="prose prose-slate prose-sm max-w-none"
				/>
			</div>
		{/if}

		{#if resolvedFooter.remainingMeta.length > 0}
			<div
				class="flex flex-wrap items-center gap-2 {templateId || resolvedFooter.html.trim()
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
