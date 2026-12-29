import { ArrowDownIcon, ArrowUpIcon, PlusIcon, Trash2Icon } from "lucide-react";
import type React from "react";
import { useCallback, useMemo } from "react";
import type { ProductionType } from "#/api/production-order-api";
import { DragHandle } from "#/components/common/drag-handle";
import { useDragSort } from "#/components/common/drag-sort";
import { CellField, CellInput } from "#/components/common/form-fields";
import { Button } from "#/components/ui/button";
import { Table, TableBody, TableCell, TableRow } from "#/components/ui/table";
import { ItemCombobox } from "#/features/items/components/item-combobox";
import { UnitSelect } from "#/features/items/components/unit-select";
import { cn } from "#/lib/utils";
import {
	emptyLine,
	type LineDrop,
	lineMoveIndex,
	type PhaseValue,
} from "../bom-form";
import { componentItemTypes } from "../constants";
import type { BomForm } from "./bom-editor";
import {
	BomTableCells,
	BomTableHeader,
	createBomColumns,
	phaseGroup,
	useBomTable,
} from "./bom-table";

type EditorPhase = PhaseValue & { index: number };

type EditorLine = {
	id: string;
	index: number;
	no: number;
	slot: number;
	up?: LineDrop;
	down?: LineDrop;
};

type Slot = { drop: LineDrop; index?: number };

type HandleProps = ReturnType<typeof useDragSort>["handleProps"];

const col = createBomColumns<EditorPhase, EditorLine>();

const CELL = "block p-0 whitespace-normal md:table-cell md:p-1";
const MOUSE_HIDDEN = "md:pointer-fine:hidden";
const PINNED = "md:sticky md:z-10 md:bg-card";
const PINNED_EDGE =
	"md:after:absolute md:after:inset-y-0 md:after:right-0 md:after:w-px md:after:bg-border";

function LineCell({
	label,
	children,
}: {
	label: string;
	children: React.ReactNode;
}) {
	return (
		<div className="min-w-0 space-y-1">
			<div className="text-xs text-muted-foreground md:hidden">{label}</div>
			{children}
		</div>
	);
}

function buildGroups(form: BomForm, type: ProductionType) {
	const { phases, lines } = form.state.values;
	const groups: (EditorPhase | null)[] =
		type === "PACKAGING"
			? [null]
			: phases.map((phase, index) => ({ ...phase, index }));
	const slots: Slot[] = [];
	let no = 0;
	const data = groups.map((phase, g) => {
		const phaseKey = phase?.key ?? null;
		if (phase) slots.push({ drop: { phaseKey, place: "before" } });
		const members = lines.flatMap((l, index) =>
			phase && l.phase_key !== phase.key ? [] : [{ key: l.key, index }],
		);
		const previous = groups[g - 1];
		const next = groups[g + 1];
		const rows = members.map(({ key, index }, n): EditorLine => {
			const slot = slots.push({
				drop: { phaseKey, lineKey: key, place: "before" },
				index,
			});
			const above = members[n - 1];
			const below = members[n + 1];
			return {
				id: key,
				index,
				no: ++no,
				slot: slot - 1,
				up: above
					? { phaseKey, lineKey: above.key, place: "before" }
					: previous
						? { phaseKey: previous.key, place: "after" }
						: undefined,
				down: below
					? { phaseKey, lineKey: below.key, place: "after" }
					: next
						? { phaseKey: next.key, place: "before" }
						: undefined,
			};
		});
		slots.push({ drop: { phaseKey, place: "after" } });
		return phaseGroup(phaseKey ?? "all", phase, rows);
	});
	return { data, slots };
}

function LineActions({
	form,
	line,
	onMove,
	className,
}: {
	form: BomForm;
	line: EditorLine;
	onMove: (index: number, drop: LineDrop) => void;
	className?: string;
}) {
	const { index, no, up, down } = line;
	const upLabel =
		up && !up.lineKey
			? `Đưa dòng ${no} sang pha phía trên`
			: `Đưa dòng ${no} lên`;
	const downLabel =
		down && !down.lineKey
			? `Đưa dòng ${no} sang pha phía dưới`
			: `Đưa dòng ${no} xuống`;
	return (
		<div className={cn("flex items-center gap-0.5", className)}>
			<Button
				type="button"
				variant="ghost"
				size="icon-sm"
				className={MOUSE_HIDDEN}
				aria-label={upLabel}
				title={upLabel}
				disabled={!up}
				onClick={() => up && onMove(index, up)}
			>
				<ArrowUpIcon />
			</Button>
			<Button
				type="button"
				variant="ghost"
				size="icon-sm"
				className={MOUSE_HIDDEN}
				aria-label={downLabel}
				title={downLabel}
				disabled={!down}
				onClick={() => down && onMove(index, down)}
			>
				<ArrowDownIcon />
			</Button>
			<Button
				type="button"
				variant="ghost"
				size="icon-sm"
				aria-label={`Xoá dòng ${no}`}
				onClick={() => form.removeFieldValue("lines", index)}
			>
				<Trash2Icon />
			</Button>
		</div>
	);
}

function editorColumns({
	form,
	type,
	handleProps,
	onMove,
}: {
	form: BomForm;
	type: ProductionType;
	handleProps: HandleProps;
	onMove: (index: number, drop: LineDrop) => void;
}) {
	const column = (
		id: string,
		header: string,
		headerClassName: string,
		cell: (line: EditorLine) => React.ReactNode,
		className?: string,
	) =>
		col.display({
			id,
			header,
			meta: {
				headerClassName: cn("px-1", headerClassName),
				className: cn(CELL, className),
			},
			cell: ({ row }) => row.original.line && cell(row.original.line),
		});
	return [
		column(
			"no",
			"#",
			cn("w-14 pl-3 md:left-0", PINNED),
			(line) => (
				<div className="flex items-center justify-between md:h-9">
					<span className="flex items-center gap-1 text-sm text-muted-foreground tabular-nums">
						<DragHandle
							{...handleProps(line.slot)}
							label={`Kéo dòng ${line.no}`}
						/>
						<span className="md:hidden">Dòng </span>
						{line.no}
					</span>
					<LineActions
						form={form}
						line={line}
						onMove={onMove}
						className="md:hidden"
					/>
				</div>
			),
			cn("col-span-2 md:left-0 md:pl-2", PINNED),
		),
		column(
			"component",
			"Hàng thành phần",
			cn("md:left-14", PINNED, PINNED_EDGE),
			({ index }) => (
				<form.Field
					name={`lines[${index}].component`}
					listeners={{
						onChange: () => form.setFieldValue(`lines[${index}].uom_id`, ""),
					}}
				>
					{(field) => (
						<LineCell label="Hàng thành phần">
							<CellField field={field}>
								<form.Subscribe selector={(s) => s.values.item?.id}>
									{(outputId) => (
										<ItemCombobox
											id={field.name}
											value={field.state.value}
											onChange={field.handleChange}
											filter={{ is_stock_tracked: undefined }}
											allowedTypes={componentItemTypes[type]}
											isItemDisabled={(x) => x.id === outputId}
											oneLine
											placeholder="Chọn hàng thành phần..."
											invalid={field.state.meta.errors.length > 0}
										/>
									)}
								</form.Subscribe>
							</CellField>
						</LineCell>
					)}
				</form.Field>
			),
			cn("col-span-2 md:left-14 md:pr-2", PINNED, PINNED_EDGE),
		),
		column("qty", "Định mức", "w-28 pl-2", ({ index }) => (
			<form.Field name={`lines[${index}].qty`}>
				{(field) => (
					<LineCell label="Định mức">
						<CellInput
							field={field}
							placeholder="Định mức"
							inputMode="decimal"
						/>
					</LineCell>
				)}
			</form.Field>
		)),
		column("uom", "Đơn vị", "w-24", ({ index }) => (
			<form.Subscribe
				selector={(s) => s.values.lines[index]?.component?.id ?? ""}
			>
				{(componentId) => (
					<form.Field name={`lines[${index}].uom_id`}>
						{(field) => (
							<LineCell label="Đơn vị">
								<UnitSelect
									id={field.name}
									symbolOnly
									itemId={componentId || undefined}
									value={field.state.value}
									onChange={field.handleChange}
									current={form.state.values.lines[index]?.current_uom}
									invalid={field.state.meta.errors.length > 0}
								/>
							</LineCell>
						)}
					</form.Field>
				)}
			</form.Subscribe>
		)),
		column("scrap", "Hao hụt %", "w-22", ({ index }) => (
			<form.Field name={`lines[${index}].scrap_pct`}>
				{(field) => (
					<LineCell label="Hao hụt %">
						<CellInput field={field} placeholder="0" inputMode="decimal" />
					</LineCell>
				)}
			</form.Field>
		)),
		column("notes", "Ghi chú", "w-1/4", ({ index }) => (
			<form.Field name={`lines[${index}].notes`}>
				{(field) => (
					<LineCell label="Ghi chú">
						<CellInput field={field} placeholder="Ghi chú" />
					</LineCell>
				)}
			</form.Field>
		)),
		column(
			"actions",
			"",
			"w-27 md:pointer-fine:w-14",
			(line) => (
				<LineActions
					form={form}
					line={line}
					onMove={onMove}
					className="h-9 justify-end pr-1"
				/>
			),
			"hidden",
		),
	];
}

export function BomLinesTable({
	form,
	type,
	onRemovePhase,
}: {
	form: BomForm;
	type: ProductionType;
	onRemovePhase: (index: number) => void;
}) {
	const { phases, lines } = form.state.values;
	const moveLine = useCallback(
		(from: number, drop: LineDrop) => {
			const current = form.state.values.lines;
			const to = lineMoveIndex(current, from, drop);
			const changesPhase = current[from].phase_key !== drop.phaseKey;
			if (to !== from) form.moveFieldValues("lines", from, to);
			if (changesPhase)
				form.setFieldValue(`lines[${to}].phase_key`, drop.phaseKey);
		},
		[form],
	);
	// biome-ignore lint/correctness/useExhaustiveDependencies: dựng lại khi pha hoặc dòng đổi
	const { data, slots } = useMemo(
		() => buildGroups(form, type),
		[form, type, phases, lines],
	);
	const lineSort = useDragSort((from, to) => {
		const { index } = slots[from];
		const { drop } = slots[to];
		if (index === undefined) return;
		moveLine(
			index,
			drop.lineKey ? { ...drop, place: from > to ? "before" : "after" } : drop,
		);
	});
	const phaseSort = useDragSort((from, to) =>
		form.moveFieldValues("phases", from, to),
	);
	const { handleProps } = lineSort;
	const columns = useMemo(
		() => editorColumns({ form, type, handleProps, onMove: moveLine }),
		[form, type, handleProps, moveLine],
	);
	const table = useBomTable(columns, data);
	const groups = table.getCoreRowModel().rows;
	const count = groups.length;
	let slot = 0;

	return (
		<div className="@container overflow-hidden rounded-2xl border">
			<Table className="block md:table md:min-w-3xl md:table-fixed md:pointer-coarse:min-w-4xl @3xl:min-w-4xl">
				<BomTableHeader
					table={table}
					className="hidden md:table-header-group"
				/>
				{groups.map((group) => {
					const { phase } = group.original;
					const startSlot = phase ? slot++ : undefined;
					slot += group.subRows.length;
					const endSlot = slot++;
					const phaseState = phase && phaseSort.state(phase.index);
					return (
						<TableBody
							key={group.id}
							{...(phase && phaseSort.itemProps(phase.index))}
							className={cn(
								"block border-b last:border-b-0 md:table-row-group",
								phaseState?.dragging && "opacity-40",
								phaseState?.target &&
									(phaseState.above
										? "border-t-2 border-t-primary"
										: "border-b-2 border-b-primary last:border-b-2"),
							)}
						>
							{phase && startSlot !== undefined && (
								<PhaseRow
									form={form}
									phase={phase}
									count={count}
									columnCount={columns.length}
									handle={phaseSort.handleProps(phase.index)}
									onRemove={() => onRemovePhase(phase.index)}
									drag={lineSort.itemProps(startSlot)}
									target={lineSort.state(startSlot).target}
								/>
							)}
							{group.subRows.map((row) => {
								const line = row.original.line;
								if (!line) return null;
								const state = lineSort.state(line.slot);
								return (
									<TableRow
										key={row.id}
										{...lineSort.itemProps(line.slot)}
										className={cn(
											"grid grid-cols-2 gap-x-2 gap-y-3 p-3 hover:bg-transparent md:table-row md:[&>td]:align-top",
											state.dragging && "opacity-40",
											state.target &&
												(state.above
													? "border-t-2 border-t-primary"
													: "border-b-2 border-b-primary"),
										)}
									>
										<BomTableCells table={table} row={row} />
									</TableRow>
								);
							})}
							<TableRow
								{...lineSort.itemProps(endSlot)}
								className={cn(
									"block hover:bg-transparent md:table-row",
									lineSort.state(endSlot).target &&
										"border-t-2 border-t-primary",
								)}
							>
								<TableCell
									colSpan={columns.length}
									className="block md:table-cell"
								>
									<div className="w-fit md:sticky md:left-2">
										<Button
											type="button"
											variant="ghost"
											size="sm"
											onClick={() =>
												form.pushFieldValue(
													"lines",
													emptyLine(phase?.key ?? null),
												)
											}
										>
											<PlusIcon />
											{phase ? (
												<form.Subscribe
													selector={(s) => s.values.phases[phase.index]?.code}
												>
													{(code) => `Thêm dòng vào pha ${code ?? ""}`}
												</form.Subscribe>
											) : (
												"Thêm dòng"
											)}
										</Button>
									</div>
								</TableCell>
							</TableRow>
						</TableBody>
					);
				})}
			</Table>
		</div>
	);
}

function PhaseRow({
	form,
	phase,
	count,
	columnCount,
	handle,
	onRemove,
	drag,
	target,
}: {
	form: BomForm;
	phase: EditorPhase;
	count: number;
	columnCount: number;
	handle: ReturnType<HandleProps>;
	onRemove: () => void;
	drag: ReturnType<ReturnType<typeof useDragSort>["itemProps"]>;
	target: boolean;
}) {
	const { index } = phase;
	return (
		<TableRow
			{...drag}
			className={cn(
				"block bg-muted/50 md:table-row",
				target && "border-b-2 border-b-primary",
			)}
		>
			<TableCell
				colSpan={columnCount}
				className="block p-3 whitespace-normal md:table-cell md:px-0 md:py-2"
			>
				<div className="flex items-start gap-1 md:sticky md:left-0 md:w-[100cqw] md:pr-1 md:pl-2">
					<div className="pt-1.5">
						<DragHandle {...handle} label={`Kéo pha ${phase.code}`} />
					</div>
					<div className="flex min-w-0 flex-1 items-start gap-2">
						<span className="pt-2 text-sm font-medium">Pha</span>
						<form.Field name={`phases[${index}].code`}>
							{(field) => (
								<CellInput
									field={field}
									aria-label="Ký hiệu pha"
									placeholder="Ký hiệu"
									className="w-24 space-y-1 font-mono [&_[role=alert]]:w-max [&_[role=alert]]:max-w-56 [&_[role=alert]]:font-sans"
									normalize={(v) => v.toUpperCase()}
								/>
							)}
						</form.Field>
					</div>
					<div className="flex gap-0.5 pt-0.5 md:pr-1">
						<Button
							type="button"
							variant="ghost"
							size="icon-sm"
							className={MOUSE_HIDDEN}
							aria-label="Đưa pha lên"
							title="Đưa pha lên"
							disabled={index === 0}
							onClick={() => form.moveFieldValues("phases", index, index - 1)}
						>
							<ArrowUpIcon />
						</Button>
						<Button
							type="button"
							variant="ghost"
							size="icon-sm"
							className={MOUSE_HIDDEN}
							aria-label="Đưa pha xuống"
							title="Đưa pha xuống"
							disabled={index === count - 1}
							onClick={() => form.moveFieldValues("phases", index, index + 1)}
						>
							<ArrowDownIcon />
						</Button>
						<Button
							type="button"
							variant="ghost"
							size="icon-sm"
							aria-label="Xoá pha"
							disabled={count === 1}
							title="Xoá pha cùng các dòng của pha"
							onClick={onRemove}
						>
							<Trash2Icon />
						</Button>
					</div>
				</div>
			</TableCell>
		</TableRow>
	);
}
