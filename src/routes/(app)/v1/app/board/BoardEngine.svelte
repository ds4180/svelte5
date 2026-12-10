<script>
	/**
	 * @file BoardEngine.svelte
	 * @description Svelte 5 기반의 범용 게시판 엔진 (목록, 상세, 쓰기, 수정 통합)
	 * @prop {string} slug  - URL 슬러그 (예: "notice", "notice/42", "notice/42/edit")
	 * @prop {string} appId - 앱 식별자 (기본값: "board")
	 */
	import { onDestroy, untrack } from 'svelte';
	import { fade, fly } from 'svelte/transition';
	import Icon from '@iconify/svelte';
	import * as api from '$lib/api/board';
	import { adminGetAppData, adminUpdateBoard } from '$lib/api/admin';
	import { buildOptionMenuItems } from '$lib/utils/dynamicOptions';
	import * as engines from '$lib/index';
	import ServiceBundleRenderer from '$lib/components/ServiceBundleRenderer.svelte';
	import { goto, invalidateAll } from '$app/navigation';
	import { page as pageState } from '$app/state';
	import TiptapEditor from '$lib/components/TiptapEditor.svelte';
	import PrintAssist from '$lib/components/PrintAssist.svelte';
	import BoardPostModals from './components/BoardPostModals.svelte';
	import { clearTiptapDraft } from '$lib/utils/tiptapDraft';
	import SafeHtml from '$lib/components/SafeHtml.svelte';
	import ServiceLockNotice from '$lib/components/ServiceLockNotice.svelte';
	import SearchFilterBar from '$lib/components/SearchFilterBar.svelte';
	import Pagination from '$lib/components/Pagination.svelte';
	import BoardListLayout from './layouts/BoardListLayout.svelte';
	import BoardGalleryLayout from './layouts/BoardGalleryLayout.svelte';
	import BoardBlogLayout from './layouts/BoardBlogLayout.svelte';
	import {
		getBoardCategories,
		ALL_POST_META_KEYS,
		buildPostMetaMenuItems,
		getPostMetaPresentation
	} from './layouts/boardUtils';
	import { getAuthContext } from '$lib/runes/auth.svelte';
	import { navState } from '$lib/runes/nav.svelte';
	import { toast } from '$lib/runes/toast.svelte';
	import { formatDate } from '$lib/utils';
	import { formatApiError } from '$lib/utils/error';
	import { env } from '$env/dynamic/public';
	import {
		parseBoardRoute,
		isUserBoardAdmin,
		computeEditorLockPermission,
		validateBoardPostForm,
		saveBoardPost
	} from '$lib/services/boardService';

	const PUBLIC_SERVER_URL = env.PUBLIC_SERVER_URL || '';

	/** @type {{ slug: string, appId?: string, initialData?: any }} */
	let { slug, appId = 'board', initialData = null } = $props();

	const auth = getAuthContext();

	// --- [라우팅 및 모드 분석] ---
	let mode = $state('list'); // list, view, write, edit
	let boardSlug = $state('');
	let postId = $state(/** @type {string | null} */ (null));
	let currentPage = $state(1);
	let pageSize = $state(10);
	let keyword = $state('');
	let selectedCategory = $state('전체');
	let statusFilter = $state('all');
	let unreadOnly = $state(false);
	let mineOnly = $state(false);
	let markingRecentRead = $state(false);
	let dateFromAutoSet = $state(false);
	let dateFrom = $state('');
	let dateTo = $state('');
	let showAdvancedFilters = $state(false);
	let showPostRevisions = $state(false);
	let showPostQrModal = $state(false);
	let duplicatingPost = $state(false);
	/** @type {HTMLDivElement | null} */
	let postBodyEl = $state(null);
	/** @type {Array<{ id: string; text: string; level: number }>} */
	let postTocItems = $state([]);
	let sort = $state('latest');

	// --- [데이터 상태] ---
	let appInfo = $state(untrack(() => initialData?.app_info || null));
	let posts = $state(untrack(() => initialData?.posts || []));
	let board = $state(untrack(() => initialData?.board || null));
	let post = $state(untrack(() => initialData?.post || null));
	let bindings = $state(untrack(() => initialData?.bindings || []));
	let total = $state(untrack(() => initialData?.total || 0));
	let isLoading = $state(false);
	let errorMessage = $state('');
	let boardCategories = $derived(getBoardCategories(board?.options));
	let boardAdminRank = $derived(Number(appInfo?.min_write_rank ?? 4));
	let fromUnread = $derived(pageState.url.searchParams.get('from') === 'unread');

	// 🛡️ [4단계 권한 기반 쓰기 권한 파생 상태]
	let canWrite = $derived(
		auth.canAccess({
			action: 'write',
			minWriteRank: board?.min_write_rank ?? 2,
			minReadRank: board?.min_read_rank ?? 0,
			allowGroups: board?.allow_groups ?? [],
			denyGroups: board?.deny_groups ?? []
		})
	);

	let isBoardAdmin = $derived(isUserBoardAdmin(auth.user, board, boardAdminRank));

	let canModifyPost = $derived(
		Boolean(post) &&
			(isBoardAdmin ||
				(canWrite &&
					((post.user_id && post.user_id === auth.user?.id) ||
						(post.author_id && post.author_id === auth.user?.id))))
	);

	// 🛡️ 글쓰기/수정 URL 직접 진입 시 사전 잠금 판별 객체
	let editorLockPermission = $derived(
		computeEditorLockPermission(auth.user, /** @type {any} */ (mode), canWrite, canModifyPost, post)
	);

	let ActiveListLayout = $derived(
		board?.layout_type === 'gallery'
			? BoardGalleryLayout
			: board?.layout_type === 'blog'
				? BoardBlogLayout
				: BoardListLayout
	);

	// --- [폼 상태] ---
	let editForm = $state({
		title: '',
		content: '',
		content_json: /** @type {any} */ (null),
		extra_data: /** @type {Record<string, any>} */ ({}),
		status: 'published'
	});

	function resetEditForm() {
		editForm = {
			title: '',
			content: '',
			content_json: null,
			extra_data: /** @type {Record<string, any>} */ ({}),
			status: 'published'
		};
	}

	/** 경로 파싱 함수 */
	function parsePath() {
		const parsed = parseBoardRoute(slug);
		boardSlug = parsed.boardSlug;
		mode = parsed.mode;
		postId = parsed.postId;
		if (mode === 'write') {
			resetEditForm();
		}
	}

	// 초기 파싱
	parsePath();

	/** @param {string} key @param {any} nextValue */
	async function handleBoardOptionChange(key, nextValue) {
		if (!board) return;
		const prevOptions = board.options && typeof board.options === 'object' ? board.options : {};
		const nextOptions = { ...prevOptions, [key]: nextValue };
		board = { ...board, options: nextOptions };

		if (isBoardAdmin && board.id) {
			try {
				await adminUpdateBoard(board.id, { options: nextOptions });
				toast.success(`세부 옵션('${key}')이 저장되었습니다.`);
				if (key === 'use_pin' && mode === 'list') {
					await loadData(true);
				}
			} catch (e) {
				board = { ...board, options: prevOptions };
				toast.error('옵션 저장 실패: ' + formatApiError(e));
			}
		} else {
			toast.info(`세부 옵션('${key}')이 현재 화면에 적용되었습니다.`);
		}
	}

	let activeExtra = $derived(/** @type {Record<string, any>} */ (editForm.extra_data || {}));
	let isPinFeatureEnabled = $derived.by(() => {
		const raw = board?.options?.use_pin;
		if (raw === undefined) return true;
		if (raw && typeof raw === 'object' && 'value' in raw) return Boolean(raw.value);
		return Boolean(raw);
	});

	async function handleQuickPostMetaToggle(
		/** @type {string} */ key,
		/** @type {any} */ nextValue
	) {
		if (!post?.id) return;
		const prevExtra = post.extra_data && typeof post.extra_data === 'object' ? post.extra_data : {};
		const nextExtra = { ...prevExtra, [key]: nextValue };
		post = { ...post, extra_data: nextExtra };
		try {
			await api.updatePost(post.id, { extra_data: nextExtra });
			if (key === 'is_pinned') {
				toast.success(
					nextValue ? '📌 이 글이 상단 고정되었습니다.' : '상단 고정이 해제되었습니다.'
				);
			} else {
				toast.success('게시물 설정이 저장되었습니다.');
			}
		} catch (e) {
			post = { ...post, extra_data: prevExtra };
			toast.error('저장 실패: ' + formatApiError(e));
		}
	}

	function handlePostMetaChange(/** @type {string} */ key, /** @type {any} */ nextValue) {
		const prev =
			editForm.extra_data && typeof editForm.extra_data === 'object' ? editForm.extra_data : {};
		editForm.extra_data = /** @type {Record<string, any>} */ ({ ...prev, [key]: nextValue });
	}

	/** @param {number} days */
	function getDaysAgoIsoDate(days) {
		const d = new Date();
		d.setDate(d.getDate() - days);
		const y = d.getFullYear();
		const m = String(d.getMonth() + 1).padStart(2, '0');
		const day = String(d.getDate()).padStart(2, '0');
		return `${y}-${m}-${day}`;
	}

	function toggleUnreadOnly() {
		unreadOnly = !unreadOnly;
		if (unreadOnly) {
			if (!dateFrom) {
				dateFrom = getDaysAgoIsoDate(90);
				dateFromAutoSet = true;
			}
		} else if (dateFromAutoSet) {
			dateFrom = '';
			dateFromAutoSet = false;
		}
		currentPage = 1;
		loadData(true);
	}

	async function handleMarkRecentRead() {
		if (!boardSlug || markingRecentRead) return;
		if (!confirm('안 읽은 게시글을 모두 읽음으로 표시할까요?')) return;
		markingRecentRead = true;
		try {
			const res = await api.markRecentPostsRead(boardSlug, {
				date_from: dateFrom || undefined,
				date_to: dateTo || undefined
			});
			const cnt = Number(res?.marked_count || 0);
			if (cnt > 0) {
				toast.success(`게시글 ${cnt}건을 읽음 처리했습니다.`);
			} else {
				toast.info('읽지 않은 게시글이 없습니다.');
			}
			currentPage = 1;
			await loadData(true);
		} catch (e) {
			toast.error('일괄 읽음 처리 실패: ' + formatApiError(e));
		} finally {
			markingRecentRead = false;
		}
	}

	// 📌 우측 다이나믹 폼(DynamicSidebar): 글쓰기/수정 시 게시물 메타 폼, 목록/상세 시 게시판 설정(+관리자 빠른 고정) 폼 주입
	$effect(() => {
		const slugVal = boardSlug;
		const b = board;
		const currentMode = mode;
		const currentPost = post;
		const pinEnabled = isPinFeatureEnabled;

		if (!slugVal || !b) {
			navState.clearPageMenus();
			return;
		}

		const isAdmin = isBoardAdmin;

		if (currentMode === 'write' || currentMode === 'edit') {
			const metaSnapshot = editForm.extra_data;
			const writeKeys = Array.isArray(b.options?.write_meta_keys)
				? b.options.write_meta_keys
				: null;
			let items = buildPostMetaMenuItems(
				metaSnapshot,
				isAdmin,
				handlePostMetaChange,
				writeKeys,
				boardCategories
			);
			if (!pinEnabled) {
				items = items.filter(
					(item) => item.metaKey !== 'is_pinned' && item.metaKey !== 'pin_until'
				);
			}
			navState.setPageMenus(items);
		} else {
			const items = [];
			if (currentMode === 'view' && currentPost && (isAdmin || canModifyPost)) {
				const viewKeys = Array.isArray(b.options?.view_meta_keys) ? b.options.view_meta_keys : null;
				let metaItems = buildPostMetaMenuItems(
					currentPost.extra_data,
					isAdmin,
					handleQuickPostMetaToggle,
					viewKeys,
					boardCategories
				);
				if (!pinEnabled) {
					metaItems = metaItems.filter(
						(item) => item.metaKey !== 'is_pinned' && item.metaKey !== 'pin_until'
					);
				}
				items.push(...metaItems);
			}
			items.push(...buildOptionMenuItems(b.options, handleBoardOptionChange));
			navState.setPageMenus(items);
		}
	});

	onDestroy(() => {
		navState.clearPageMenus();
	});

	// 🔄 initialData 변경(invalidateAll 등) 시 목록/상세 상태 즉시 동기화
	$effect(() => {
		if (initialData) {
			appInfo = initialData.app_info || appInfo;
			posts = initialData.posts || [];
			post = initialData.post || null;
			board = initialData.board || null;
			bindings = initialData.bindings || [];
			total = initialData.total || 0;
		}
	});

	// 🔄 슬러그 변경 감지 (Svelte 5 클라이언트 라우팅 대응)
	let currentSlug = $state(untrack(() => slug));
	$effect(() => {
		if (slug !== currentSlug) {
			untrack(() => {
				const prevBoardSlug = boardSlug;
				currentSlug = slug;
				parsePath();

				if (boardSlug !== prevBoardSlug) {
					keyword = '';
					sort = 'latest';
					currentPage = 1;
				}

				if (initialData) {
					posts = initialData.posts || [];
					post = initialData.post || null;
					board = initialData.board || null;
					bindings = initialData.bindings || [];
					total = initialData.total || 0;
				}

				loadData(true);
			});
		}
	});

	// 컴포넌트 초기화 시 데이터 로드
	loadData();

	// --- [데이터 로드] ---
	async function loadData(forceRefresh = false) {
		if (isLoading) return;

		if (!boardSlug) {
			errorMessage = '잘못된 접근입니다. 게시판 주소(Slug)를 입력해 주세요.';
			return;
		}

		const hasSSRData =
			!forceRefresh && Boolean(initialData) && (mode === 'list' ? board !== null : post !== null);

		if (hasSSRData) {
			console.log('🚀 [BoardEngine] SSR data hydrated — skipping API fetch');
			if (mode === 'edit' && post) {
				editForm = {
					title: post.title || '',
					content: post.content || '',
					content_json: post.content_json ?? null,
					extra_data: post.extra_data || {},
					status: post.status || 'published'
				};
			}
			return;
		}

		isLoading = true;
		errorMessage = '';
		try {
			// ✅ [Hardcoding Zero] 게시판 전용 API 대신 범용 데이터 API 호출
			const data = await adminGetAppData('board', slug, {
				page: currentPage - 1,
				size: pageSize,
				keyword: keyword,
				sort: sort,
				category: selectedCategory === '전체' ? '' : selectedCategory,
				status_filter: statusFilter === 'all' ? '' : statusFilter,
				unread_only: unreadOnly ? 'true' : '',
				mine_only: mineOnly ? 'true' : '',
				date_from: dateFrom,
				date_to: dateTo
			});

			if (data?.app_info) {
				appInfo = data.app_info;
			}
			if (mode === 'list') {
				const instance = data.instance || {};
				posts = instance.posts || [];
				board = data.parent_config || null;
				total = instance.total || 0;
				bindings = data.bindings || [];
			} else if (mode === 'view' || mode === 'edit') {
				post = data.instance || null;
				board = data.parent_config || null;
				bindings = data.bindings || [];

				if (mode === 'edit' && post) {
					editForm = {
						title: post.title,
						content: post.content,
						content_json: post.content_json,
						extra_data: post.extra_data || {},
						status: post.status || 'published'
					};
				}
			}
		} catch (e) {
			console.error('[BoardEngine] 데이터 로딩 실패:', e);
			errorMessage = `데이터를 불러오지 못했습니다: ${formatApiError(e)}`;
		} finally {
			isLoading = false;
		}
	}

	const SYSTEM_META_KEYS = new Set([
		...ALL_POST_META_KEYS,
		'allow_groups',
		'deny_groups',
		'attachments',
		'pinned_comment_id',
		'accepted_comment_id'
	]);

	// 긴 게시글 H1~H3 자동 목차(TOC) 추출
	$effect(() => {
		const htmlStr = post?.content;
		if (mode !== 'view' || !htmlStr || !postBodyEl) {
			postTocItems = [];
			return;
		}
		let cancelled = false;
		setTimeout(() => {
			if (cancelled || !postBodyEl) return;
			const headings = Array.from(postBodyEl.querySelectorAll('h1, h2, h3'));
			/** @type {Array<{ id: string; text: string; level: number }>} */
			const items = [];
			headings.forEach((h, idx) => {
				const text = (h.textContent || '').trim();
				if (!text) return;
				const id = h.id || `post-toc-${idx}`;
				h.id = id;
				/** @type {HTMLElement} */ (h).style.scrollMarginTop = '96px';
				items.push({ id, text, level: Number(h.tagName.slice(1)) || 2 });
			});
			postTocItems = items;
		}, 100);
		return () => {
			cancelled = true;
		};
	});

	async function handleDuplicatePost() {
		if (!post?.id || duplicatingPost) return;
		if (!confirm('이 게시글을 임시저장(DRAFT) 복사본으로 복제하시겠습니까?')) return;
		duplicatingPost = true;
		try {
			const dup = await api.duplicatePost(post.id);
			toast.success('복사본이 생성되었습니다. 편집 화면으로 이동합니다.');
			await goto(`/v1/app/board/${boardSlug}/${dup.id}/edit`, { invalidateAll: true });
		} catch (e) {
			toast.error('복제 실패: ' + formatApiError(e));
		} finally {
			duplicatingPost = false;
		}
	}

	/** 상세 화면에 표시할 사용자 정의 커스텀 필드 목록 (시스템 메타 키 제외 + 한글 라벨 매핑) */
	let visibleCustomFields = $derived.by(() => {
		const extra = post?.extra_data;
		if (!extra || typeof extra !== 'object') return [];
		const defs = Array.isArray(board?.fields_def) ? board.fields_def : [];
		const defMap = new Map(defs.map((/** @type {any} */ f) => [f.key, f]));
		/** @type {Array<{ key: string; label: string; value: string }>} */
		const rows = [];
		const seen = new Set();

		// 1. fields_def 정의 순서 우선 표시
		for (const f of defs) {
			if (!f?.key || SYSTEM_META_KEYS.has(f.key)) continue;
			const rawVal = extra[f.key];
			if (rawVal === undefined || rawVal === null || rawVal === '') continue;
			seen.add(f.key);
			const formatted =
				typeof rawVal === 'boolean' ? (rawVal ? '예' : '아니오') : String(rawVal);
			rows.push({ key: f.key, label: f.label || f.key, value: formatted });
		}
		// 2. 정의 외 추가 커스텀 키 (시스템 메타 제외)
		for (const [key, rawVal] of Object.entries(extra)) {
			if (seen.has(key) || SYSTEM_META_KEYS.has(key)) continue;
			if (rawVal === undefined || rawVal === null || rawVal === '') continue;
			const def = defMap.get(key);
			const formatted =
				typeof rawVal === 'boolean' ? (rawVal ? '예' : '아니오') : String(rawVal);
			rows.push({ key, label: def?.label || key, value: formatted });
		}
		return rows;
	});

	// --- [액션 핸들러] ---
	async function handleSave() {
		if (isLoading) return;

		const validation = validateBoardPostForm(editForm);
		if (!validation.ok) {
			toast.warning(validation.message);
			return;
		}

		// 동적 커스텀 필드 필수(required) 검증
		const defs = Array.isArray(board?.fields_def) ? board.fields_def : [];
		for (const field of defs) {
			if (!field?.required || !field?.key) continue;
			const val = editForm.extra_data?.[field.key];
			const missing =
				field.type === 'checkbox'
					? val !== true
					: val === undefined || val === null || String(val).trim() === '';
			if (missing) {
				toast.warning(`'${field.label || field.key}' 항목은 필수 입력입니다.`);
				return;
			}
		}

		try {
			isLoading = true;
			const result = await saveBoardPost({
				mode: mode === 'edit' ? 'edit' : 'write',
				boardSlug,
				postId,
				board,
				editForm,
				serverUrl: PUBLIC_SERVER_URL
			});
			editForm.content = result.content;
			editForm.content_json = result.content_json;
			toast.success(mode === 'write' ? '게시글이 등록되었습니다.' : '게시글이 수정되었습니다.');

			if (mode === 'write') {
				currentPage = 1;
				keyword = '';
				sort = 'latest';
			}
			resetEditForm();
			clearTiptapDraft(`board:${boardSlug}:${mode === 'edit' && postId ? postId : 'new'}`);
			isLoading = false;
			const targetUrl = result.savedId
				? `/v1/app/board/${boardSlug}/${result.savedId}`
				: `/v1/app/board/${boardSlug}`;
			await goto(targetUrl, { invalidateAll: true });
			await invalidateAll();
		} catch (e) {
			toast.error('저장 실패: ' + formatApiError(e));
		} finally {
			isLoading = false;
		}
	}

	// --- [관리자 일괄 작업 상태] ---
	let bulkMode = $state(false);
	/** @type {number[]} */
	let selectedPostIds = $state([]);
	let bulkBusy = $state(false);
	let moveTargetSlug = $state('');
	/** @type {Array<{ id: number; slug: string; name: string }>} */
	let availableBoards = $state([]);

	async function toggleBulkMode() {
		bulkMode = !bulkMode;
		selectedPostIds = [];
		if (bulkMode && availableBoards.length === 0) {
			try {
				availableBoards = await api.getSimpleBoardList();
			} catch {
				// ignore
			}
		}
	}

	/** @param {number} id */
	function toggleSelectPost(id) {
		if (selectedPostIds.includes(id)) {
			selectedPostIds = selectedPostIds.filter((pid) => pid !== id);
		} else {
			selectedPostIds = [...selectedPostIds, id];
		}
	}

	function toggleSelectAllPosts() {
		const pageIds = posts.map((/** @type {any} */ p) => Number(p.id));
		if (pageIds.length > 0 && pageIds.every((/** @type {number} */ id) => selectedPostIds.includes(id))) {
			selectedPostIds = [];
		} else {
			selectedPostIds = pageIds;
		}
	}

	/** @param {'delete' | 'pin' | 'unpin' | 'move'} action */
	async function executeBulkAction(action) {
		if (selectedPostIds.length === 0 || bulkBusy) return;
		if (action === 'move' && !moveTargetSlug) {
			toast.warning('이동할 대상 게시판을 선택해 주세요.');
			return;
		}
		const labelMap = { delete: '삭제', pin: '공지 고정', unpin: '공지 해제', move: '게시판 이동' };
		if (!confirm(`선택한 ${selectedPostIds.length}개 게시글을 일괄 [${labelMap[action]}] 하시겠습니까?`)) return;

		bulkBusy = true;
		try {
			const res = await api.bulkOperatePosts(boardSlug, {
				action,
				post_ids: selectedPostIds,
				target_board_slug: action === 'move' ? moveTargetSlug : undefined
			});
			toast.success(`${res?.affected ?? selectedPostIds.length}건 일괄 ${labelMap[action]} 완료!`);
			selectedPostIds = [];
			await loadData(true);
		} catch (e) {
			toast.error('일괄 작업 실패: ' + formatApiError(e));
		} finally {
			bulkBusy = false;
		}
	}

	async function handleDelete() {
		if (!postId) return;
		if (!confirm('정말 삭제하시겠습니까?')) return;
		try {
			isLoading = true;
			await api.deletePost(postId);
			toast.success('게시물이 삭제되었습니다.');
			isLoading = false;
			await goto(`/v1/app/board/${boardSlug}`, { invalidateAll: true });
			await invalidateAll();
		} catch (e) {
			toast.error('삭제 실패: ' + formatApiError(e));
		} finally {
			isLoading = false;
		}
	}

	function goToEdit() {
		goto(`/v1/app/board/${boardSlug}/${postId}/edit`);
	}

	/** @param {number} p */
	function handlePageChange(p) {
		currentPage = p;
		loadData(true);
	}

	function handleSearch() {
		currentPage = 1;
		loadData(true);
	}
</script>

<!-- 🎨 메인 디자인 컨테이너 -->
<div class="board-engine-container w-full text-slate-900">
	{#if isLoading}
		<div
			class="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-white/75 backdrop-blur-xs"
		>
			<div
				class="h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600"
			></div>
			<p class="text-xs font-bold text-slate-500">데이터 불러오는 중...</p>
		</div>
	{/if}

	{#if errorMessage}
		<div
			class="mx-auto mb-6 flex max-w-4xl items-center gap-4 rounded-2xl border-2 border-rose-200 bg-rose-50 p-5 text-rose-800"
		>
			<Icon icon="ph:warning-circle-bold" class="h-8 w-8 flex-shrink-0 text-rose-600" />
			<div>
				<h3 class="text-sm font-black">오류 안내</h3>
				<p class="text-xs font-bold opacity-80">{errorMessage}</p>
			</div>
		</div>
	{/if}

	<div class="mx-auto max-w-5xl space-y-8">
		{#if !boardSlug}
			<div
				class="flex h-[50vh] flex-col items-center justify-center gap-6 rounded-3xl border-2 border-slate-200 bg-white p-10 text-center shadow-sm"
			>
				<Icon icon="ph:map-pin-line-bold" class="h-16 w-16 text-rose-500" />
				<div class="space-y-2">
					<h2 class="text-2xl font-black tracking-tight text-slate-900">잘못된 게시판 경로</h2>
					<p class="max-w-md text-sm font-medium text-slate-500">
						요청하신 경로가 불완전합니다. 전체 게시판 목록에서 게시판을 선택해 주세요.
					</p>
				</div>
				<a
					href="/v1/app/board"
					class="inline-flex items-center justify-center rounded-2xl bg-slate-900 px-6 py-3 text-xs font-black text-white transition hover:bg-blue-600"
				>
					전체 게시판 목록 보기
				</a>
			</div>
		{:else}
			<!-- 📑 HEADER AREA -->
			<header
				class="flex flex-col items-start justify-between gap-5 border-b border-slate-200 pb-6 md:flex-row md:items-end"
			>
				<div class="space-y-2">
					<div class="flex items-center gap-2">
						<span class="rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-black text-blue-700">
							{boardSlug}
						</span>
						<span class="text-xs font-bold text-slate-400">
							{mode === 'list'
								? '목록'
								: mode === 'view'
									? '상세'
									: mode === 'write'
										? '글쓰기'
										: '수정'}
						</span>
					</div>
					<h1 class="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
						{board?.name || boardSlug || '불러오는 중...'}
					</h1>
					{#if board?.description}
						<p class="max-w-xl text-xs font-medium text-slate-500 sm:text-sm">
							{board.description}
						</p>
					{/if}
				</div>

				<div class="flex flex-wrap items-center gap-2.5">
					<div class="flex items-center gap-2">
						{#if mode === 'list' && canWrite}
							<a
								href="/v1/app/board/{boardSlug}/write"
								class="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-black text-white shadow-sm transition hover:bg-blue-700"
							>
								<Icon icon="ph:pencil-line-bold" class="h-4 w-4" />
								<span>글쓰기</span>
							</a>
						{/if}
						{#if mode === 'list' && isBoardAdmin}
							<a
								href={api.getBoardExportCsvUrl(boardSlug, { keyword, category: selectedCategory })}
								download
								class="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border-2 border-emerald-200 bg-emerald-50 px-3.5 text-xs font-black text-emerald-700 transition hover:bg-emerald-100"
								title="현재 목록을 엑셀(CSV)로 내보내기"
							>
								<Icon icon="ph:file-csv-bold" class="h-4 w-4" />
								<span class="hidden sm:inline">CSV</span>
							</a>
							<button
								type="button"
								onclick={toggleBulkMode}
								class="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border-2 px-3.5 text-xs font-black transition {bulkMode
									? 'border-slate-900 bg-slate-900 text-white'
									: 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}"
							>
								<Icon icon="ph:check-square-offset-bold" class="h-4 w-4" />
								<span>{bulkMode ? '일괄 관리 닫기' : '일괄 관리'}</span>
							</button>
						{:else if mode !== 'list'}
							{#if mode === 'view' && post}
								<PrintAssist
									title={post.title || '게시글 인쇄'}
									subtitle={`${board?.name || boardSlug} · #${post.board_seq ?? post.id}`}
								/>
							{/if}
							{#if fromUnread}
								<a
									href="/v1/pages/unread"
									class="inline-flex h-10 items-center justify-center rounded-xl border-2 border-blue-200 bg-blue-50 px-4 text-xs font-black text-blue-700 transition hover:bg-blue-100"
								>
									← 안 읽은 글로
								</a>
							{/if}
							<a
								href="/v1/app/board/{boardSlug}"
								class="inline-flex h-10 items-center justify-center rounded-xl border-2 border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
							>
								← 목록으로
							</a>
						{/if}
						{#if isBoardAdmin}
							<a
								href="/v1/app/board"
								class="inline-flex h-10 items-center justify-center rounded-xl border-2 border-slate-200 bg-white px-4 text-xs font-bold text-slate-600 transition hover:bg-slate-50"
								title="전체 게시판 목록"
							>
								전체 게시판
							</a>
						{/if}
					</div>
				</div>
			</header>

			<!-- 📄 MAIN CONTENT AREA -->
			<section class="animate-fade-in">
				{#if mode === 'list'}
					<div class="flex flex-col gap-4">
						<!-- 카테고리 & 관리자 상태 필터 바 -->
						<div class="flex flex-wrap items-center justify-between gap-2">
							<div class="flex flex-wrap items-center gap-1.5">
								{#each ['전체', ...boardCategories] as cat}
									<button
										type="button"
										onclick={() => {
											selectedCategory = cat;
											currentPage = 1;
											loadData(true);
										}}
										class="rounded-xl px-3 py-1.5 text-xs font-black transition {selectedCategory ===
										cat
											? 'bg-slate-900 text-white shadow-xs'
											: 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'}"
									>
										{cat}
									</button>
								{/each}
							</div>
							{#if isBoardAdmin}
								<div class="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
									{#each [
										{ key: 'all', label: '전체 상태' },
										{ key: 'draft', label: '임시저장(DRAFT)' },
										{ key: 'scheduled', label: '예약글' }
									] as st (st.key)}
										<button
											type="button"
											onclick={() => {
												statusFilter = st.key;
												currentPage = 1;
												loadData(true);
											}}
											class="rounded-lg px-2.5 py-1 text-[11px] font-black transition {statusFilter === st.key
												? 'bg-indigo-600 text-white shadow-xs'
												: 'text-slate-600 hover:bg-white'}"
										>
											{st.label}
										</button>
									{/each}
								</div>
							{/if}
						</div>

						<SearchFilterBar bind:keyword bind:sort bind:pageSize {total} onSearch={handleSearch} />

						<!-- 🔎 고급 필터 바 (안 읽은 글 / 내 글 / 작성 기간) -->
						<div class="flex flex-wrap items-center gap-2 text-xs">
							{#if auth.user}
								<button
									type="button"
									onclick={toggleUnreadOnly}
									class="inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 font-bold transition {unreadOnly
										? 'border-blue-600 bg-blue-600 text-white'
										: 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}"
									title="읽지 않은 글만 보기"
								>
									<Icon icon="ph:eye-slash-bold" class="h-3.5 w-3.5" />
									<span>안 읽은 글만</span>
								</button>
								{#if unreadOnly}
									<button
										type="button"
										onclick={handleMarkRecentRead}
										disabled={markingRecentRead}
										class="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-black text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50"
										title="안 읽은 글을 모두 읽음 처리합니다"
									>
										<Icon icon="ph:checks-bold" class="h-3.5 w-3.5" />
											<span>{markingRecentRead ? '처리 중...' : '모두 읽음 처리'}</span>
									</button>
								{/if}
								<a
									href="/v1/pages/unread"
									class="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-bold text-slate-600 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
									title="전체 게시판의 안 읽은 글 한곳에서 모아보기"
								>
									<Icon icon="ph:tray-bold" class="h-3.5 w-3.5" />
									<span>전체 통합</span>
								</a>
								<button
									type="button"
									onclick={() => {
										mineOnly = !mineOnly;
										currentPage = 1;
										loadData(true);
									}}
									class="inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 font-bold transition {mineOnly
										? 'border-slate-900 bg-slate-900 text-white'
										: 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}"
								>
									<Icon icon="ph:user-bold" class="h-3.5 w-3.5" />
									<span>내가 쓴 글</span>
								</button>
							{/if}
							<button
								type="button"
								onclick={() => (showAdvancedFilters = !showAdvancedFilters)}
								class="inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 font-bold transition {showAdvancedFilters || dateFrom || dateTo
									? 'border-indigo-300 bg-indigo-50 text-indigo-700'
									: 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}"
							>
								<Icon icon="ph:calendar-blank-bold" class="h-3.5 w-3.5" />
								<span>기간 필터</span>
							</button>
							{#if showAdvancedFilters || dateFrom || dateTo}
								<div class="flex flex-wrap items-center gap-1.5">
									<input
										type="date"
										bind:value={dateFrom}
										onchange={() => {
											dateFromAutoSet = false;
											currentPage = 1;
											loadData(true);
										}}
										class="rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-700"
									/>
									<span class="text-slate-400">~</span>
									<input
										type="date"
										bind:value={dateTo}
										onchange={() => {
											currentPage = 1;
											loadData(true);
										}}
										class="rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-700"
									/>
									{#if dateFrom || dateTo}
										<button
											type="button"
											onclick={() => {
												dateFrom = '';
												dateTo = '';
												currentPage = 1;
												loadData(true);
											}}
											class="rounded-lg px-2 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-50"
										>
											초기화
										</button>
									{/if}
								</div>
							{/if}
						</div>

						{#if bulkMode && isBoardAdmin && posts.length > 0}
							<div class="rounded-2xl border-2 border-slate-900 bg-slate-50 p-4 shadow-sm space-y-3">
								<div class="flex flex-wrap items-center justify-between gap-2">
									<div class="flex items-center gap-2">
										<button
											type="button"
											onclick={toggleSelectAllPosts}
											class="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-black text-slate-700 hover:bg-slate-100"
										>
											{selectedPostIds.length === posts.length ? '전체 해제' : '현재 페이지 전체 선택'}
										</button>
										<span class="text-xs font-black text-blue-700">{selectedPostIds.length}개 선택됨</span>
									</div>
									<div class="flex flex-wrap items-center gap-1.5">
										<button
											type="button"
											disabled={bulkBusy || selectedPostIds.length === 0}
											onclick={() => executeBulkAction('pin')}
											class="rounded-lg bg-amber-500 px-2.5 py-1.5 text-xs font-black text-white hover:bg-amber-600 disabled:opacity-40"
										>
											공지 고정
										</button>
										<button
											type="button"
											disabled={bulkBusy || selectedPostIds.length === 0}
											onclick={() => executeBulkAction('unpin')}
											class="rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-50 disabled:opacity-40"
										>
											고정 해제
										</button>
										<select
											bind:value={moveTargetSlug}
											class="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-bold text-slate-700"
										>
											<option value="">이동 대상 게시판...</option>
											{#each availableBoards.filter((b) => b.slug !== boardSlug) as b (b.slug)}
												<option value={b.slug}>{b.name} ({b.slug})</option>
											{/each}
										</select>
										<button
											type="button"
											disabled={bulkBusy || selectedPostIds.length === 0 || !moveTargetSlug}
											onclick={() => executeBulkAction('move')}
											class="rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-black text-white hover:bg-indigo-700 disabled:opacity-40"
										>
											이동
										</button>
										<button
											type="button"
											disabled={bulkBusy || selectedPostIds.length === 0}
											onclick={() => executeBulkAction('delete')}
											class="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-black text-white hover:bg-rose-700 disabled:opacity-40"
										>
											선택 삭제
										</button>
									</div>
								</div>
								<div class="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
									{#each posts as p (p.id)}
										<label class="flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs transition {selectedPostIds.includes(Number(p.id)) ? 'border-blue-500 bg-blue-50 font-black text-blue-900' : 'border-slate-200 bg-white text-slate-700'}">
											<input
												type="checkbox"
												checked={selectedPostIds.includes(Number(p.id))}
												onchange={() => toggleSelectPost(Number(p.id))}
												class="h-4 w-4 rounded"
											/>
											<span class="font-mono text-[10px] text-slate-400">#{p.id}</span>
											<span class="truncate">{p.title}</span>
										</label>
									{/each}
								</div>
							</div>
						{/if}

						{#if posts.length === 0 && !isLoading}
							<div
								class="flex h-60 flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-slate-200 bg-white text-slate-400"
							>
								<Icon icon="ph:article-bold" class="h-14 w-14 opacity-40" />
								<p class="text-sm font-bold">등록된 게시글이 없습니다.</p>
							</div>
						{:else}
							<ActiveListLayout {posts} {boardSlug} boardOptions={board?.options || {}} />

							<!-- 🔢 PAGINATION (공용 Pagination 컴포넌트) -->
							<Pagination
								{total}
								currentPage={currentPage - 1}
								size={pageSize}
								onPageChange={(pageZero) => handlePageChange(pageZero + 1)}
							/>
						{/if}
					</div>
				{:else if mode === 'view'}
					{#if !post && !isLoading}
						<div
							class="flex h-64 flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed border-slate-200 bg-white text-slate-400"
						>
							<Icon icon="ph:file-dashed-bold" class="h-14 w-14 opacity-40" />
							<p class="text-sm font-bold">게시물을 찾을 수 없습니다.</p>
							<a
								href="/v1/app/board/{boardSlug}"
								class="rounded-xl border-2 border-slate-200 bg-white px-5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
							>
								← 목록으로
							</a>
						</div>
					{:else if post}
						{@const viewMeta = getPostMetaPresentation(post, board?.options)}
						{@const viewBindings = viewMeta.allowComment
							? bindings
							: (bindings || []).filter((/** @type {any} */ b) => {
									const idStr = [
										b?.service_id,
										b?.engine_id,
										b?.engine_key,
										b?.registry_code,
										b?.service_component
									]
										.filter(Boolean)
										.join(' ')
										.toLowerCase();
									return !idStr.includes('comment') && !idStr.includes('coment');
								})}
						<article class="mx-auto max-w-4xl" in:fade={{ duration: 250 }}>
							<div
								class="board-fullbleed-card rounded-3xl border-2 p-6 shadow-sm sm:p-10 {viewMeta.cardToneClass}"
							>
								<!-- 📋 게시물 헤더 블록 -->
								<header class="border-b border-slate-200 pb-6">
									<div class="flex flex-wrap items-center gap-2">
										{#if viewMeta.isPinned}
											<span
												class="rounded-lg bg-amber-500 px-2.5 py-1 text-xs font-black text-white"
												>📌 상단고정</span
											>
										{/if}
										{#if viewMeta.category}
											<span
												class="rounded-lg px-2.5 py-1 text-xs font-black {viewMeta.categoryClass}"
												>{viewMeta.category}</span
											>
										{/if}
										{#if viewMeta.isNew}
											<span
												class="rounded-lg bg-rose-500 px-2 py-0.5 text-[11px] font-black text-white"
												>NEW</span
											>
										{/if}
										{#if viewMeta.isSecret}
											<span
												class="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-black text-white"
												>🔒 비밀글</span
											>
										{/if}
										{#if viewMeta.effectiveDate}
											<span
												class="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700"
												>시행일 {viewMeta.effectiveDate}</span
											>
										{/if}
										{#if viewMeta.routeNo || viewMeta.vehicleNo}
											<span class="rounded-lg bg-sky-50 px-2.5 py-1 text-xs font-bold text-sky-700"
												>{[viewMeta.routeNo, viewMeta.vehicleNo].filter(Boolean).join(' · ')}</span
											>
										{/if}
										<a
											href="/v1/app/board/{boardSlug}"
											class="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600 transition hover:bg-slate-200"
										>
											{board?.name || boardSlug} · NO.{post.board_seq ?? post.id}
										</a>
										{#if post.status && post.status !== 'published'}
											<span
												class="rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800"
											>
												{post.status}
											</span>
										{/if}
									</div>

									<h1
										class="mt-3 text-2xl tracking-tight sm:text-3xl {viewMeta.titleWeightClass} {viewMeta.titleColorClass}"
									>
										{#if viewMeta.icon}<span class="mr-2">{viewMeta.icon}</span>{/if}{post.title}
									</h1>

									<div
										class="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-bold text-slate-500"
									>
										<span class="inline-flex items-center gap-1.5 text-slate-700">
											<Icon icon="ph:user-bold" class="h-3.5 w-3.5 text-slate-400" />
											<span
												>{post.user_name ||
													post.author_name ||
													post.user?.real_name ||
													post.user?.username ||
													'작성자'}</span
											>
										</span>
										<span class="inline-flex items-center gap-1.5 text-slate-400">
											<Icon icon="ph:calendar-blank-bold" class="h-3.5 w-3.5" />
											<span>작성 {formatDate(post.create_date || post.created_at)}</span>
										</span>
										{#if post.modify_date || post.updated_at}
											<span class="inline-flex items-center gap-1.5 text-slate-400">
												<Icon icon="ph:pencil-line-bold" class="h-3.5 w-3.5" />
												<span>수정 {formatDate(post.modify_date || post.updated_at)}</span>
											</span>
										{/if}
										<span class="inline-flex items-center gap-1.5 text-slate-500 sm:ml-auto">
											<Icon icon="ph:eye-bold" class="h-3.5 w-3.5 text-slate-400" />
											<span>조회 {post.view_count || 0}</span>
										</span>
									</div>
								</header>

								<!-- 📄 본문 콘텐츠 -->
								<!-- 📑 긴 게시글 자동 목차 (H1~H3 2개 이상) -->
								{#if postTocItems.length >= 2}
									<nav class="mt-6 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 print:hidden" aria-label="게시글 목차">
										<div class="mb-2 flex items-center gap-1.5 text-xs font-black text-slate-700">
											<Icon icon="ph:list-bullets-bold" class="text-blue-600" />
											<span>본문 목차 ({postTocItems.length})</span>
										</div>
										<ul class="space-y-1">
											{#each postTocItems as item (item.id)}
												<li style:padding-left="{(item.level - 1) * 14}px">
													<button
														type="button"
														onclick={() => document.getElementById(item.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
														class="text-left text-xs font-bold text-slate-600 hover:text-blue-600"
													>
														· {item.text}
													</button>
												</li>
											{/each}
										</ul>
									</nav>
								{/if}

								<div bind:this={postBodyEl}>
									{#key post.id}
										<SafeHtml
											html={post.content}
											class="prose max-w-none pt-8 text-base leading-relaxed text-slate-800 prose-slate"
										/>
									{/key}
								</div>

								{#if viewMeta.ctaUrl}
									<div class="mt-6">
										<a
											href={viewMeta.ctaUrl}
											class="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-xs font-black text-white shadow-sm transition hover:bg-indigo-700"
										>
											<Icon icon="ph:arrow-square-out-bold" class="h-4 w-4" />
											<span>{viewMeta.ctaLabel}</span>
										</a>
									</div>
								{/if}

								<!-- 🗂 사용자 정의 커스텀 필드 표시 (시스템 메타 키 제외 + 한글 라벨 매핑) -->
								{#if visibleCustomFields.length > 0}
									<section class="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-5">
										<h3 class="mb-3 flex items-center gap-1.5 text-xs font-black text-slate-700">
											<Icon icon="ph:list-dashes-bold" class="h-4 w-4 text-blue-600" />
											<span>추가 정보</span>
										</h3>
										<dl class="grid grid-cols-1 gap-3 md:grid-cols-2">
											{#each visibleCustomFields as item (item.key)}
												<div class="rounded-xl border border-slate-200 bg-white p-3.5">
													<dt class="mb-0.5 text-[11px] font-bold text-slate-400">{item.label}</dt>
													<dd class="whitespace-pre-wrap text-sm font-bold text-slate-800">{item.value}</dd>
												</div>
											{/each}
										</dl>
									</section>
								{/if}

								<!-- 🔧 액션 푸터 -->
								<footer
									class="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-6"
								>
									<div class="flex flex-wrap gap-2">
										<button
											type="button"
											onclick={() => (showPostQrModal = true)}
											class="inline-flex items-center gap-1.5 rounded-xl border-2 border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-black text-emerald-700 transition hover:bg-emerald-100"
										>
											<Icon icon="ph:qr-code-bold" class="h-4 w-4" /> QR 공유
										</button>
										<a
											href={api.getPostAttachmentsZipUrl(post.id)}
											download
											class="inline-flex items-center gap-1.5 rounded-xl border-2 border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
											title="게시글 첨부파일 일괄 ZIP 다운로드"
										>
											<Icon icon="ph:file-zip-bold" class="h-4 w-4 text-amber-600" /> 첨부 ZIP
										</a>
										{#if canWrite}
											<button
												type="button"
												disabled={duplicatingPost}
												onclick={handleDuplicatePost}
												class="inline-flex items-center gap-1.5 rounded-xl border-2 border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
											>
												<Icon icon="ph:copy-bold" class="h-4 w-4" /> 복제
											</button>
										{/if}
										{#if canModifyPost}
											<button
												type="button"
												onclick={() => (showPostRevisions = true)}
												class="inline-flex items-center gap-1.5 rounded-xl border-2 border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-black text-indigo-700 transition hover:bg-indigo-100"
											>
												<Icon icon="ph:clock-counter-clockwise-bold" class="h-4 w-4" /> 수정 이력
											</button>
											<button
												class="inline-flex items-center gap-1.5 rounded-xl border-2 border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
												onclick={goToEdit}
											>
												<Icon icon="ph:pencil-simple-bold" class="h-4 w-4" /> 수정
											</button>
											<button
												class="inline-flex items-center gap-1.5 rounded-xl border-2 border-rose-200 bg-white px-4 py-2 text-xs font-bold text-rose-600 transition hover:bg-rose-50"
												onclick={handleDelete}
											>
												<Icon icon="ph:trash-bold" class="h-4 w-4" /> 삭제
											</button>
										{/if}
									</div>
									<a
										href="/v1/app/board/{boardSlug}"
										class="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white transition hover:bg-blue-600"
									>
										<Icon icon="ph:list-bold" class="h-4 w-4" /> 목록으로
									</a>
								</footer>

								<!-- ⬅️➡️ 이전글 / 다음글 네비게이션 -->
								{#if post.prev_post || post.next_post}
									<nav class="mt-6 grid grid-cols-1 gap-2.5 border-t border-slate-100 pt-5 sm:grid-cols-2" aria-label="이전글 및 다음글">
										{#if post.prev_post}
											<a
												href="/v1/app/board/{boardSlug}/{post.prev_post.id}"
												class="group flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3 transition hover:border-blue-300 hover:bg-blue-50/50"
											>
												<Icon icon="ph:arrow-left-bold" class="h-4 w-4 shrink-0 text-slate-400 group-hover:text-blue-600" />
												<div class="min-w-0">
													<div class="text-[10px] font-black text-slate-400">이전글</div>
													<div class="truncate text-xs font-black text-slate-800 group-hover:text-blue-700">{post.prev_post.title}</div>
												</div>
											</a>
										{:else}
											<div class="hidden sm:block"></div>
										{/if}
										{#if post.next_post}
											<a
												href="/v1/app/board/{boardSlug}/{post.next_post.id}"
												class="group flex items-center justify-end gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-right transition hover:border-blue-300 hover:bg-blue-50/50"
											>
												<div class="min-w-0">
													<div class="text-[10px] font-black text-slate-400">다음글</div>
													<div class="truncate text-xs font-black text-slate-800 group-hover:text-blue-700">{post.next_post.title}</div>
												</div>
												<Icon icon="ph:arrow-right-bold" class="h-4 w-4 shrink-0 text-slate-400 group-hover:text-blue-600" />
											</a>
										{/if}
									</nav>
								{/if}
							</div>

							<!-- 💬 Dynamic Service Bindings (블록/인라인/2분할/카드묶음 동적 레이아웃 렌더링) -->
							{#if !viewMeta.allowComment}
								<div class="mt-4 flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-bold text-slate-500">
									<Icon icon="ph:chat-circle-slash-bold" class="h-4 w-4 text-slate-400" />
									<span>이 게시글은 댓글 작성이 비활성화되어 있습니다.</span>
								</div>
							{/if}
							<ServiceBundleRenderer
								bindings={viewBindings}
								{post}
								{appId}
								instanceId={postId}
								accessLevel={Number(board?.min_read_rank ?? 0) === 0 ? 'PUBLIC' : 'PROTECTED'}
								{boardSlug}
							/>

							<BoardPostModals
								postId={post.id}
								postTitle={post.title || ''}
								{boardSlug}
								bind:showRevisions={showPostRevisions}
								bind:showQrModal={showPostQrModal}
								onRestored={() => loadData(true)}
							/>
						</article>
					{/if}
				{:else if mode === 'write' || mode === 'edit'}
					{#if editorLockPermission}
						<div
							class="mx-auto max-w-3xl space-y-4 rounded-3xl border-2 border-slate-200 bg-white p-6 shadow-sm sm:p-8"
						>
							<ServiceLockNotice
								permission={editorLockPermission}
								serviceLabel={mode === 'edit' ? '게시글 수정' : '게시글 작성'}
							/>
							<div class="flex justify-end">
								<a
									href="/v1/app/board/{boardSlug}"
									class="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-blue-600"
								>
									<Icon icon="ph:list-bold" class="h-4 w-4" /> 목록으로
								</a>
							</div>
						</div>
					{:else}
						<div class="mx-auto max-w-5xl">
							<div
								class="board-fullbleed-card rounded-3xl border-2 border-slate-200 bg-white p-6 shadow-sm sm:p-8"
							>
								<div class="mb-6 flex items-center justify-between border-b border-slate-100 pb-4">
									<div class="flex items-center gap-3">
										<div
											class="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-50 text-blue-600"
										>
											<Icon icon="ph:pencil-simple-line-bold" class="text-xl" />
										</div>
										<div>
											<h2 class="text-lg font-black text-slate-900">
												{mode === 'write' ? '새 게시글 작성' : '게시글 수정'}
											</h2>
											<p class="text-xs font-bold text-slate-500">
												{board?.name || boardSlug}
											</p>
										</div>
									</div>
									<a
										href="/v1/app/board/{boardSlug}"
										class="rounded-xl px-3.5 py-2 text-xs font-bold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
									>
										취소
									</a>
								</div>

								<div class="space-y-6">
									<!-- 우측 다이나믹 폼 메타 안내 배너 -->
									<div
										class="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-xs"
									>
										<div class="flex items-center gap-2 font-bold text-indigo-800">
											<Icon icon="ph:magic-wand-bold" class="h-4 w-4 shrink-0 text-indigo-600" />
											<span
												>우측 <strong>Dynamic Form</strong> 패널에서 카테고리·상단고정·배경색·NEW·비밀글·예약게시
												등 메타 정보를 설정할 수 있습니다.</span
											>
										</div>
										<div class="flex flex-wrap items-center gap-1.5">
											{#if activeExtra.category}
												<span
													class="rounded-md bg-white px-2 py-0.5 text-[11px] font-black text-indigo-700"
													>{activeExtra.category}</span
												>
											{/if}
											{#if activeExtra.is_pinned}
												<span
													class="rounded-md bg-amber-500 px-2 py-0.5 text-[11px] font-black text-white"
													>📌 상단고정</span
												>
											{/if}
											{#if activeExtra.is_secret}
												<span
													class="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] font-black text-white"
													>🔒 비밀글</span
												>
											{/if}
										</div>
									</div>

									<div>
										<label
											for="board-title-input"
											class="mb-2 block text-xs font-bold text-slate-700"
										>
											제목 <span class="text-rose-500">*</span>
										</label>
										<input
											id="board-title-input"
											type="text"
											bind:value={editForm.title}
											class="w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-3 text-sm font-bold transition focus:border-blue-600 focus:outline-none"
											placeholder="게시글 제목을 입력하세요"
										/>
									</div>

									<!-- 동적 커스텀 필드 -->
									{#if board?.fields_def && board.fields_def.length > 0}
										<div
											class="grid grid-cols-1 gap-5 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 md:grid-cols-2"
										>
											{#each board.fields_def as field (field.key)}
												<div class={field.type === 'textarea' ? 'md:col-span-2' : ''}>
													<label for="board-field-{field.key}" class="mb-1.5 block text-xs font-bold text-slate-700">
														{field.label}
														{#if field.required}
															<span class="text-rose-500">*</span>
														{/if}
													</label>
													{#if field.type === 'number'}
														<input
															id="board-field-{field.key}"
															type="number"
															bind:value={editForm.extra_data[field.key]}
															class="w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm font-bold transition focus:border-blue-600 focus:outline-none"
														/>
													{:else if field.type === 'date'}
														<input
															id="board-field-{field.key}"
															type="date"
															bind:value={editForm.extra_data[field.key]}
															class="w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm font-bold transition focus:border-blue-600 focus:outline-none"
														/>
													{:else if field.type === 'textarea'}
														<textarea
															id="board-field-{field.key}"
															rows="3"
															bind:value={editForm.extra_data[field.key]}
															placeholder={field.placeholder || ''}
															class="w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm font-bold transition focus:border-blue-600 focus:outline-none"
														></textarea>
													{:else if field.type === 'checkbox'}
														<label class="flex cursor-pointer items-center gap-2 rounded-2xl border-2 border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700">
															<input
																id="board-field-{field.key}"
																type="checkbox"
																bind:checked={editForm.extra_data[field.key]}
																class="h-4 w-4 rounded"
															/>
															<span>{field.placeholder || '예 (확인/동의)'}</span>
														</label>
													{:else if field.type === 'select'}
														<select
															id="board-field-{field.key}"
															bind:value={editForm.extra_data[field.key]}
															class="w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm font-bold transition focus:border-blue-600 focus:outline-none"
														>
															<option value="">-- 선택하세요 --</option>
															{#each String(field.options_text || '')
																.split(',')
																.map((s) => s.trim()) as opt (opt)}
																{#if opt}
																	<option value={opt}>{opt}</option>
																{/if}
															{/each}
														</select>
													{:else}
														<input
															id="board-field-{field.key}"
															type="text"
															bind:value={editForm.extra_data[field.key]}
															placeholder={field.placeholder || ''}
															class="w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm font-bold transition focus:border-blue-600 focus:outline-none"
														/>
													{/if}
												</div>
											{/each}
										</div>
									{/if}

									<div>
										<span class="mb-2 block text-xs font-bold text-slate-700">
											본문 콘텐츠 (표준 에디터)
										</span>
										<TiptapEditor
											bind:content={editForm.content}
											bind:content_json={editForm.content_json}
											slug={boardSlug}
											draftKey={`board:${boardSlug}:${mode === 'edit' && postId ? postId : 'new'}`}
										/>
									</div>

									<div class="flex items-center justify-end gap-3 border-t border-slate-100 pt-6">
										<a
											href="/v1/app/board/{boardSlug}"
											class="rounded-2xl border-2 border-slate-200 bg-white px-6 py-3 text-xs font-bold text-slate-600 transition hover:bg-slate-50"
										>
											취소
										</a>
										<button
											type="button"
											class="inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-8 py-3 text-sm font-black text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
											onclick={handleSave}
											disabled={isLoading}
										>
											{#if isLoading}
												<span class="loading loading-xs loading-spinner"></span>
												<span>저장 중...</span>
											{:else}
												<Icon icon="ph:floppy-disk-back-bold" class="h-4 w-4" />
												<span>{mode === 'write' ? '게시글 등록' : '수정사항 저장'}</span>
											{/if}
										</button>
									</div>
								</div>
							</div>
						</div>
					{/if}
				{/if}
			</section>
		{/if}
	</div>
</div>

<style>
	/* 📱 모바일 세로 모드 + 하단 퀵 내비게이션 바 활성화(< 768px) 구간: 게시판 카드 좌우 여백 0 */
	@media (max-width: 767px) and (orientation: portrait) {
		:global(.board-fullbleed-card) {
			width: 100vw;
			max-width: 100vw;
			margin-left: calc(50% - 50vw);
			margin-right: calc(50% - 50vw);
			border-left-width: 0;
			border-right-width: 0;
			border-radius: 0;
			box-shadow: none;
			padding-left: 1rem;
			padding-right: 1rem;
		}
	}
</style>
