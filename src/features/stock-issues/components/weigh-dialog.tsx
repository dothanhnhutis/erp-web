import { useForm } from "@tanstack/react-form";
import * as z from "zod";
import type { StockIssueLine } from "#/api/stock-issue-api";
import { FormDialog } from "#/components/common/form-dialog";
import { TextFormField } from "#/components/common/form-fields";
import { toast } from "#/components/ui/toast";
import { binPath } from "#/features/stock-docs/components/line-cells";
import { QTY_LIMIT, QTY_MESSAGE } from "#/features/stock-docs/constants";
import { dec } from "#/lib/decimal";
import { applyServerErrors } from "#/lib/form-errors";
import { formatNumber } from "#/lib/format";
import { decimalSchema, normalizeDecimal } from "#/lib/master-data";
import { useIssueMutations } from "../hooks";

const schema = z.object({ qty: decimalSchema(QTY_LIMIT, QTY_MESSAGE) });

/** Lệch so với công thức: `+0,5 (+1,2 %)` */
export function weighDiff(line: StockIssueLine): {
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

/**
 * Sản xuất nhập số cân thực tế cho một dòng xuất (đơn vị của dòng). Cân lại → xoá xác nhận cũ.
 * Cân dư phải còn đủ tồn ở đúng lô / vị trí (BE kiểm).
 */
export function WeighDialog({
	open,
	onOpenChange,
	issueId,
	line,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	issueId: string;
	line: StockIssueLine;
}) {
	const { weighLine } = useIssueMutations(issueId);
	const form = useForm({
		defaultValues: {
			qty: line.weighed_by ? line.qty : "",
		},
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			try {
				await weighLine.mutateAsync({
					lineId: line.id,
					qty: normalizeDecimal(value.qty),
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
			description={`${line.item.code} — ${line.item.name} · Lô ${line.lot.lot_code} · ${binPath(line.bin)}`}
			submitLabel="Ghi số cân"
		>
			<div className="rounded-2xl border bg-muted/40 px-3 py-2 text-sm">
				Theo công thức:{" "}
				<span className="font-medium tabular-nums">
					{formatNumber(line.planned_qty)} {line.uom_code}
				</span>
				{line.weighed_by && (
					<span className="text-muted-foreground">
						{" "}
						· đã cân {formatNumber(line.qty)} {line.uom_code} (cân lại sẽ xoá
						xác nhận)
					</span>
				)}
			</div>
			<form.Field name="qty">
				{(field) => (
					<TextFormField
						field={field}
						label="Số cân thực tế"
						required
						inputMode="decimal"
						suffix={line.uom_code}
					/>
				)}
			</form.Field>
			<form.Subscribe selector={(s) => s.values.qty}>
				{(qty) =>
					qty && Number(qty) > 0 ? (
						<p className="text-sm text-muted-foreground">
							{weighDiff({ ...line, qty }).text}
						</p>
					) : null
				}
			</form.Subscribe>
		</FormDialog>
	);
}
