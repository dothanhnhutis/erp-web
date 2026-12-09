import { useForm, useStore } from "@tanstack/react-form";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import * as z from "zod";
import type {
	CompletionDefaults,
	MaterialUsageInput,
	OrderMaterial,
	ProductionOrderDetail,
} from "#/api/production-order-api";
import { DecimalInput } from "#/components/common/decimal-input";
import { FormDialog } from "#/components/common/form-dialog";
import {
	CellField,
	FormField,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { Input } from "#/components/ui/input";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "#/components/ui/table";
import { toast } from "#/components/ui/toast";
import { UnitSelect } from "#/features/items/components/unit-select";
import { itemDetailQueryOptions } from "#/features/items/queries";
import { ItemCell } from "#/features/stock-docs/components/line-cells";
import {
	MAX_PACKAGES,
	marketLotCodeError,
} from "#/features/stock-docs/constants";
import {
	BinCombobox,
	type BinOption,
} from "#/features/warehouse/components/warehouse-comboboxes";
import { dec } from "#/lib/decimal";
import { applyServerErrors } from "#/lib/form-errors";
import {
	formatDate,
	formatNumber,
	fromDateTimeLocal,
	todayVN,
} from "#/lib/format";
import {
	isValidDecimal,
	normalizeDecimal,
	toOptionalDecimal,
} from "#/lib/master-data";
import { ORDER_QTY_LIMIT, USAGE_QTY_LIMIT } from "../constants";
import { useOrderMutations } from "../hooks";
import { completionDefaultsQueryOptions } from "../queries";

type Usage = {
	material_id: string;
	used: string;
	damaged: string;
	notes: string;
};

/** Lệch = (đã xuất − đã trả) − dùng − hỏng (ô trống / sai = 0) */
const variance = (m: OrderMaterial, u: Usage) =>
	dec.sub(dec.sub(m.net_issued_qty_base, u.used), u.damaged);

/** NSX mặc định của BE: ngày nhập kho (giờ VN), bỏ trống = hôm nay */
function effectiveMfg(completedAt: string): string {
	return completedAt ? completedAt.slice(0, 10) : todayVN();
}

function expiryHint(d: CompletionDefaults | undefined): string {
	if (!d) return "Bỏ trống = NSX + hạn dùng của hàng.";
	const parts: string[] = [];
	if (d.shelf_life_months == null)
		parts.push("Hàng chưa khai hạn dùng (tháng): nhập HSD tay.");
	else parts.push(`Hạn dùng của hàng: ${d.shelf_life_months} tháng.`);
	if (d.bulk_expiry_min)
		parts.push(
			`Không quá HSD bán thành phẩm ${formatDate(d.bulk_expiry_min)}.`,
		);
	return parts.join(" ");
}

/**
 * Hoàn thành lệnh đang sản xuất: nhập lô ra (mã = số lô ra) vào vị trí (hàng cần QC → tạm trữ,
 * không cần QC → bảo quản) và khai lượng dùng / hỏng từng dòng định mức. Chiết rót: dòng bao bì
 * bắt buộc khai đủ; lệch khác 0 phải ghi chú.
 */
export function CompleteDialog({
	open,
	onOpenChange,
	order,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	order: ProductionOrderDetail;
}) {
	const { complete } = useOrderMutations(order.id);
	const item = useQuery({
		...itemDetailQueryOptions(order.item.id),
		enabled: open,
	});
	const binTypes = item.data
		? item.data.requires_qc
			? (["TEMPORARY"] as const)
			: (["PRESERVATION"] as const)
		: undefined;
	const materials = order.materials.filter((m) => m.is_stock_tracked);
	const mustDeclare = (m: OrderMaterial) =>
		order.production_type === "PACKAGING" && m.item.item_type === "PACKAGING";

	const schema = z
		.object({
			produced_qty: z.string(),
			uom_id: z.string().min(1, "Vui lòng chọn đơn vị"),
			bin: z.custom<BinOption | null>().refine((v) => !!v, "Chọn vị trí nhập"),
			completed_at: z.string(),
			mfg_date: z.string(),
			expiry_date: z.string(),
			market_lot_code: z.string(),
			package_count: z.string(),
			notes: z.string().max(2000, "Ghi chú tối đa 2000 ký tự"),
			usages: z.array(z.custom<Usage>()),
		})
		.superRefine((v, ctx) => {
			const issue = (path: (string | number)[], message: string) =>
				ctx.addIssue({ code: "custom", path, message });
			if (!isValidDecimal(v.produced_qty, ORDER_QTY_LIMIT))
				issue(
					["produced_qty"],
					"Lượng nhập phải lớn hơn 0, tối đa 3 chữ số thập phân",
				);
			if (
				v.completed_at &&
				new Date(v.completed_at).getTime() > Date.now() + 5 * 60_000
			)
				issue(["completed_at"], "Thời điểm nhập không được sau hiện tại");
			if (v.mfg_date && v.mfg_date > todayVN())
				issue(["mfg_date"], "NSX không được sau hôm nay");
			const mfg = v.mfg_date || effectiveMfg(v.completed_at);
			if (v.expiry_date && v.expiry_date <= mfg)
				issue(["expiry_date"], "HSD phải sau NSX");
			const bulk = defaults.data?.bulk_expiry_min;
			if (v.expiry_date && bulk && v.expiry_date > bulk)
				issue(
					["expiry_date"],
					`Không được sau HSD bán thành phẩm (${formatDate(bulk)})`,
				);
			const lotError = marketLotCodeError(v.market_lot_code);
			if (lotError) issue(["market_lot_code"], lotError);
			if (v.package_count.trim()) {
				const n = Number(v.package_count);
				if (!Number.isInteger(n) || n < 1 || n > MAX_PACKAGES)
					issue(["package_count"], `Số thùng từ 1 đến ${MAX_PACKAGES}`);
			}
			v.usages.forEach((u, i) => {
				const m = materials[i];
				for (const key of ["used", "damaged"] as const)
					if (u[key].trim() && !isValidDecimal(u[key], USAGE_QTY_LIMIT))
						issue(["usages", i, key], "≥ 0, tối đa 6 chữ số thập phân");
				if (mustDeclare(m) && (!u.used.trim() || !u.damaged.trim()))
					issue(["usages", i, "used"], "Bao bì phải khai lượng dùng và hỏng");
				if (
					(u.used.trim() || u.damaged.trim()) &&
					!dec.isZero(variance(m, u)) &&
					!u.notes.trim()
				)
					issue(["usages", i, "notes"], "Lệch phải ghi chú");
				if (u.notes.length > 500)
					issue(["usages", i, "notes"], "Tối đa 500 ký tự");
			});
		});

	const form = useForm({
		defaultValues: {
			produced_qty: "",
			uom_id: "",
			bin: null as BinOption | null,
			completed_at: "",
			mfg_date: "",
			expiry_date: "",
			market_lot_code: order.market_lot_code ?? "",
			package_count: "",
			notes: "",
			usages: materials.map<Usage>((m) => ({
				material_id: m.id,
				used: normalizeDecimal(m.net_issued_qty_base),
				damaged: "0",
				notes: "",
			})),
		},
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			const usages: MaterialUsageInput[] = value.usages
				.filter((u) => u.used.trim() || u.damaged.trim())
				.map((u) => ({
					material_id: u.material_id,
					used_qty_base: toOptionalDecimal(u.used),
					damaged_qty_base: toOptionalDecimal(u.damaged),
					notes: u.notes.trim() || null,
				}));
			try {
				const { data } = await complete.mutateAsync({
					produced_qty: normalizeDecimal(value.produced_qty),
					uom_id: value.uom_id || undefined,
					storage_bin_id: (value.bin as BinOption).id,
					completed_at: fromDateTimeLocal(value.completed_at),
					mfg_date: value.mfg_date || undefined,
					expiry_date: value.expiry_date || undefined,
					market_lot_code:
						value.market_lot_code.trim().toUpperCase() || undefined,
					package_count: value.package_count.trim()
						? Number(value.package_count)
						: undefined,
					materials: usages,
					notes: value.notes.trim() || null,
				});
				toast.add({
					type: "success",
					title: `Đã hoàn thành lệnh ${data.order_number}`,
					description: data.receipt
						? `Nhập lô ${data.receipt.lot.lot_code}${item.data?.requires_qc ? " (chờ QC)" : ""}.`
						: undefined,
				});
				onOpenChange(false);
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	// HSD điền sẵn theo NSX (bỏ trống = ngày nhập kho), tới khi người dùng tự sửa ô HSD.
	const mfgInput = useStore(form.store, (s) => s.values.mfg_date);
	const completedAt = useStore(form.store, (s) => s.values.completed_at);
	const mfg = mfgInput || effectiveMfg(completedAt);
	const defaults = useQuery({
		...completionDefaultsQueryOptions(order.id, mfg),
		enabled: open && mfg <= todayVN(),
	});
	const suggested = defaults.isPlaceholderData
		? undefined
		: defaults.data?.expiry_date;
	useEffect(() => {
		if (suggested === undefined || form.getFieldMeta("expiry_date")?.isTouched)
			return;
		form.setFieldValue("expiry_date", suggested ?? "", {
			dontUpdateMeta: true,
		});
	}, [suggested, form]);

	return (
		<FormDialog
			open={open}
			onOpenChange={onOpenChange}
			form={form}
			title={`Hoàn thành lệnh ${order.order_number}`}
			description={`Nhập lô ra ${order.batch_no} vào kho (NSX / HSD sửa lại được ở trang lô). Phải trả hết hoặc khai dùng / hỏng phần nguyên vật liệu đã xuất; phiếu xuất nháp của lệnh phải ghi sổ hoặc xoá trước.`}
			submitLabel="Hoàn thành"
			className="sm:max-w-5xl"
		>
			<div className="grid gap-4 sm:grid-cols-3">
				<form.Field name="produced_qty">
					{(field) => (
						<TextFormField
							field={field}
							label="Lượng nhập kho"
							required
							inputMode="decimal"
							description={`Kế hoạch ${formatNumber(order.planned_qty)} ${order.uom_code}.`}
						/>
					)}
				</form.Field>
				<form.Field name="uom_id">
					{(field) => (
						<FormField field={field} label="Đơn vị" required>
							<UnitSelect
								id={field.name}
								itemId={order.item.id}
								value={field.state.value}
								onChange={field.handleChange}
								invalid={field.state.meta.errors.length > 0}
							/>
						</FormField>
					)}
				</form.Field>
				<form.Field name="bin">
					{(field) => (
						<FormField
							field={field}
							label="Vị trí nhập"
							required
							description={
								item.data?.requires_qc
									? "Hàng cần QC: vị trí tạm trữ."
									: "Vị trí bảo quản."
							}
						>
							<BinCombobox
								id={field.name}
								value={field.state.value}
								onChange={field.handleChange}
								allowedTypes={binTypes}
								itemType={order.item.item_type}
								disabled={!binTypes}
								invalid={field.state.meta.errors.length > 0}
							/>
						</FormField>
					)}
				</form.Field>
			</div>
			<div className="grid gap-4 sm:grid-cols-3">
				<form.Field name="completed_at">
					{(field) => (
						<TextFormField
							field={field}
							label="Thời điểm nhập kho"
							type="datetime-local"
							description="Bỏ trống = bây giờ."
						/>
					)}
				</form.Field>
				<form.Field name="mfg_date">
					{(field) => (
						<TextFormField
							field={field}
							label="NSX"
							type="date"
							description="Bỏ trống = ngày nhập kho."
						/>
					)}
				</form.Field>
				<form.Field name="expiry_date">
					{(field) => (
						<TextFormField
							field={field}
							label="HSD"
							type="date"
							description={expiryHint(defaults.data)}
						/>
					)}
				</form.Field>
			</div>
			<div className="grid gap-4 sm:grid-cols-3">
				<form.Field name="market_lot_code">
					{(field) => (
						<TextFormField
							field={field}
							label="Số lô thị trường"
							maxLength={50}
							description="In trên bao bì; nhiều mẻ có thể dùng chung một số."
						/>
					)}
				</form.Field>
				<form.Field name="package_count">
					{(field) => (
						<TextFormField
							field={field}
							label="Số thùng"
							inputMode="numeric"
							description="Chia lượng nhập thành các thùng để in nhãn (bỏ trống được, chia sau)."
						/>
					)}
				</form.Field>
			</div>

			{materials.length > 0 && (
				<div className="space-y-2">
					<div className="text-sm font-medium">
						Lượng dùng / hỏng (đơn vị chính)
					</div>
					<div className="overflow-x-auto rounded-2xl border">
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Hàng</TableHead>
									<TableHead className="text-right">Xuất − trả</TableHead>
									<TableHead className="w-32">Dùng</TableHead>
									<TableHead className="w-28">Hỏng</TableHead>
									<TableHead className="text-right">Lệch</TableHead>
									<TableHead className="w-56">Ghi chú lệch</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{materials.map((m, i) => (
									<TableRow key={m.id}>
										<TableCell>
											<ItemCell item={m.item} />
											{mustDeclare(m) && (
												<div className="text-xs text-amber-700 dark:text-amber-400">
													Bao bì: bắt buộc khai
												</div>
											)}
										</TableCell>
										<TableCell className="text-right whitespace-nowrap tabular-nums">
											{formatNumber(m.net_issued_qty_base)}{" "}
											{m.item.base_uom_code}
										</TableCell>
										{(["used", "damaged"] as const).map((key) => (
											<TableCell key={key} className="align-top">
												<form.Field name={`usages[${i}].${key}`}>
													{(field) => (
														<CellField field={field}>
															<DecimalInput
																id={field.name}
																value={field.state.value}
																onBlur={field.handleBlur}
																onValueChange={field.handleChange}
																aria-invalid={
																	field.state.meta.errors.length > 0
																}
															/>
														</CellField>
													)}
												</form.Field>
											</TableCell>
										))}
										<TableCell className="text-right tabular-nums">
											<form.Subscribe selector={(s) => s.values.usages[i]}>
												{(u) => {
													const diff = u ? variance(m, u) : "0";
													return (
														<span
															className={
																!dec.isZero(diff)
																	? "font-medium text-amber-700 dark:text-amber-400"
																	: "text-muted-foreground"
															}
														>
															{dec.isZero(diff) ? "0" : formatNumber(diff)}
														</span>
													);
												}}
											</form.Subscribe>
										</TableCell>
										<TableCell className="align-top">
											<form.Field name={`usages[${i}].notes`}>
												{(field) => (
													<CellField field={field}>
														<Input
															id={field.name}
															maxLength={500}
															value={field.state.value}
															onBlur={field.handleBlur}
															onChange={(e) =>
																field.handleChange(e.target.value)
															}
															aria-invalid={field.state.meta.errors.length > 0}
														/>
													</CellField>
												)}
											</form.Field>
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					</div>
				</div>
			)}

			<form.Field name="notes">
				{(field) => (
					<TextareaFormField
						field={field}
						label="Ghi chú"
						rows={2}
						maxLength={2000}
					/>
				)}
			</form.Field>
		</FormDialog>
	);
}
