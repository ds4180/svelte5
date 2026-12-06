import {
	ALL_POST_META_KEYS,
	DEFAULT_POST_CATEGORIES
} from '../../../app/board/layouts/boardUtils';

export interface CustomFieldDef {
	key: string;
	label: string;
	type: string;
	placeholder?: string;
	options_text?: string;
	[key: string]: any;
}

export interface BoardFormState {
	id: number | null;
	slug: string;
	name: string;
	description: string;
	layout_type: string;
	items_per_page: number;
	min_read_rank: number;
	min_write_rank: number;
	service_instance_id: number | null;
	service_app_ids: any[];
	fields_def: CustomFieldDef[];
	options: Record<string, any>;
	is_active: boolean;
	[key: string]: any;
}

export interface BoardItem {
	id: number;
	slug: string;
	name: string;
	description?: string;
	layout_type?: string;
	items_per_page?: number;
	min_read_rank?: number;
	min_write_rank?: number;
	service_instance_id?: number | null;
	service_app_ids?: any[];
	fields_def?: CustomFieldDef[];
	options?: Record<string, any>;
	is_active?: boolean;
	[key: string]: any;
}

export interface ServiceInstanceItem {
	id: number;
	name: string;
	service_app_ids?: any[];
	[key: string]: any;
}

export interface ServiceAppItem {
	id: number;
	name: string;
	engine_id?: string;
	[key: string]: any;
}

export interface ServiceRegistryItem {
	id: string;
	name: string;
	[key: string]: any;
}

export interface BoardOptionEntry {
	key: string;
	label: string;
	type: string;
	value: any;
	dynamic_form: boolean;
	raw: Record<string, any> | null;
}

export type MetaModeKey = 'write_meta_keys' | 'view_meta_keys';

export const DEFAULT_BOARD_OPTIONS: Record<string, any> = {
	use_list: true,
	use_view: true,
	use_pin: {
		label: '상단 고정 사용',
		type: 'toggle',
		description: '공지글 상단 고정 기능 활성화',
		value: true
	},
	new_hours: 24,
	categories: [...DEFAULT_POST_CATEGORIES],
	admin_groups: [] as string[],
	view_meta_keys: [...ALL_POST_META_KEYS],
	write_meta_keys: [...ALL_POST_META_KEYS]
};

export const BOARD_PUSH_OPTION_ITEMS = [
	{
		key: 'push_on_post',
		title: '새 글 작성 시 푸시 발송',
		desc: '이 게시판 열람 권한을 가진 구독자에게 알림 전송 (작성자 제외)'
	},
	{
		key: 'push_on_comment',
		title: '새 댓글 작성 시 푸시 발송',
		desc: '게시글 작성자 본인에게 댓글 알림 전송 (본인 댓글 제외)'
	},
	{
		key: 'push_on_reply',
		title: '대댓글(답글) 작성 시 푸시 발송',
		desc: '원댓글 작성자 본인에게 답글 알림 전송 (본인 및 중복 발송 제외)'
	}
];
