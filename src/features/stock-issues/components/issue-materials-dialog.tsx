import { useForm } from "@tanstack/react-form";
import * as z from "zod";
import type {
	OrderMaterial,
	ProductionOrderDetail,
} from "#/api/production-order-api";
import type { StockIssueDetail } from "#/api/stock-issue-api";
import { FormDialog } from "#/components/common/form-dialog";
import { CellInput } from "#/components/common/form-fields";
import { Checkbox } from "#/components/ui/checkbox";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "#/components/ui/table";
import { toast } from "#/components/ui/toast";
import {
	issueQtyOf,
	lineIdsByMaterial,
	pickMaterialLines,
} from "#/features/production-orders/material-picks";
import { ItemCell } from "#/features/stock-docs/components/line-cells";
import { QTY_LIMIT } from "#/features/stock-docs/constants";
import { dec } from "#/lib/decimal";
import { getErrorMessage } from "#/lib/form-errors";
import { formatNumber } from "#/lib/format";
import { isValidDecimal, normalizeDecimal } from "#/lib/master-data";
import { useIssueMutations } from "../hooks";
import { filledQty } from "../substitute";

type Row = { material_id: string; checked: boolean; qty: string };

function stillNeeded(m: OrderMaterial, issue: StockIssueDetail) {
	const drafted = issue.lines
		.filter((l) => l.material_id === m.id)
		.reduce((sum, l) => dec.add(sum, filledQty(l)), "0");
	return dec.positive(dec.sub(m.remaining_qty_base, drafted));
}

export function IssueMaterialsDialog({
	open,
	onOpenChange,
	issue,
	order,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	issue: StockIssueDetail;
	order: ProductionOrderDetail;
}) {
	const { addLines, sortLines } = useIssueMutations(issue.id);
	const materials = order.materials.filter((m) => m.is_stock_tracked);
	const needs = new Map(materials.map((m) => [m.id, stillNeeded(m, issue)]));

	const form = useForm({
		defaultValues: {
			rows: materials.map<Row>((m) => {
				const need = needs.get(m.id) ?? "0";
				return {
					material_id: m.id,
					checked: dec.sign(need) > 0,
					qty: dec.sign(need) > 0 ? issueQtyOf(need) : "",
				};
			}),
		},
		validators: {
			onSubmit: z.object({
				rows: z.array(z.custom<Row>()).superRefine((rows, ctx) => {
					rows.forEach((r, i) => {
						if (r.checked && !isValidDecimal(r.qty, QTY_LIMIT))
							ctx.addIssue({
								code: "custom",
								path: [i, "qty"],
								message: "> 0, tối đa 3 chữ số thập phân",
							});
					});
				}),
			}),
		},
		onSubmit: async ({ value }) => {
			const requests = value.rows
				.map((r, i) => ({ row: r, material: materials[i] }))
				.filter(({ row }) => row.checked)
				.map(({ row, material }) => ({
					material,
					qty: normalizeDecimal(row.qty),
				}));
			if (requests.length === 0) {
				toast.add({ type: "error", title: "Chọn ít nhất một dòng định mức" });
				return;
			}
			try {
				const { lines, problems } = await pickMaterialLines(order.id, requests);
				if (lines.length === 0) {
					toast.add({
						type: "error",
						title: "Không có tồn để xuất",
						description: problems.join("; ") || undefined,
					});
					return;
				}
				const { data } = await addLines.mutateAsync(lines);
				toast.add({
					type: problems.length > 0 ? "warning" : "success",
					title: `Đã thêm ${data.lines.length - issue.lines.length} dòng`,
					description:
						problems.length > 0 ? `Chưa đủ: ${problems.join("; ")}` : undefined,
				});
				onOpenChange(false);
				const sorted = lineIdsByMaterial(data.lines, order.materials);
				if (sorted.some((id, i) => id !== data.lines[i].id))
					await sortLines.mutateAsync(sorted).catch((error) =>
						toast.add({
							type: "warning",
							title: "Đã thêm hàng nhưng chưa xếp lại được theo công thức",
							description: getErrorMessage(error),
						}),
					);
			} catch (error) {
				toast.add({ type: "error", title: getErrorMessage(error) });
			}
		},
	});

	return (
		<FormDialog
			open={open}
			onOpenChange={onOpenChange}
			form={form}
			title="Thêm từ định mức"
			description={`Lệnh ${order.order_number}. Lượng theo đơn vị chính; lô / vị trí chọn theo FEFO, ưu tiên lô lệnh đang giữ. Thêm xong, cả phiếu được xếp theo thứ tự công thức. Sửa / xoá từng dòng sau khi thêm nếu cần.`}
			submitLabel="Thêm dòng"
			className="sm:max-w-3xl"
		>
			<div className="overflow-x-auto rounded-2xl border">
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead className="w-10" />
							<TableHead>Dòng định mức</TableHead>
							<TableHead className="text-right">Còn phải xuất</TableHead>
							<TableHead className="w-40">Lượng xuất</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{materials.map((m, i) => {
							const need = needs.get(m.id) ?? "0";
							return (
								<TableRow key={m.id}>
									<TableCell>
										<form.Field name={`rows[${i}].checked`}>
											{(field) => (
												<Checkbox
													aria-label={`Chọn ${m.item.code}`}
													checked={field.state.value}
													onCheckedChange={(v) => field.handleChange(!!v)}
												/>
											)}
										</form.Field>
									</TableCell>
									<TableCell>
										<ItemCell item={m.item} />
										<div className="text-xs text-muted-foreground">
											{m.phase_code && `Pha ${m.phase_code} · `}#{m.line_no}
											{m.is_lot_managed && " · theo lô"}
										</div>
									</TableCell>
									<TableCell className="text-right whitespace-nowrap tabular-nums">
										{dec.sign(need) > 0 ? (
											`${formatNumber(need)} ${m.item.base_uom_code}`
										) : (
											<span className="text-emerald-700 dark:text-emerald-400">
												Đủ
											</span>
										)}
									</TableCell>
									<TableCell className="align-top">
										<form.Subscribe selector={(s) => s.values.rows[i]?.checked}>
											{(checked) => (
												<form.Field name={`rows[${i}].qty`}>
													{(field) => (
														<CellInput
															field={field}
															inputMode="decimal"
															disabled={!checked}
															placeholder={m.item.base_uom_code}
														/>
													)}
												</form.Field>
											)}
										</form.Subscribe>
									</TableCell>
								</TableRow>
							);
						})}
					</TableBody>
				</Table>
			</div>
		</FormDialog>
	);
}
