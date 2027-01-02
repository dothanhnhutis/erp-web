import { useForm } from "@tanstack/react-form";
import { useQuery } from "@tanstack/react-query";
import * as z from "zod";
import type { ItemUnit } from "#/api/item-api";
import type { StockIssueLine } from "#/api/stock-issue-api";
import { CodeName } from "#/components/common/code-name";
import { FormDialog } from "#/components/common/form-dialog";
import { TextFormField } from "#/components/common/form-fields";
import { Field, FieldLabel } from "#/components/ui/field";
import { toast } from "#/components/ui/toast";
import { UnitSelect } from "#/features/items/components/unit-select";
import { itemDetailQueryOptions } from "#/features/items/queries";
import { binPath } from "#/features/stock-docs/components/line-cells";
import { QTY_LIMIT, QTY_MESSAGE } from "#/features/stock-docs/constants";
import { defaultUnit, fromBase, toBase } from "#/features/weighing/progress";
import { dec } from "#/lib/decimal";
import { applyServerErrors } from "#/lib/form-errors";
import { formatNumber } from "#/lib/format";
import { decimalSchema, normalizeDecimal } from "#/lib/master-data";
import { useIssueMutations } from "../hooks";

const schema = z.object({
	qty: decimalSchema(QTY_LIMIT, QTY_MESSAGE),
	uom_id: z.string(),
});

export function weighDiff(
	line: Pick<StockIssueLine, "qty" | "planned_qty" | "uom_code">,
): {
	text: string;
	tone: "none" | "over" | "under";
} {
	const diff = dec.sub(line.qty, line.planned_qty);
	if (dec.isZero(diff)) return { text: "Đúng công thức", tone: "none" };
	const planned = Number(line.planned_qty);
	const pct = planned ? (Number(diff) / planned) * 100 : 0;
	const sign = Number(diff) > 0 ? "+" : "";
	return {
		text: `${sign}${formatNumber(diff)} ${line.uom_code}${planned ? ` (${sign}${pct.toLocaleString("vi-VN", { maximumFractionDigits: 2 })} %)` : ""}`,
		tone: Number(diff) > 0 ? "over" : "under",
	};
}

type Props = {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	issueId: string;
	line: StockIssueLine;
};

export function WeighDialog(props: Props) {
	const detail = useQuery(itemDetailQueryOptions(props.line.item.id));
	if (detail.isPending) return null;
	return <WeighForm {...props} units={detail.data?.units ?? []} />;
}

function WeighForm({
	open,
	onOpenChange,
	issueId,
	line,
	units,
}: Props & { units: ItemUnit[] }) {
	const { weighLine } = useIssueMutations(issueId);
	const plannedBase = toBase(line.planned_qty, line.conversion_factor);
	const start = line.weighed_by ? undefined : defaultUnit(plannedBase, units);
	const inUnit = (uomId: string) => {
		const unit = units.find((u) => u.uom.id === uomId);
		if (!unit || uomId === line.uom_id)
			return { uom_code: line.uom_code, planned_qty: line.planned_qty };
		return {
			uom_code: unit.uom.code,
			planned_qty: fromBase(plannedBase, unit.factor_to_base),
		};
	};
	const form = useForm({
		defaultValues: {
			qty: line.weighed_by ? line.qty : "",
			uom_id: start && start.source !== "BASE" ? start.uom.id : line.uom_id,
		},
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			try {
				await weighLine.mutateAsync({
					lineId: line.id,
					qty: normalizeDecimal(value.qty),
					uom_id: value.uom_id || undefined,
				});
				toast.add({
					type: "success",
					title: `Đã ghi số cân dòng ${line.line_no}`,
					description: "Cần người khác xác nhận cân.",
				});
				onOpenChange(false);
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	return (
		<FormDialog
			open={open}
			onOpenChange={onOpenChange}
			form={form}
			title={`Nhập số cân — dòng ${line.line_no}`}
			description={
				<CodeName
					name={line.item.name}
					code={line.item.code}
					note={`Lô ${line.lot.lot_code} · ${binPath(line.bin)}`}
				/>
			}
			submitLabel="Ghi số cân"
		>
			<div className="rounded-2xl border bg-muted/40 px-3 py-2 text-sm">
				Theo công thức:{" "}
				<form.Subscribe selector={(s) => s.values.uom_id}>
					{(uomId) => {
						const { planned_qty, uom_code } = inUnit(uomId);
						return (
							<span className="font-medium tabular-nums">
								{formatNumber(planned_qty)} {uom_code}
							</span>
						);
					}}
				</form.Subscribe>
				{line.weighed_by && (
					<span className="text-muted-foreground">
						{" "}
						· đã cân {formatNumber(line.qty)} {line.uom_code} (cân lại sẽ xoá
						xác nhận)
					</span>
				)}
			</div>
			<div className="grid grid-cols-[minmax(0,1fr)_7rem] items-start gap-3">
				<form.Field name="qty">
					{(field) => (
						<TextFormField
							field={field}
							label="Số cân thực tế"
							required
							inputMode="decimal"
						/>
					)}
				</form.Field>
				<form.Field name="uom_id">
					{(field) => (
						<Field>
							<FieldLabel htmlFor={field.name}>Đơn vị</FieldLabel>
							<UnitSelect
								id={field.name}
								itemId={line.item.id}
								value={field.state.value}
								onChange={field.handleChange}
								current={{ id: line.uom_id, code: line.uom_code }}
								symbolOnly
							/>
						</Field>
					)}
				</form.Field>
			</div>
			<form.Subscribe selector={(s) => s.values}>
				{({ qty, uom_id }) =>
					qty && Number(qty) > 0 ? (
						<p className="text-sm text-muted-foreground">
							{weighDiff({ ...inUnit(uom_id), qty }).text}
						</p>
					) : null
				}
			</form.Subscribe>
		</FormDialog>
	);
}
