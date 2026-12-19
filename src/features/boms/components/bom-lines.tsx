import {
	ArrowDownIcon,
	ArrowUpIcon,
	GripVerticalIcon,
	PlusIcon,
	Trash2Icon,
} from "lucide-react";
import type React from "react";
import type { ProductionType } from "#/api/production-order-api";
import { useDragSort } from "#/components/common/drag-sort";
import { CellField, CellInput } from "#/components/common/form-fields";
import { Button } from "#/components/ui/button";
import { ItemCombobox } from "#/features/items/components/item-combobox";
import { UnitSelect } from "#/features/items/components/unit-select";
import { cn } from "#/lib/utils";
import { emptyLine, type PhaseValue } from "../bom-form";
import { componentItemTypes } from "../constants";
import type { BomForm } from "./bom-editor";

const LINE_GRID =
	"@2xl:grid-cols-[2.75rem_minmax(10rem,2fr)_6rem_8rem_5rem_minmax(4rem,1fr)_5.5rem]";

type DragProps = ReturnType<ReturnType<typeof useDragSort>["itemProps"]>;
type HandleProps = ReturnType<ReturnType<typeof useDragSort>["handleProps"]>;

function DragHandle({ label, ...props }: HandleProps & { label: string }) {
	return (
		<span
			{...props}
			role="img"
			aria-label={label}
			title="Giữ để kéo lên / xuống"
			className="flex size-6 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground active:cursor-grabbing [&_svg]:size-4"
		>
			<GripVerticalIcon />
		</span>
	);
}

export function LinesHeader() {
	return (
		<div
			className={`hidden ${LINE_GRID} gap-2 border-b pb-2 text-xs font-medium text-muted-foreground @2xl:grid`}
		>
			<span>#</span>
			<span>Hàng thành phần</span>
			<span>Định mức</span>
			<span>Đơn vị</span>
			<span>Hao hụt %</span>
			<span>Ghi chú</span>
			<span />
		</div>
	);
}

function LineCell({
	label,
	className,
	children,
}: {
	label: string;
	className?: string;
	children: React.ReactNode;
}) {
	return (
		<div className={cn("min-w-0 space-y-1", className)}>
			<div className="text-xs text-muted-foreground @2xl:hidden">{label}</div>
			{children}
		</div>
	);
}

export function LineRow({
	form,
	index,
	no,
	type,
	onUp,
	onDown,
	drag,
	handle,
	dragging,
	target,
	above,
}: {
	form: BomForm;
	index: number;
	no: number;
	type: ProductionType;
	onUp?: () => void;
	onDown?: () => void;
	drag: DragProps;
	handle: HandleProps;
	dragging: boolean;
	target: boolean;
	above: boolean;
}) {
	const actions = (className: string) => (
		<div className={cn("flex items-center gap-0.5", className)}>
			<Button
				type="button"
				variant="ghost"
				size="icon-sm"
				aria-label={`Đưa dòng ${no} lên`}
				disabled={!onUp}
				onClick={onUp}
			>
				<ArrowUpIcon />
			</Button>
			<Button
				type="button"
				variant="ghost"
				size="icon-sm"
				aria-label={`Đưa dòng ${no} xuống`}
				disabled={!onDown}
				onClick={onDown}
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
	return (
		<div
			{...drag}
			className={cn(
				`grid grid-cols-2 gap-x-2 gap-y-3 border-b py-3 last:border-0 @2xl:gap-y-2 ${LINE_GRID} @2xl:items-start`,
				dragging && "opacity-40",
				target &&
					(above
						? "border-t-2 border-t-primary"
						: "border-b-2 border-b-primary"),
			)}
		>
			<div className="col-span-2 flex items-center justify-between @2xl:col-span-1 @2xl:pt-1">
				<span className="flex items-center gap-1 text-sm text-muted-foreground tabular-nums">
					<DragHandle {...handle} label={`Kéo dòng ${no}`} />
					<span className="@2xl:hidden">Dòng </span>
					{no}
				</span>
				{actions("@2xl:hidden")}
			</div>
			<form.Field
				name={`lines[${index}].component`}
				listeners={{
					onChange: () => form.setFieldValue(`lines[${index}].uom_id`, ""),
				}}
			>
				{(field) => (
					<LineCell
						label="Hàng thành phần"
						className="col-span-2 @2xl:col-span-1"
					>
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
										placeholder="Chọn hàng thành phần..."
										invalid={field.state.meta.errors.length > 0}
									/>
								)}
							</form.Subscribe>
						</CellField>
					</LineCell>
				)}
			</form.Field>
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
			<form.Subscribe
				selector={(s) => s.values.lines[index]?.component?.id ?? ""}
			>
				{(componentId) => (
					<form.Field name={`lines[${index}].uom_id`}>
						{(field) => (
							<LineCell label="Đơn vị">
								<UnitSelect
									id={field.name}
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
			<form.Field name={`lines[${index}].scrap_pct`}>
				{(field) => (
					<LineCell label="Hao hụt %">
						<CellInput
							field={field}
							placeholder="Hao hụt %"
							inputMode="decimal"
						/>
					</LineCell>
				)}
			</form.Field>
			<form.Field name={`lines[${index}].notes`}>
				{(field) => (
					<LineCell label="Ghi chú">
						<CellInput field={field} placeholder="Ghi chú" />
					</LineCell>
				)}
			</form.Field>
			{actions("mt-0.5 hidden @2xl:flex")}
		</div>
	);
}

function LinesTable({
	form,
	indexes,
	type,
	phaseKey,
	addLabel,
}: {
	form: BomForm;
	indexes: number[];
	type: ProductionType;
	phaseKey: string | null;
	addLabel: string;
}) {
	const { lines } = form.state.values;
	const move = (from: number, to: number) =>
		form.moveFieldValues("lines", indexes[from], indexes[to]);
	const sort = useDragSort(move);
	return (
		<div className="@container">
			<LinesHeader />
			{indexes.map((i, n) => (
				<LineRow
					key={lines[i].key}
					form={form}
					index={i}
					no={n + 1}
					type={type}
					onUp={n > 0 ? () => move(n, n - 1) : undefined}
					onDown={n < indexes.length - 1 ? () => move(n, n + 1) : undefined}
					drag={sort.itemProps(n)}
					handle={sort.handleProps(n)}
					{...sort.state(n)}
				/>
			))}
			<Button
				type="button"
				variant="outline"
				size="sm"
				className="mt-3"
				onClick={() => form.pushFieldValue("lines", emptyLine(phaseKey))}
			>
				<PlusIcon />
				{addLabel}
			</Button>
		</div>
	);
}

export function PackagingLines({ form }: { form: BomForm }) {
	const { lines } = form.state.values;
	return (
		<LinesTable
			form={form}
			indexes={lines.map((_, i) => i)}
			type="PACKAGING"
			phaseKey={null}
			addLabel="Thêm dòng"
		/>
	);
}

export function PhaseSection({
	form,
	phase,
	index,
	count,
	onRemove,
	drag,
	handle,
	dragging,
	target,
	above,
}: {
	form: BomForm;
	phase: PhaseValue;
	index: number;
	count: number;
	onRemove: () => void;
	drag: DragProps;
	handle: HandleProps;
	dragging: boolean;
	target: boolean;
	above: boolean;
}) {
	const indexes = form.state.values.lines.flatMap((l, i) =>
		l.phase_key === phase.key ? [i] : [],
	);
	return (
		<section
			{...drag}
			className={cn(
				"rounded-2xl border p-4 transition-shadow",
				dragging && "opacity-40",
				target &&
					(above
						? "shadow-[0_-3px_0_0_var(--color-primary)]"
						: "shadow-[0_3px_0_0_var(--color-primary)]"),
			)}
		>
			<div className="flex items-start gap-2">
				<div className="pt-1">
					<DragHandle {...handle} label={`Kéo pha ${phase.code}`} />
				</div>
				<div className="flex min-w-0 flex-1 items-center gap-2">
					<span className="text-sm text-muted-foreground">Pha</span>
					<form.Field name={`phases[${index}].code`}>
						{(field) => (
							<CellInput
								field={field}
								aria-label="Ký hiệu pha"
								placeholder="Ký hiệu"
								className="w-24 font-mono"
								normalize={(v) => v.toUpperCase()}
							/>
						)}
					</form.Field>
				</div>
				<div className="flex gap-1">
					<Button
						type="button"
						variant="ghost"
						size="icon-sm"
						aria-label="Đưa pha lên"
						disabled={index === 0}
						onClick={() => form.moveFieldValues("phases", index, index - 1)}
					>
						<ArrowUpIcon />
					</Button>
					<Button
						type="button"
						variant="ghost"
						size="icon-sm"
						aria-label="Đưa pha xuống"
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
			<div className="mt-3">
				<LinesTable
					form={form}
					indexes={indexes}
					type="COMPOUNDING"
					phaseKey={phase.key}
					addLabel={`Thêm dòng vào pha ${phase.code}`}
				/>
			</div>
		</section>
	);
}
