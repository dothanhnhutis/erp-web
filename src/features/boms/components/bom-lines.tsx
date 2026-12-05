import { ArrowDownIcon, ArrowUpIcon, PlusIcon, Trash2Icon } from "lucide-react";
import type React from "react";
import type { ProductionType } from "#/api/production-order-api";
import { CellField, CellInput } from "#/components/common/form-fields";
import { Button } from "#/components/ui/button";
import { Textarea } from "#/components/ui/textarea";
import { ItemCombobox } from "#/features/items/components/item-combobox";
import { UnitSelect } from "#/features/items/components/unit-select";
import { cn } from "#/lib/utils";
import { emptyLine, type PhaseValue } from "../bom-form";
import { componentItemTypes } from "../constants";
import type { BomForm } from "./bom-editor";

// Phần "Thành phần" của trình soạn công thức: pha (pha chế) và các dòng thành phần.

const LINE_GRID =
	"md:grid-cols-[2rem_minmax(0,1fr)_7rem_9rem_6rem_minmax(0,12rem)_2.25rem]";

export function LinesHeader() {
	return (
		<div
			className={`hidden ${LINE_GRID} gap-2 border-b pb-2 text-xs font-medium text-muted-foreground md:grid`}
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

/** Một ô của dòng: trên điện thoại có nhãn phía trên (máy tính dùng tiêu đề bảng) */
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
			<div className="text-xs text-muted-foreground md:hidden">{label}</div>
			{children}
		</div>
	);
}

/** Một dòng thành phần (`index` trong `lines`, `no` = số thứ tự hiển thị trong pha) */
export function LineRow({
	form,
	index,
	no,
	type,
}: {
	form: BomForm;
	index: number;
	no: number;
	type: ProductionType;
}) {
	const remove = (className: string) => (
		<Button
			type="button"
			variant="ghost"
			size="icon-sm"
			className={className}
			aria-label={`Xoá dòng ${no}`}
			onClick={() => form.removeFieldValue("lines", index)}
		>
			<Trash2Icon />
		</Button>
	);
	return (
		<div
			className={`grid grid-cols-2 gap-x-2 gap-y-3 border-b py-3 last:border-0 md:gap-y-2 ${LINE_GRID} md:items-start`}
		>
			<div className="col-span-2 flex items-center justify-between md:col-span-1 md:block md:pt-2">
				<span className="text-sm text-muted-foreground tabular-nums">
					<span className="md:hidden">Dòng </span>
					{no}
				</span>
				{remove("md:hidden")}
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
						className="col-span-2 md:col-span-1"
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
			{remove("mt-1 hidden md:inline-flex")}
		</div>
	);
}

/** Bảng dòng + nút thêm dòng (`phaseKey` null = công thức chiết rót, không pha) */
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
	return (
		<div>
			<LinesHeader />
			{indexes.map((i, n) => (
				<LineRow
					key={lines[i].key}
					form={form}
					index={i}
					no={n + 1}
					type={type}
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

/** Công thức chiết rót: một bảng, không pha */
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

/** Một pha của công thức pha chế: mã, tên, hướng dẫn, đổi thứ tự / xoá, và các dòng của pha */
export function PhaseSection({
	form,
	phase,
	index,
	count,
	onRemove,
}: {
	form: BomForm;
	phase: PhaseValue;
	index: number;
	/** Tổng số pha (khoá nút xuống / xoá) */
	count: number;
	onRemove: () => void;
}) {
	const indexes = form.state.values.lines.flatMap((l, i) =>
		l.phase_key === phase.key ? [i] : [],
	);
	return (
		<section className="rounded-2xl border p-4">
			<div className="grid gap-3 sm:grid-cols-[7rem_minmax(0,1fr)_auto] sm:items-start">
				<form.Field name={`phases[${index}].code`}>
					{(field) => (
						<CellInput
							field={field}
							aria-label="Mã pha"
							placeholder="Mã pha"
							className="font-mono"
							normalize={(v) => v.toUpperCase()}
						/>
					)}
				</form.Field>
				<form.Field name={`phases[${index}].name`}>
					{(field) => (
						<CellInput
							field={field}
							aria-label="Tên pha"
							placeholder="Tên pha (vd Pha dầu)"
						/>
					)}
				</form.Field>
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
			<form.Field name={`phases[${index}].instructions`}>
				{(field) => (
					<CellField field={field} className="mt-3 space-y-1">
						<Textarea
							aria-label="Hướng dẫn của pha"
							rows={2}
							maxLength={5000}
							value={field.state.value}
							placeholder="Hướng dẫn: nhiệt độ, tốc độ khuấy, thời gian..."
							onBlur={field.handleBlur}
							onChange={(e) => field.handleChange(e.target.value)}
						/>
					</CellField>
				)}
			</form.Field>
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
