/**
 * ============================================================================
 * [Tiptap 커스텀 텍스트·이미지 확장 (src/lib/components/tiptap/textExtensions.ts)]
 * ============================================================================
 */
import { Extension } from '@tiptap/core';
import Image from '@tiptap/extension-image';

// 🎨 Custom Font Size Extension
export const FontSize = Extension.create({
	name: 'fontSize',
	addOptions() {
		return { types: ['textStyle'] };
	},
	addGlobalAttributes() {
		return [
			{
				types: this.options.types,
				attributes: {
					fontSize: {
						default: null,
						parseHTML: (el: HTMLElement) => el.style.fontSize.replace(/['"]+/g, ''),
						renderHTML: (attr: Record<string, any>) =>
							attr.fontSize ? { style: `font-size: ${attr.fontSize}` } : {}
					}
				}
			}
		];
	},
	addCommands() {
		return {
			setFontSize:
				(size: string) =>
				({ chain }: { chain: any }) =>
					chain().setMark('textStyle', { fontSize: size }).run(),
			unsetFontSize:
				() =>
				({ chain }: { chain: any }) =>
					chain().setMark('textStyle', { fontSize: null }).removeEmptyTextStyle().run()
		} as any;
	}
});

// 🖍️ Custom Color Extension
export const Color = Extension.create({
	name: 'color',
	addOptions() {
		return { types: ['textStyle'] };
	},
	addGlobalAttributes() {
		return [
			{
				types: this.options.types,
				attributes: {
					color: {
						default: null,
						parseHTML: (el: HTMLElement) => el.style.color.replace(/['"]+/g, ''),
						renderHTML: (attr: Record<string, any>) =>
							attr.color ? { style: `color: ${attr.color}` } : {}
					}
				}
			}
		];
	},
	addCommands() {
		return {
			setColor:
				(color: string) =>
				({ chain }: { chain: any }) =>
					chain().setMark('textStyle', { color }).run(),
			unsetColor:
				() =>
				({ chain }: { chain: any }) =>
					chain().setMark('textStyle', { color: null }).removeEmptyTextStyle().run()
		} as any;
	}
});

// 🖼️ 반응형 인라인·크기·정렬 지원 이미지 확장 (데스크탑/모바일 자동 대응)
export const ResponsiveImage = Image.extend({
	addAttributes() {
		return {
			...this.parent?.(),
			width: {
				default: null,
				parseHTML: (el) => el.getAttribute('data-width') || null,
				renderHTML: (attrs) => (attrs.width ? { 'data-width': attrs.width } : {})
			},
			align: {
				default: 'inline',
				parseHTML: (el) => el.getAttribute('data-align') || 'inline',
				renderHTML: (attrs) => (attrs.align ? { 'data-align': attrs.align } : {})
			}
		};
	}
});
