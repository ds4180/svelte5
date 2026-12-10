<script lang="ts">
	/**
	 * PageEngine.svelte (v2.0 - TypeScript + TOC + 버전 히스토리/롤백 + 복제 + 미리보기 + 자동 임시저장)
	 * @description 단일 페이지 컨텐츠를 렌더링하고 관리하는 엔진
	 */
	import { page as pageState } from '$app/state';
	import { browser } from '$app/environment';
	import { onMount, tick } from 'svelte';
	import { goto, invalidateAll } from '$app/navigation';
	import { getAuthContext } from '$lib/runes/auth.svelte';
	import { toast } from '$lib/runes/toast.svelte';
	import { formatDate, toLocalISOString } from '$lib/utils';
	import { formatApiError } from '$lib/utils/error';
	import { clearTiptapDraft } from '$lib/utils/tiptapDraft';
	import { env } from '$env/dynamic/public';
	import { publishEditorContentAssets } from '$lib/services/mediaService';
	import * as api from '$lib/api/page';
	import type { PageItem, PageRevisionItem } from '$lib/api/page';
	import TiptapEditor from '$lib/components/TiptapEditor.svelte';
	import SafeHtml from '$lib/components/SafeHtml.svelte';
	import PageFooterView from '$lib/components/PageFooterView.svelte';
	import {
		PAGE_FOOTER_TEMPLATES,
		getFooterTemplateMeta,
		isFooterTemplateId
	} from '$lib/config/pageFooterTemplates';
	import PrintAssist from '$lib/components/PrintAssist.svelte';
	import QrCodeCard from '$lib/components/qr/QrCodeCard.svelte';
	import Icon from '@iconify/svelte';

	const PUBLIC_SERVER_URL = env.PUBLIC_SERVER_URL || '';
	const auth = getAuthContext();

	let { data = {} }: { data?: { page?: PageItem | null; canEditPage?: boolean } } = $props();

	// 상태 관리
	let page = $state<PageItem | null>(data.page || null);
	let mode = $state<'view' | 'edit' | 'create'>('view');
	let editPreview = $state(false);
	let isLoading = $state(false);
	let duplicating = $state(false);
	let showAdminMenu = $state(false);

	// 목차(TOC) 상태
	interface TocEntry {
		id: string;
		text: string;
		level: number;
	}
	let articleBodyEl = $state<HTMLDivElement | null>(null);
	let tocItems = $state<TocEntry[]>([]);

	// 수정 이력(버전 롤백) · 열람자 현황 · QR 공유 모달 상태
	let showRevisionsModal = $state(false);
	let loadingRevisions = $state(false);
	let restoringRevId = $state<number | null>(null);
	let revisions = $state<PageRevisionItem[]>([]);
	let previewRevision = $state<PageRevisionItem | null>(null);
	let showViewersModal = $state(false);
	let loadingViewers = $state(false);
	let viewersList = $state<Array<{ username?: string; real_name?: string; viewed_at?: string; created_at?: string }>>([]);
	let showPageQrModal = $state(false);

	const pageShareUrl = $derived(
		browser && page?.slug ? `${window.location.origin}/v1/custom/page/${page.slug}` : ''
	);

	const expiryInfo = $derived.by(() => {
		if (!page?.expired_at) return null;
		const exp = new Date(page.expired_at);
		if (Number.isNaN(exp.getTime())) return null;
		const diffMs = exp.getTime() - Date.now();
		if (diffMs <= 0) return { expired: true, label: `만료됨 (${exp.toLocaleDateString('ko-KR')})` };
		const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
		return { expired: false, label: `만료까지 D-${days} (${exp.toLocaleDateString('ko-KR')})` };
	});

	async function openViewersModal() {
		if (!page?.slug) return;
		showViewersModal = true;
		loadingViewers = true;
		try {
			const res = await api.adminGetPageViewers(page.slug);
			viewersList = res?.viewers || [];
		} catch (e) {
			toast.error('열람자 이력 조회 실패: ' + formatApiError(e));
		} finally {
			loadingViewers = false;
		}
	}

	// 편집 폼 데이터
	let editForm = $state({
		id: null as number | null,
		slug: '',
		title: '',
		content: '',
		content_json: null as any,
		status: 'PUBLISHED',
		is_active: true,
		min_rank: 0,
		published_at: toLocalISOString(),
		expired_at: null as string | null,
		redirect_url: '',
		footer_template: '',
		footer_slug: '',
		customOptions: [] as Array<{ key: string; value: string }>
	});

	function buildEditOptions(): Record<string, any> {
		const opts: Record<string, any> = {};
		if (editForm.footer_template && isFooterTemplateId(editForm.footer_template)) {
			opts.footer_template = editForm.footer_template;
		} else if (editForm.footer_slug?.trim()) {
			opts.footer_slug = editForm.footer_slug.trim();
		}
		for (const item of editForm.customOptions || []) {
			const k = (item.key || '').trim();
			if (k && k !== 'footer_slug' && k !== 'footer_template') {
				opts[k] = item.value;
			}
		}
		return opts;
	}

	function fillEditTemplateFields(templateId: string) {
		const meta = getFooterTemplateMeta(templateId);
		if (!meta) return;
		const existing = new Set(editForm.customOptions.map((o) => (o.key || '').trim()).filter(Boolean));
		const next = [...editForm.customOptions];
		for (const field of meta.fields) {
			if (!existing.has(field.key)) {
				next.push({ key: field.key, value: '' });
			}
		}
		editForm.customOptions = next;
	}

	const selectedEditTpl = $derived(getFooterTemplateMeta(editForm.footer_template));

	const previewFooterPage = $derived.by(() => {
		if (editForm.footer_template && isFooterTemplateId(editForm.footer_template)) return null;
		const slug = (editForm.footer_slug || '').trim();
		if (!slug || slug === editForm.slug) return null;
		if (page?.footer_page?.slug === slug) return page.footer_page;
		return null;
	});

	function addEditCustomOption() {
		editForm.customOptions = [...editForm.customOptions, { key: '', value: '' }];
	}

	function removeEditCustomOption(idx: number) {
		editForm.customOptions = editForm.customOptions.filter((_, i) => i !== idx);
	}

	// 권한 체크 (SSR AppRegistry '/v1/admin/page' 권한 판별 SSOT 사용 — min_rank=0 일반 열람자에게 절대 노출 금지)
	let isAdmin = $derived(
		typeof data?.canEditPage === 'boolean'
			? Boolean(auth.isRoot || data.canEditPage)
			: Boolean(
					auth.isRoot ||
						(auth.user && Number((auth.user as any).rank_level ?? auth.user.rank ?? 0) >= 4)
				)
	);

	const draftKey = $derived(`page:${editForm.slug || page?.slug || 'new'}`);

	$effect(() => {
		if (data?.page && data.page.id !== page?.id) {
			page = data.page;
			syncForm();
		}
	});

	// 본문 렌더링 후 H1/H2/H3 목차 자동 추출 및 앵커 ID 부여
	$effect(() => {
		const htmlContent = page?.content;
		if (mode !== 'view' || !htmlContent || !articleBodyEl) {
			tocItems = [];
			return;
		}
		let cancelled = false;
		tick().then(() => {
			setTimeout(() => {
				if (cancelled || !articleBodyEl) return;
				const headings = Array.from(articleBodyEl.querySelectorAll<HTMLElement>('h1, h2, h3'));
				const extracted: TocEntry[] = [];
				headings.forEach((h, idx) => {
					const text = (h.textContent || '').trim();
					if (!text) return;
					const id = h.id || `page-toc-${idx}`;
					h.id = id;
					h.style.scrollMarginTop = '96px';
					extracted.push({
						id,
						text,
						level: Number(h.tagName.slice(1)) || 2
					});
				});
				tocItems = extracted;
			}, 80);
		});
		return () => {
			cancelled = true;
		};
	});

	function scrollToHeading(id: string) {
		const el = document.getElementById(id);
		if (el) {
			el.scrollIntoView({ behavior: 'smooth', block: 'start' });
		}
	}

	onMount(() => {
		if (page) {
			syncForm();
			if (pageState.url.searchParams.get('edit') === 'true' && isAdmin) {
				mode = 'edit';
			}
		} else if (isAdmin) {
			mode = 'create';
		}
	});

	function syncForm() {
		if (!page) return;
		const rawOpts = page.options && typeof page.options === 'object' ? page.options : {};
		const footerTemplate = isFooterTemplateId(rawOpts.footer_template) ? rawOpts.footer_template : '';
		const footerSlug = typeof rawOpts.footer_slug === 'string' ? rawOpts.footer_slug : '';
		const customOpts = Object.entries(rawOpts)
			.filter(([k]) => k !== 'footer_slug' && k !== 'footer_template')
			.map(([key, v]) => ({ key, value: v === null || v === undefined ? '' : String(v) }));
		editForm = {
			id: page.id,
			slug: page.slug,
			title: page.title,
			content: page.content || '',
			content_json: page.content_json,
			status: page.status || 'PUBLISHED',
			is_active: page.is_active ?? true,
			min_rank: page.min_rank || 0,
			published_at: page.published_at ? toLocalISOString(page.published_at) : toLocalISOString(),
			expired_at: page.expired_at ? toLocalISOString(page.expired_at) : null,
			redirect_url: page.redirect_url || '',
			footer_template: footerTemplate,
			footer_slug: footerSlug,
			customOptions: customOpts
		};
	}

	async function handleSave() {
		if (!editForm.title || !editForm.slug) {
			toast.warning('제목과 슬러그는 필수입니다.');
			return;
		}

		isLoading = true;
		try {
			const publishedMedia = await publishEditorContentAssets({
				content: editForm.content,
				content_json: editForm.content_json,
				app_id: 'page',
				target_id: editForm.slug || (editForm.id ? String(editForm.id) : null),
				access_level: 'PROTECTED',
				sub_path: editForm.slug ? `PAGES/${editForm.slug}` : 'PAGES',
				serverUrl: PUBLIC_SERVER_URL
			});
			editForm.content = publishedMedia.content;
			editForm.content_json = publishedMedia.content_json;

			const savePayload = {
				id: editForm.id,
				slug: editForm.slug,
				title: editForm.title,
				content: editForm.content,
				content_json: editForm.content_json,
				status: editForm.status,
				is_active: editForm.is_active,
				min_rank: Number(editForm.min_rank) || 0,
				published_at: editForm.published_at || null,
				expired_at: editForm.expired_at || null,
				redirect_url: editForm.redirect_url ? editForm.redirect_url.trim() : null,
				options: buildEditOptions()
			};

			if (editForm.id) {
				page = await api.adminUpdatePage(savePayload);
				toast.success('페이지가 성공적으로 수정되었습니다.');
			} else {
				page = await api.adminCreatePage(savePayload);
				toast.success('새 페이지가 생성되었습니다.');
			}
			clearTiptapDraft(draftKey);
			mode = 'view';
			editPreview = false;
			await invalidateAll();
			if (page?.slug) {
				await goto(`/v1/custom/page/${page.slug}`, { replaceState: true });
			}
		} catch (e) {
			toast.error('저장 실패: ' + formatApiError(e));
		} finally {
			isLoading = false;
		}
	}

	async function handleDelete() {
		if (!page?.id) return;
		if (!confirm('정말로 이 페이지를 삭제하시겠습니까?')) return;
		try {
			await api.adminDeletePage(page.id);
			toast.success('삭제되었습니다.');
			goto('/v1/admin/page');
		} catch (e) {
			toast.error('삭제 실패: ' + formatApiError(e, '오류'));
		}
	}

	async function openRevisionsModal() {
		if (!page?.id) return;
		showRevisionsModal = true;
		previewRevision = null;
		loadingRevisions = true;
		try {
			const res = await api.adminGetPageRevisions(page.id);
			revisions = res.revisions || [];
		} catch (e) {
			toast.error('수정 이력 조회 실패: ' + formatApiError(e));
		} finally {
			loadingRevisions = false;
		}
	}

	async function handleRestoreRevision(rev: PageRevisionItem) {
		if (!page?.id || restoringRevId !== null) return;
		if (!confirm(`이 버전(${rev.created_at ? new Date(rev.created_at).toLocaleString('ko-KR') : '#' + rev.id})으로 페이지를 롤백하시겠습니까?\n(현재 본문도 자동으로 이력에 백업됩니다.)`)) {
			return;
		}
		restoringRevId = rev.id;
		try {
			page = await api.adminRestorePageRevision(page.id, rev.id);
			syncForm();
			showRevisionsModal = false;
			previewRevision = null;
			toast.success('선택한 버전으로 롤백되었습니다.');
			await invalidateAll();
		} catch (e) {
			toast.error('롤백 실패: ' + formatApiError(e));
		} finally {
			restoringRevId = null;
		}
	}

	async function handleDuplicatePage() {
		if (!page?.id || duplicating) return;
		if (!confirm(`'${page.title}' 페이지를 임시저장(DRAFT) 복사본으로 복제하시겠습니까?`)) return;
		duplicating = true;
		try {
			const copy = await api.adminDuplicatePage(page.id);
			toast.success(`복사본(${copy.slug})이 생성되었습니다. 편집 화면으로 이동합니다.`);
			await goto(`/v1/custom/page/${copy.slug}?edit=true`);
		} catch (e) {
			toast.error('페이지 복제 실패: ' + formatApiError(e));
		} finally {
			duplicating = false;
		}
	}

	function toggleEdit() {
		if (!isAdmin) return;
		if (mode === 'create') {
			goto('/v1/admin/page');
			return;
		}
		if (mode === 'edit') {
			syncForm();
			editPreview = false;
			mode = 'view';
			if (pageState.url.searchParams.get('edit') === 'true' && page?.slug) {
				goto(`/v1/custom/page/${page.slug}`, { replaceState: true });
			}
		} else {
			editPreview = false;
			mode = 'edit';
		}
	}
</script>

<div
	class="page-engine min-h-screen text-slate-900 selection:bg-blue-100 transition-colors duration-300 {mode !== 'view' ? 'bg-slate-50' : ''}"
	style:background-color={mode === 'view' ? (page?.config?.bgColor || 'white') : undefined}
>
	<main class="mx-auto max-w-5xl px-4 pt-8 sm:px-6 sm:pt-12">
		{#if mode === 'view'}
			<!-- 📄 PAGE VIEW (Body-Focused) -->
			{#if page}
				<article class="animate-fade-in">
					<header class="mb-8 border-b border-slate-200 pb-6">
						{#if page.status === 'DRAFT'}
							<span class="mb-3 inline-block rounded-lg bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">임시 저장 (DRAFT)</span>
						{/if}
						<div class="flex flex-col gap-2">
							<h1 class="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
								{page.title}
							</h1>
							<div class="flex flex-wrap items-center justify-between gap-3">
								<div class="flex flex-wrap items-center gap-4 text-xs font-bold text-slate-400">
									<span class="flex items-center gap-1"><Icon icon="ph:calendar-bold" /> {formatDate(page.published_at)}</span>
									<span class="flex items-center gap-1"><Icon icon="ph:eye-bold" /> {page.view_count || 0} views</span>
								</div>
								<div class="flex flex-wrap items-center gap-2 print:hidden">
									<button
										type="button"
										onclick={() => (showPageQrModal = true)}
										class="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-black text-emerald-700 hover:bg-emerald-100"
									>
										<Icon icon="ph:qr-code-bold" class="h-4 w-4" /> QR
									</button>
									<PrintAssist title={page.title} subtitle={`/v1/custom/page/${page.slug}`} />
									{#if isAdmin}
										<div class="relative">
											<button
												type="button"
												onclick={() => (showAdminMenu = !showAdminMenu)}
												class="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-black text-white shadow-xs transition hover:bg-blue-600"
												aria-expanded={showAdminMenu}
												aria-haspopup="menu"
											>
												<Icon icon="ph:gear-six-bold" class="h-4 w-4" />
												<span>관리</span>
												<Icon icon={showAdminMenu ? 'ph:caret-up-bold' : 'ph:caret-down-bold'} class="h-3.5 w-3.5" />
											</button>
											{#if showAdminMenu}
												<!-- svelte-ignore a11y_click_events_have_key_events -->
												<!-- svelte-ignore a11y_no_static_element_interactions -->
												<div class="fixed inset-0 z-40" onclick={() => (showAdminMenu = false)}></div>
												<div
													role="menu"
													class="absolute right-0 z-50 mt-2 w-48 overflow-hidden rounded-2xl border-2 border-slate-200 bg-white p-1.5 shadow-xl"
												>
													<button
														type="button"
														role="menuitem"
														onclick={() => {
															showAdminMenu = false;
															toggleEdit();
														}}
														class="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-black text-slate-800 hover:bg-blue-50 hover:text-blue-700"
													>
														<Icon icon="ph:pencil-line-bold" class="h-4 w-4 text-blue-600" />
														<span>페이지 편집</span>
													</button>
													{#if page?.id}
														<button
															type="button"
															role="menuitem"
															onclick={() => {
																showAdminMenu = false;
																openRevisionsModal();
															}}
															class="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
														>
															<Icon icon="ph:clock-counter-clockwise-bold" class="h-4 w-4 text-indigo-600" />
															<span>수정 이력 · 롤백</span>
														</button>
														<button
															type="button"
															role="menuitem"
															onclick={() => {
																showAdminMenu = false;
																openViewersModal();
															}}
															class="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold text-slate-700 hover:bg-blue-50 hover:text-blue-700"
														>
															<Icon icon="ph:users-three-bold" class="h-4 w-4 text-blue-600" />
															<span>열람 확인 (log)</span>
														</button>
														<button
															type="button"
															role="menuitem"
															disabled={duplicating}
															onclick={() => {
																showAdminMenu = false;
																handleDuplicatePage();
															}}
															class="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 disabled:opacity-50"
														>
															<Icon icon="ph:copy-bold" class="h-4 w-4 text-emerald-600" />
															<span>페이지 복제 (DRAFT)</span>
														</button>
													{/if}
													<div class="my-1 border-t border-slate-100"></div>
													<a
														href="/v1/admin/page"
														role="menuitem"
														onclick={() => (showAdminMenu = false)}
														class="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold text-slate-600 hover:bg-slate-100"
													>
														<Icon icon="ph:list-bold" class="h-4 w-4 text-slate-400" />
														<span>페이지 관리자 목록</span>
													</a>
												</div>
											{/if}
										</div>
									{/if}
								</div>
							</div>
						</div>
					</header>

					{#if expiryInfo}
						<div class="mb-6 flex items-center gap-2 rounded-2xl border-2 px-4 py-3 text-xs font-black {expiryInfo.expired ? 'border-rose-300 bg-rose-50 text-rose-700' : 'border-amber-200 bg-amber-50 text-amber-800'}">
							<Icon icon="ph:hourglass-high-bold" class="h-4 w-4 shrink-0" />
							<span>{expiryInfo.label}</span>
						</div>
					{/if}

					<!-- 📑 자동 목차 (TOC: H1~H3 2개 이상일 때 자동 표시) -->
					{#if tocItems.length >= 2}
						<nav class="mb-8 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 print:hidden" aria-label="페이지 목차">
							<div class="mb-2 flex items-center gap-1.5 text-xs font-black text-slate-700">
								<Icon icon="ph:list-bullets-bold" class="text-blue-600" />
								<span>목차 ({tocItems.length})</span>
							</div>
							<ul class="space-y-1">
								{#each tocItems as item (item.id)}
									<li style:padding-left="{(item.level - 1) * 14}px">
										<button
											type="button"
											onclick={() => scrollToHeading(item.id)}
											class="text-left text-xs font-bold text-slate-600 transition hover:text-blue-600"
										>
											· {item.text}
										</button>
									</li>
								{/each}
							</ul>
						</nav>
					{/if}

					{#if page.redirect_url}
						<div class="mb-10 rounded-2xl border-2 border-blue-200 bg-blue-50 p-6">
							<p class="mb-4 text-sm font-bold leading-relaxed text-blue-800">
								이 주소는 현재 외부 링크로 연결되어 있습니다.
							</p>
							<a href={page.redirect_url} target="_blank" class="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-black text-white hover:bg-blue-700 transition">
								링크 열기 <Icon icon="ph:arrow-square-out-bold" />
							</a>
						</div>
					{/if}

					<div bind:this={articleBodyEl}>
						<SafeHtml
							html={page.content}
							class="prose prose-slate max-w-none prose-headings:font-bold prose-p:leading-relaxed"
						/>
					</div>

					<PageFooterView footerPage={page.footer_page} options={page.options} />
				</article>
			{:else}
				<div class="flex h-60 flex-col items-center justify-center gap-4 text-slate-400">
					<Icon icon="ph:file-search-bold" class="h-16 w-16" />
					<p class="text-sm font-bold">페이지를 찾을 수 없거나 접근 권한이 없습니다.</p>
				</div>
			{/if}
		{:else}
			<!-- ✍️ PAGE EDIT / CREATE (Admin 스타일 통일) -->
			<div class="page-engine-card rounded-3xl border-2 border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
				<div class="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
					<div class="flex items-center gap-3">
						<div class="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
							<Icon icon="ph:pencil-simple-line-bold" class="text-2xl" />
						</div>
						<div>
							<h2 class="text-xl font-black text-slate-900">
								{mode === 'create' ? '새 페이지 작성' : '페이지 편집'}
							</h2>
							<p class="text-xs font-bold text-slate-500">
								페이지 메타데이터와 Tiptap 본문 콘텐츠를 수정합니다.
							</p>
						</div>
					</div>
					<div class="flex flex-wrap items-center gap-2">
						<button
							type="button"
							onclick={() => (editPreview = !editPreview)}
							class="inline-flex items-center gap-1.5 rounded-xl border-2 px-3.5 py-2 text-xs font-black transition {editPreview
								? 'border-blue-600 bg-blue-600 text-white'
								: 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}"
						>
							<Icon icon={editPreview ? 'ph:pencil-simple-bold' : 'ph:eye-bold'} class="h-4 w-4" />
							<span>{editPreview ? '편집으로 돌아가기' : '미리보기'}</span>
						</button>
						<a
							href="/v1/admin/page"
							class="rounded-xl border-2 border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-600 hover:border-slate-300 hover:text-slate-900 transition"
						>
							관리자 목록
						</a>
						<button
							type="button"
							onclick={toggleEdit}
							class="rounded-xl px-3.5 py-2 text-xs font-bold text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition"
						>
							취소
						</button>
					</div>
				</div>

				{#if editPreview}
					<div class="rounded-2xl border-2 border-blue-200 bg-white p-6">
						<div class="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
							<h3 class="text-2xl font-black text-slate-900">{editForm.title || '(제목 없음)'}</h3>
							<span class="rounded-full bg-blue-100 px-3 py-1 text-[11px] font-black text-blue-700">저장 전 미리보기</span>
						</div>
						<SafeHtml
							html={editForm.content}
							class="prose prose-slate max-w-none prose-headings:font-bold prose-p:leading-relaxed"
						/>
						<PageFooterView footerPage={previewFooterPage} options={buildEditOptions()} />
					</div>
				{:else}
					<div class="space-y-6">
						<!-- 제목 & 슬러그 -->
						<div class="grid grid-cols-1 md:grid-cols-2 gap-5">
							<div>
								<label for="edit-title-input" class="block text-xs font-bold text-slate-700 mb-2">
									페이지 제목 <span class="text-rose-500">*</span>
								</label>
								<input
									id="edit-title-input"
									type="text"
									bind:value={editForm.title}
									class="w-full px-4 py-3 rounded-2xl border-2 border-slate-200 text-sm font-bold focus:border-blue-600 focus:outline-none transition"
									placeholder="페이지 제목을 입력하세요"
								/>
							</div>

							<div>
								<label for="edit-slug-input" class="block text-xs font-bold text-slate-700 mb-2">
									URL 경로 (Slug) <span class="text-rose-500">*</span>
								</label>
								<div class="flex items-center">
									<span class="px-3 py-3 rounded-l-2xl border-2 border-r-0 border-slate-200 bg-slate-50 text-xs font-mono font-bold text-slate-400">
										/v1/custom/page/
									</span>
									<input
										id="edit-slug-input"
										type="text"
										bind:value={editForm.slug}
										class="w-full px-4 py-3 rounded-r-2xl border-2 border-slate-200 text-sm font-mono font-bold focus:border-blue-600 focus:outline-none transition"
										placeholder="about-us"
									/>
								</div>
							</div>
						</div>

						<!-- 상태, 게시일, 접근 권한, 리다이렉트 -->
						<div class="grid grid-cols-1 md:grid-cols-4 gap-5">
							<div>
								<label for="edit-status-select" class="block text-xs font-bold text-slate-700 mb-2">게시 상태</label>
								<select
									id="edit-status-select"
									bind:value={editForm.status}
									class="w-full px-4 py-3 rounded-2xl border-2 border-slate-200 text-xs font-bold focus:border-blue-600 focus:outline-none bg-white transition"
								>
									<option value="PUBLISHED">게시 중 (PUBLISHED)</option>
									<option value="DRAFT">임시 저장 (DRAFT)</option>
								</select>
							</div>

							<div>
								<label for="edit-published-input" class="block text-xs font-bold text-slate-700 mb-2">게시 일시</label>
								<input
									id="edit-published-input"
									type="datetime-local"
									bind:value={editForm.published_at}
									class="w-full px-4 py-3 rounded-2xl border-2 border-slate-200 text-xs font-bold focus:border-blue-600 focus:outline-none transition"
								/>
							</div>

							<div>
								<label for="edit-rank-input" class="block text-xs font-bold text-slate-700 mb-2">최소 등급 (Rank)</label>
								<input
									id="edit-rank-input"
									type="number"
									bind:value={editForm.min_rank}
									min="0"
									max="10"
									class="w-full px-4 py-3 rounded-2xl border-2 border-slate-200 text-xs font-bold focus:border-blue-600 focus:outline-none transition"
								/>
							</div>

							<div>
								<label for="edit-redirect-input" class="block text-xs font-bold text-slate-700 mb-2">리다이렉트 URL (선택)</label>
								<input
									id="edit-redirect-input"
									type="text"
									bind:value={editForm.redirect_url}
									class="w-full px-4 py-3 rounded-2xl border-2 border-slate-200 text-xs font-mono font-bold focus:border-blue-600 focus:outline-none transition"
									placeholder="https://..."
								/>
							</div>
						</div>

						<!-- Content Editor -->
						<div>
							<span class="block text-xs font-bold text-slate-700 mb-2">본문 콘텐츠 (Tiptap 에디터 · 자동 임시저장)</span>
							<TiptapEditor
								bind:content={editForm.content}
								bind:content_json={editForm.content_json}
								slug={editForm.slug}
								{draftKey}
							/>
						</div>

						<!-- 하단 Footer 템플릿 선택 & JSONB 커스텀 속성 -->
						<div class="space-y-4 rounded-2xl border-2 border-slate-200 bg-slate-50/70 p-4 sm:p-5">
							<div class="grid grid-cols-1 gap-4 md:grid-cols-2 md:items-end">
								<div>
									<label for="edit-footer-template-select" class="mb-1.5 block text-xs font-black text-slate-700">
										하단 Footer 템플릿 선택 (고정 반응형)
									</label>
									<select
										id="edit-footer-template-select"
										bind:value={editForm.footer_template}
										class="w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 focus:border-blue-600 focus:outline-none"
									>
										<option value="">사용 안 함 (푸터 없음)</option>
										{#each PAGE_FOOTER_TEMPLATES as tpl (tpl.id)}
											<option value={tpl.id}>{tpl.label}</option>
										{/each}
									</select>
								</div>
								<div class="space-y-1.5">
									<p class="text-[11px] font-medium leading-relaxed text-slate-500">
										{#if selectedEditTpl}
											{selectedEditTpl.description}
										{:else if editForm.footer_slug}
											기존 페이지 연결(<code class="font-mono font-bold text-slate-700">/{editForm.footer_slug}</code>)이
											유지 중입니다. 템플릿을 선택하면 고정 반응형 템플릿으로 전환됩니다.
										{:else}
											반응형이 보장된 3가지 고정 푸터 템플릿 중 하나를 선택하고 아래 JSONB 속성으로 값을 치환할 수 있습니다.
										{/if}
									</p>
									{#if selectedEditTpl}
										<button
											type="button"
											onclick={() => fillEditTemplateFields(selectedEditTpl.id)}
											class="rounded-xl border border-blue-200 bg-blue-50 px-3 py-1 text-[11px] font-black text-blue-700 transition hover:bg-blue-100"
										>
											+ 권장 치환 키 자동 채우기 ({selectedEditTpl.fields.map((f) => f.key).join(', ')})
										</button>
									{/if}
								</div>
							</div>

							<div class="space-y-2.5 border-t border-slate-200 pt-3.5">
								<div class="flex items-center justify-between">
									<span class="flex items-center gap-1.5 text-xs font-black text-slate-600">
										<Icon icon="ph:brackets-curly-bold" class="text-blue-600" />
										<span>Footer 추가 속성 (JSONB)</span>
									</span>
									<button
										type="button"
										onclick={addEditCustomOption}
										class="rounded-xl border border-amber-300 bg-amber-100 px-3 py-1 text-[11px] font-black text-amber-800 transition hover:bg-amber-200"
									>
										+ 속성 추가
									</button>
								</div>

								{#if editForm.customOptions.length > 0}
									<div class="space-y-2">
										{#each editForm.customOptions as opt, idx}
											<div class="flex items-center gap-2">
												<input
													type="text"
													bind:value={opt.key}
													placeholder="KEY (예: 담당부서)"
													class="flex-1 rounded-xl border-2 border-slate-200 bg-slate-900 px-3 py-2 font-mono text-xs font-bold text-white focus:border-blue-500 focus:outline-none"
												/>
												<input
													type="text"
													bind:value={opt.value}
													placeholder="VALUE (예: 안전관리팀)"
													class="flex-[1.5] rounded-xl border-2 border-slate-200 bg-white px-3 py-2 text-xs font-bold focus:border-blue-600 focus:outline-none"
												/>
												<button
													type="button"
													onclick={() => removeEditCustomOption(idx)}
													class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-slate-200 bg-white text-slate-500 transition hover:border-rose-500 hover:bg-rose-500 hover:text-white"
													aria-label="속성 삭제"
												>
													<Icon icon="ph:x-bold" class="text-sm" />
												</button>
											</div>
										{/each}
									</div>
								{:else}
									<p class="text-[11px] text-slate-400">추가된 JSONB 속성이 없습니다. (+ 속성 추가를 눌러 푸터에 항목을 추가할 수 있습니다)</p>
								{/if}
							</div>
						</div>
					</div>
				{/if}

				<div class="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-6">
					<div>
						{#if mode === 'edit' && page?.id}
							<button
								type="button"
								onclick={handleDelete}
								class="rounded-2xl border-2 border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-black text-rose-700 hover:bg-rose-600 hover:text-white transition"
							>
								페이지 삭제
							</button>
						{/if}
					</div>
					<div class="flex items-center gap-3">
						<button
							type="button"
							onclick={toggleEdit}
							class="rounded-2xl border-2 border-slate-200 bg-white px-6 py-3 text-xs font-bold text-slate-600 hover:border-slate-300 hover:bg-slate-50 transition"
						>
							취소
						</button>
						<button
							type="button"
							onclick={handleSave}
							disabled={isLoading}
							class="inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-8 py-3 text-sm font-black text-white shadow-sm hover:bg-blue-700 transition disabled:opacity-50"
						>
							{#if isLoading}
								<span class="loading loading-spinner loading-xs"></span>
								<span>저장 중...</span>
							{:else}
								<Icon icon="ph:floppy-disk-back-bold" class="text-base" />
								<span>변경사항 저장</span>
							{/if}
						</button>
					</div>
				</div>
			</div>
		{/if}
	</main>
</div>

<!-- 🕒 수정 이력(버전 히스토리) & 1클릭 롤백 모달 -->
{#if showRevisionsModal}
	<div class="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs" role="dialog" aria-modal="true">
		<div class="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-3xl border-2 border-slate-200 bg-white p-6 shadow-2xl">
			<div class="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
				<h3 class="flex items-center gap-2 text-base font-black text-slate-900">
					<Icon icon="ph:clock-counter-clockwise-bold" class="text-indigo-600" />
					<span>페이지 수정 이력 · 1클릭 롤백 ({revisions.length}건)</span>
				</h3>
				<button
					type="button"
					onclick={() => (showRevisionsModal = false)}
					class="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
				>
					<Icon icon="ph:x-bold" class="h-5 w-5" />
				</button>
			</div>

			<div class="flex-1 overflow-y-auto space-y-3">
				{#if loadingRevisions}
					<div class="py-12 text-center text-xs font-bold text-slate-400">수정 이력을 불러오는 중...</div>
				{:else if revisions.length === 0}
					<div class="rounded-2xl border-2 border-dashed border-slate-200 py-12 text-center text-xs font-bold text-slate-400">
						저장된 이전 버전 이력이 아직 없습니다. 페이지를 수정하면 이전 버전이 자동 스냅샷됩니다.
					</div>
				{:else}
					{#each revisions as rev (rev.id)}
						<div class="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
							<div class="flex flex-wrap items-center justify-between gap-2">
								<div class="flex flex-wrap items-center gap-2">
									<span class="rounded-md bg-indigo-100 px-2 py-0.5 text-[10px] font-black text-indigo-700">{rev.reason}</span>
									<span class="text-xs font-black text-slate-900">{rev.title}</span>
									<span class="text-[11px] font-bold text-slate-400">
										{rev.editor_name} · {rev.created_at ? new Date(rev.created_at).toLocaleString('ko-KR') : '-'}
									</span>
								</div>
								<div class="flex items-center gap-1.5">
									<button
										type="button"
										onclick={() => (previewRevision = previewRevision?.id === rev.id ? null : rev)}
										class="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
									>
										{previewRevision?.id === rev.id ? '미리보기 닫기' : '내용 보기'}
									</button>
									<button
										type="button"
										disabled={restoringRevId !== null}
										onclick={() => handleRestoreRevision(rev)}
										class="rounded-lg bg-indigo-600 px-3 py-1 text-[11px] font-black text-white hover:bg-indigo-700 disabled:opacity-40"
									>
										{restoringRevId === rev.id ? '복원 중...' : '이 버전으로 롤백'}
									</button>
								</div>
							</div>
							{#if rev.content_preview}
								<p class="text-[11px] text-slate-500 line-clamp-2">{rev.content_preview}</p>
							{/if}
							{#if previewRevision?.id === rev.id}
								<div class="mt-2 max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white p-4">
									<SafeHtml html={rev.content} class="prose prose-sm prose-slate max-w-none" />
								</div>
							{/if}
						</div>
					{/each}
				{/if}
			</div>
		</div>
	</div>
{/if}

<!-- 👥 열람자 현황판 모달 -->
{#if showViewersModal}
	<div class="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs" role="dialog" aria-modal="true">
		<div class="flex max-h-[80vh] w-full max-w-lg flex-col rounded-3xl border-2 border-slate-200 bg-white p-6 shadow-2xl">
			<div class="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
				<h3 class="flex items-center gap-2 text-base font-black text-slate-900">
					<Icon icon="ph:users-three-bold" class="text-blue-600" />
					<span>열람 확인 (log) · {viewersList.length}건</span>
				</h3>
				<button type="button" onclick={() => (showViewersModal = false)} class="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100">
					<Icon icon="ph:x-bold" class="h-5 w-5" />
				</button>
			</div>
			<div class="flex-1 overflow-y-auto space-y-2">
				{#if loadingViewers}
					<div class="py-10 text-center text-xs font-bold text-slate-400">열람자 이력을 불러오는 중...</div>
				{:else if viewersList.length === 0}
					<div class="py-10 text-center text-xs font-bold text-slate-400">기록된 열람자 이력이 아직 없습니다.</div>
				{:else}
					{#each viewersList as v, idx (`${v.username || idx}-${v.viewed_at || v.created_at || idx}`)}
						<div class="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
							<span class="font-black text-slate-800">{v.real_name || v.username || '방문자'}</span>
							<span class="font-mono text-[11px] font-bold text-slate-500">
								{v.viewed_at || v.created_at ? new Date(v.viewed_at || v.created_at || '').toLocaleString('ko-KR') : '-'}
							</span>
						</div>
					{/each}
				{/if}
			</div>
		</div>
	</div>
{/if}

<!-- 🔲 페이지 공유 QR 코드 모달 -->
{#if showPageQrModal && page}
	<div class="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs" role="dialog" aria-modal="true">
		<div class="w-full max-w-sm rounded-3xl border-2 border-slate-200 bg-white p-6 shadow-2xl space-y-4">
			<div class="flex items-center justify-between border-b border-slate-100 pb-3">
				<h3 class="flex items-center gap-2 text-base font-black text-slate-900">
					<Icon icon="ph:qr-code-bold" class="text-emerald-600" />
					<span>페이지 QR 공유</span>
				</h3>
				<button type="button" onclick={() => (showPageQrModal = false)} class="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100">
					<Icon icon="ph:x-bold" class="h-5 w-5" />
				</button>
			</div>
			<div class="flex justify-center">
				<QrCodeCard
					value={pageShareUrl}
					title={page.title}
					subtitle="스캔하여 안내 페이지 열기"
					size={220}
					centerText="PAGE"
					downloadName={`page_${page.slug}_qr`}
				/>
			</div>
			<div class="flex items-center gap-2">
				<input type="text" readonly value={pageShareUrl} class="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[11px] font-bold text-slate-600" />
				<button
					type="button"
					onclick={() => {
						if (navigator.clipboard && pageShareUrl) {
							navigator.clipboard.writeText(pageShareUrl);
							toast.success('페이지 주소가 복사되었습니다.');
						}
					}}
					class="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-black text-white hover:bg-blue-600"
				>
					복사
				</button>
			</div>
		</div>
	</div>
{/if}

<style>
	:global(.page-engine .prose img) {
		border-radius: 0.75rem;
		border: 1px solid #e2e8f0;
		margin: 1.5rem 0;
	}
	:global(.page-engine .prose blockquote) {
		border-left: 3px solid #3b82f6;
		background: #f8fafc;
		padding: 0.75rem 1rem;
		border-radius: 0 0.5rem 0.5rem 0;
	}

	@media (max-width: 767px) and (orientation: portrait) {
		.page-engine-card {
			width: 100vw;
			max-width: 100vw;
			margin-left: calc(50% - 50vw);
			margin-right: calc(50% - 50vw);
			border-left-width: 0;
			border-right-width: 0;
			border-radius: 0;
			box-shadow: none;
			padding-left: 0.75rem;
			padding-right: 0.75rem;
		}
	}
</style>
