import {
	BoldIcon,
	Heading2Icon,
	Heading3Icon,
	ItalicIcon,
	ListIcon,
	ListOrderedIcon,
	Redo2Icon,
	UnderlineIcon,
	Undo2Icon,
} from "lucide-react";
import { baseKeymap, setBlockType, toggleMark } from "prosemirror-commands";
import { history, redo, undo } from "prosemirror-history";
import { keymap } from "prosemirror-keymap";
import type { MarkType, NodeType } from "prosemirror-model";
import {
	liftListItem,
	sinkListItem,
	splitListItem,
	wrapInList,
} from "prosemirror-schema-list";
import { type Command, EditorState } from "prosemirror-state";
import { EditorView } from "prosemirror-view";
import type React from "react";
import { useEffect, useReducer, useRef } from "react";
import { cn } from "#/lib/utils";
import {
	parseRichText,
	type RichTextDoc,
	richTextSchema,
	richTextValue,
} from "./schema";

const { nodes, marks } = richTextSchema;

function createState(value: unknown) {
	return EditorState.create({
		schema: richTextSchema,
		doc: parseRichText(value) ?? undefined,
		plugins: [
			history(),
			keymap({
				"Mod-z": undo,
				"Mod-y": redo,
				"Shift-Mod-z": redo,
				"Mod-b": toggleMark(marks.strong),
				"Mod-i": toggleMark(marks.em),
				"Mod-u": toggleMark(marks.underline),
				Enter: splitListItem(nodes.list_item),
				Tab: sinkListItem(nodes.list_item),
				"Shift-Tab": liftListItem(nodes.list_item),
			}),
			keymap(baseKeymap),
		],
	});
}

function markActive(state: EditorState, type: MarkType) {
	const { from, $from, to, empty } = state.selection;
	if (empty) return !!type.isInSet(state.storedMarks ?? $from.marks());
	return state.doc.rangeHasMark(from, to, type);
}

function blockActive(
	state: EditorState,
	type: NodeType,
	attrs?: Record<string, unknown>,
) {
	const parent = state.selection.$from.parent;
	if (parent.type !== type) return false;
	return (
		!attrs || Object.entries(attrs).every(([k, v]) => parent.attrs[k] === v)
	);
}

function listActive(state: EditorState, type: NodeType) {
	const { $from } = state.selection;
	for (let d = $from.depth; d > 0; d--) {
		const node = $from.node(d);
		if (node.type === nodes.bullet_list || node.type === nodes.ordered_list)
			return node.type === type;
	}
	return false;
}

const toggleHeading =
	(level: number): Command =>
	(state, dispatch) =>
		blockActive(state, nodes.heading, { level })
			? setBlockType(nodes.paragraph)(state, dispatch)
			: setBlockType(nodes.heading, { level })(state, dispatch);

const toggleList =
	(type: NodeType): Command =>
	(state, dispatch) =>
		listActive(state, type)
			? liftListItem(nodes.list_item)(state, dispatch)
			: wrapInList(type)(state, dispatch);

export function RichTextEditor({
	id,
	value,
	onChange,
	onBlur,
	disabled,
	invalid,
	placeholder,
	className,
}: {
	id?: string;
	value: unknown;
	onChange: (value: RichTextDoc | null) => void;
	onBlur?: () => void;
	disabled?: boolean;
	invalid?: boolean;
	placeholder?: string;
	className?: string;
}) {
	const mount = useRef<HTMLDivElement>(null);
	const view = useRef<EditorView | null>(null);
	const initial = useRef(value);
	const emitted = useRef<string>(JSON.stringify(value ?? null));
	const handlers = useRef({ onChange, onBlur });
	handlers.current = { onChange, onBlur };
	const [, refresh] = useReducer((n: number) => n + 1, 0);

	useEffect(() => {
		if (!mount.current) return;
		const editor = new EditorView(mount.current, {
			state: createState(initial.current),
			attributes: { "aria-multiline": "true", role: "textbox" },
			dispatchTransaction(tr) {
				const next = editor.state.apply(tr);
				editor.updateState(next);
				if (tr.docChanged) {
					const json = richTextValue(next.doc);
					emitted.current = JSON.stringify(json);
					handlers.current.onChange(json);
				}
				refresh();
			},
			handleDOMEvents: {
				blur: () => {
					handlers.current.onBlur?.();
					return false;
				},
			},
		});
		view.current = editor;
		refresh();
		return () => {
			editor.destroy();
			view.current = null;
		};
	}, []);

	useEffect(() => {
		const editor = view.current;
		if (!editor) return;
		const incoming = JSON.stringify(value ?? null);
		if (incoming === emitted.current) return;
		emitted.current = incoming;
		editor.updateState(createState(value));
		refresh();
	}, [value]);

	useEffect(() => {
		view.current?.setProps({ editable: () => !disabled });
		if (id) view.current?.dom.setAttribute("id", id);
		if (invalid) view.current?.dom.setAttribute("aria-invalid", "true");
		else view.current?.dom.removeAttribute("aria-invalid");
	}, [disabled, id, invalid]);

	const state = view.current?.state;
	const run = (command: Command) => {
		const editor = view.current;
		if (!editor || disabled) return;
		command(editor.state, editor.dispatch);
		editor.focus();
	};
	const tools: {
		label: string;
		icon: React.ReactNode;
		command: Command;
		active?: boolean;
	}[] = [
		{
			label: "Đậm (Ctrl+B)",
			icon: <BoldIcon />,
			command: toggleMark(marks.strong),
			active: !!state && markActive(state, marks.strong),
		},
		{
			label: "Nghiêng (Ctrl+I)",
			icon: <ItalicIcon />,
			command: toggleMark(marks.em),
			active: !!state && markActive(state, marks.em),
		},
		{
			label: "Gạch chân (Ctrl+U)",
			icon: <UnderlineIcon />,
			command: toggleMark(marks.underline),
			active: !!state && markActive(state, marks.underline),
		},
		{
			label: "Tiêu đề lớn",
			icon: <Heading2Icon />,
			command: toggleHeading(2),
			active: !!state && blockActive(state, nodes.heading, { level: 2 }),
		},
		{
			label: "Tiêu đề nhỏ",
			icon: <Heading3Icon />,
			command: toggleHeading(3),
			active: !!state && blockActive(state, nodes.heading, { level: 3 }),
		},
		{
			label: "Gạch đầu dòng",
			icon: <ListIcon />,
			command: toggleList(nodes.bullet_list),
			active: !!state && listActive(state, nodes.bullet_list),
		},
		{
			label: "Đánh số",
			icon: <ListOrderedIcon />,
			command: toggleList(nodes.ordered_list),
			active: !!state && listActive(state, nodes.ordered_list),
		},
		{ label: "Hoàn tác (Ctrl+Z)", icon: <Undo2Icon />, command: undo },
		{ label: "Làm lại (Ctrl+Y)", icon: <Redo2Icon />, command: redo },
	];
	const empty = !state || richTextValue(state.doc) === null;

	return (
		<div
			className={cn(
				"overflow-hidden rounded-2xl border bg-input/30 transition-[color,box-shadow] focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/30",
				invalid && "border-destructive ring-3 ring-destructive/20",
				disabled && "opacity-60",
				className,
			)}
		>
			<div className="flex flex-wrap items-center gap-0.5 border-b bg-muted/40 p-1">
				{tools.map((t, i) => (
					<span key={t.label} className="flex items-center">
						{(i === 3 || i === 5 || i === 7) && (
							<span className="mx-1 h-5 w-px bg-border" />
						)}
						<button
							type="button"
							title={t.label}
							aria-label={t.label}
							aria-pressed={t.active ?? undefined}
							disabled={disabled || !state || !t.command(state)}
							onMouseDown={(e) => e.preventDefault()}
							onClick={() => run(t.command)}
							className={cn(
								"flex size-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-background hover:text-foreground disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4",
								t.active && "bg-background text-foreground shadow-xs",
							)}
						>
							{t.icon}
						</button>
					</span>
				))}
			</div>
			<div className="relative">
				{empty && placeholder && (
					<p className="pointer-events-none absolute top-3 left-3 text-sm text-muted-foreground">
						{placeholder}
					</p>
				)}
				<div ref={mount} className="rich-text px-3 py-3" />
			</div>
		</div>
	);
}
