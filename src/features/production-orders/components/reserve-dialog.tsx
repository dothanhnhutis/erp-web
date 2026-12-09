import { useForm } from "@tanstack/react-form";
import { useQuery } from "@tanstack/react-query";
import { PlusIcon, Trash2Icon, WandSparklesIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import * as z from "zod";
import globalServices from "#/api/global";
import type {
	MaterialShortage,
	ProductionOrderDetail,
} from "#/api/production-order-api";
import { FormDialog } from "#/components/common/form-dialog";
import { CellField, CellInput } from "#/components/common/form-fields";
import { Button } from "#/components/ui/button";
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
	type LotBinOption,
	LotBinSelect,
	LotCombobox,
	type LotOption,
} from "#/features/lots/components/lot-combobox";
import { ItemCell } from "#/features/stock-docs/components/line-cells";
import { dec } from "#/lib/decimal";
import { applyServerErrors, getErrorMessage } from "#/lib/form-errors";
import { formatNumber } from "#/lib/format";
import { isValidDecimal, normalizeDecimal } from "#/lib/master-data";
import { RESERVE_QTY_LIMIT } from "../constants";
import { useOrderMutations } from "../hooks";
import { orderMaterialsQueryOptions } from "../queries";

type Row = {
	key: string;
	lot: LotOption | null;
	bin: LotBinOption | null;
	qty: string;
};

/** Lượng còn cần giữ của một hàng = cần − đã xuất − đang giữ (≥ 0) */
export function needToReserve(s: MaterialShortage) {
	return dec.positive(
		dec.sub(
			dec.sub(s.required_qty_base, s.issued_qty_base),
			s.reserved_qty_base,
		),
	);
}

const schema = z.object({
	rows: z.array(z.custom<Row>()).superRefine((rows, ctx) => {
		rows.forEach((r, i) => {
			if (!r.lot)
				ctx.addIssue({ code: "custom", path: [i, "lot"], message: "Chọn lô" });
			if (!r.bin)
				ctx.addIssue({
					code: "custom",
					path: [i, "bin"],
					message: "Chọn vị trí",
				});
			if (!isValidDecimal(r.qty, RESERVE_QTY_LIMIT))
				ctx.addIssue({
					code: "custom",
					path: [i, "qty"],
					message: "Lượng > 0, tối đa 6 chữ số thập phân",
				});
			else if (r.bin?.qty_base !== undefined && dec.gt(r.qty, r.bin.qty_base))
				ctx.addIssue({
					code: "custom",
					path: [i, "qty"],
					message: `Vượt tồn (${formatNumber(r.bin.qty_base)})`,
				});
		});
	}),
});

/**
 * Giữ hàng cho lệnh đã phát / đang SX. Hàng theo lô: chọn lô × vị trí (lô đã duyệt, vị trí bảo
 * quản, còn hạn) — "Gợi ý FEFO" điền sẵn theo tồn chưa ai giữ. Hàng không theo lô: BE tự giữ
 * theo FEFO mỗi lần gửi.
 */
export function ReserveDialog({
	open,
	onOpenChange,
	order,
	itemIds,
	autoSuggest,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	order: ProductionOrderDetail;
	/** Chỉ các hàng này (chọn từ tab Vật tư) */
	itemIds?: string[];
	/** Mở ra là gợi ý FEFO ngay */
	autoSuggest?: boolean;
}) {
	const { reserve } = useOrderMutations(order.id);
	const shortages = useQuery({
		...orderMaterialsQueryOptions(order.id),
		enabled: open,
	});
	const needs = (shortages.data ?? [])
		.filter((s) => s.is_lot_managed)
		.filter((s) => !itemIds || itemIds.includes(s.item.id))
		.map((s) => ({ shortage: s, need: needToReserve(s) }));
	const [suggesting, setSuggesting] = useState(false);

	const form = useForm({
		defaultValues: { rows: [] as Row[] },
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			try {
				const { data } = await reserve.mutateAsync(
					value.rows.map((r) => ({
						lot_id: (r.lot as LotOption).id,
						storage_bin_id: (r.bin as LotBinOption).bin.id,
						qty_base: normalizeDecimal(r.qty),
					})),
				);
				const short = data.shortages.filter(
					(s) => Number(s.short_qty_base) > 0,
				);
				toast.add({
					type: short.length > 0 ? "warning" : "success",
					title: "Đã giữ hàng cho lệnh",
					description:
						short.length > 0
							? `Còn thiếu: ${short.map((s) => `${s.item.code} ${formatNumber(s.short_qty_base)} ${s.item.base_uom_code}`).join(", ")}`
							: undefined,
				});
				onOpenChange(false);
				form.reset();
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	/** Điền các dòng theo gợi ý FEFO (tồn chưa ai giữ) cho mọi hàng theo lô còn cần giữ */
	const suggest = async () => {
		const lines = needs.filter((n) => dec.sign(n.need) > 0);
		if (lines.length === 0) return;
		setSuggesting(true);
		try {
			const { data } = await globalServices.stock.pickSuggestions({
				issue_type: "PRODUCTION",
				lines: lines.map((n) => ({
					item_id: n.shortage.item.id,
					qty: n.need,
				})),
			});
			const rows: Row[] = data.flatMap((s) =>
				s.picks.map((p) => ({
					key: crypto.randomUUID(),
					lot: { ...p.lot, item: s.item ?? lines[s.line - 1].shortage.item },
					bin: { bin: p.bin, qty_base: p.available_qty_base },
					qty: p.qty_base,
				})),
			);
			form.setFieldValue("rows", rows);
			const errors = data.filter((s) => s.error).map((s) => s.error);
			const short = data.filter((s) => Number(s.short_qty_base ?? 0) > 0);
			if (errors.length > 0 || short.length > 0)
				toast.add({
					type: "warning",
					title: "Gợi ý chưa đủ",
					description: [
						...errors,
						...short.map(
							(s) =>
								`${s.item?.code ?? `Dòng ${s.line}`}: thiếu ${formatNumber(s.short_qty_base)}`,
						),
					].join("; "),
				});
		} catch (error) {
			toast.add({ type: "error", title: getErrorMessage(error) });
		} finally {
			setSuggesting(false);
		}
	};

	// Gợi ý một lần khi mở (chọn nhiều vật tư từ tab Vật tư)
	const suggested = useRef(false);
	useEffect(() => {
		if (!open) {
			suggested.current = false;
			return;
		}
		if (!autoSuggest || suggested.current || !shortages.data) return;
		suggested.current = true;
		void suggest();
	});

	return (
		<FormDialog
			open={open}
			onOpenChange={onOpenChange}
			form={form}
			title={`Giữ hàng cho lệnh ${order.order_number}`}
			description="Hàng không theo lô được giữ tự động theo FEFO. Hàng theo lô: chọn lô đã duyệt ở vị trí bảo quản, còn hạn tới hết kế hoạch. Lượng theo đơn vị chính."
			submitLabel="Giữ hàng"
			className="sm:max-w-5xl"
		>
			<div className="overflow-hidden rounded-2xl border">
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>Hàng theo lô</TableHead>
							<TableHead className="text-right">Cần</TableHead>
							<TableHead className="text-right">Đã xuất + đang giữ</TableHead>
							<TableHead className="text-right">Còn cần giữ</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{shortages.isPending ? (
							<TableRow>
								<TableCell colSpan={4} className="text-muted-foreground">
									Đang tải...
								</TableCell>
							</TableRow>
						) : needs.length === 0 ? (
							<TableRow>
								<TableCell colSpan={4} className="text-muted-foreground">
									Lệnh không có hàng theo lô — gửi để giữ tự động phần hàng còn
									thiếu.
								</TableCell>
							</TableRow>
						) : (
							needs.map(({ shortage: s, need }) => (
								<TableRow key={s.item.id}>
									<TableCell>
										<ItemCell item={s.item} />
									</TableCell>
									<TableCell className="text-right tabular-nums">
										{formatNumber(s.required_qty_base)}
									</TableCell>
									<TableCell className="text-right tabular-nums">
										{formatNumber(
											dec.add(s.issued_qty_base, s.reserved_qty_base),
										)}
									</TableCell>
									<TableCell className="text-right font-medium tabular-nums">
										{dec.sign(need) > 0
											? `${formatNumber(need)} ${s.item.base_uom_code}`
											: "Đủ"}
									</TableCell>
								</TableRow>
							))
						)}
					</TableBody>
				</Table>
			</div>

			<form.Field name="rows" mode="array">
				{(rowsField) => (
					<div className="space-y-3">
						<div className="flex flex-wrap gap-2">
							<Button
								type="button"
								variant="outline"
								size="sm"
								disabled={
									suggesting || !needs.some((n) => dec.sign(n.need) > 0)
								}
								onClick={suggest}
							>
								<WandSparklesIcon />
								Gợi ý FEFO
							</Button>
							<Button
								type="button"
								variant="outline"
								size="sm"
								disabled={needs.length === 0}
								onClick={() =>
									rowsField.pushValue({
										key: crypto.randomUUID(),
										lot: null,
										bin: null,
										qty: "",
									})
								}
							>
								<PlusIcon />
								Thêm dòng
							</Button>
						</div>
						{rowsField.state.value.map((row, i) => (
							<div
								key={row.key}
								className="grid gap-2 rounded-xl border p-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_9rem_2.25rem] md:items-start"
							>
								<form.Field
									name={`rows[${i}].lot`}
									listeners={{
										onChange: () => form.setFieldValue(`rows[${i}].bin`, null),
									}}
								>
									{(field) => (
										<CellField field={field}>
											<LotCombobox
												id={field.name}
												value={field.state.value}
												onChange={field.handleChange}
												filter={{ has_stock: true, status: "RELEASED" }}
												rejectExpired
												invalid={field.state.meta.errors.length > 0}
											/>
										</CellField>
									)}
								</form.Field>
								<form.Subscribe selector={(s) => s.values.rows[i]?.lot?.id}>
									{(lotId) => (
										<form.Field name={`rows[${i}].bin`}>
											{(field) => (
												<CellField field={field}>
													<LotBinSelect
														id={field.name}
														lotId={lotId}
														value={field.state.value}
														onChange={field.handleChange}
														allowedTypes={["PRESERVATION"]}
														invalid={field.state.meta.errors.length > 0}
													/>
												</CellField>
											)}
										</form.Field>
									)}
								</form.Subscribe>
								<form.Field name={`rows[${i}].qty`}>
									{(field) => (
										<CellInput
											field={field}
											inputMode="decimal"
											placeholder="Lượng giữ"
										/>
									)}
								</form.Field>
								<Button
									type="button"
									variant="ghost"
									size="icon-sm"
									className="mt-1"
									aria-label="Xoá dòng"
									onClick={() => rowsField.removeValue(i)}
								>
									<Trash2Icon />
								</Button>
							</div>
						))}
					</div>
				)}
			</form.Field>
		</FormDialog>
	);
}
