import { useForm, useStore } from "@tanstack/react-form";
import { useQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import * as z from "zod";
import type {
	GoodsReceiptDetail,
	GoodsReceiptLine,
	GrLineInput,
	ReceiptCheck,
	ReceiptCheckMethod,
	UpdateGrLineInput,
} from "#/api/goods-receipt-api";
import type { PurchaseOrderLine } from "#/api/purchase-order-api";
import type { NewVendorLotInput, VendorLotRef } from "#/api/stock-types";
import type { ItemRef } from "#/api/vendor-api";
import {
	CodeName,
	CodeNameBox,
	WRAP_SELECT,
} from "#/components/common/code-name";
import { FormDialog } from "#/components/common/form-dialog";
import {
	CheckboxFormField,
	FormField,
	SelectFormField,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import {
	PartialDateInput,
	PartialDateModeToggle,
} from "#/components/common/partial-date-input";
import { Field, FieldDescription, FieldLabel } from "#/components/ui/field";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import {
	ItemCombobox,
	type ItemOption,
} from "#/features/items/components/item-combobox";
import { UnitSelect } from "#/features/items/components/unit-select";
import { itemDetailQueryOptions } from "#/features/items/queries";
import { useOperationMode } from "#/features/operation-mode/queries";
import { PRICE_LIMIT } from "#/features/purchase-orders/constants";
import { poDetailQueryOptions } from "#/features/purchase-orders/queries";
import {
	MAX_PACKAGES,
	QTY_LIMIT,
	QTY_MESSAGE,
} from "#/features/stock-docs/constants";
import {
	CoaNameField,
	useCoaNameSuggestion,
} from "#/features/vendor-lots/components/coa-name-field";
import { VendorLotCombobox } from "#/features/vendor-lots/components/vendor-lot-combobox";
import { VendorItemCombobox } from "#/features/vendors/components/vendor-item-combobox";
import {
	BinCombobox,
	type BinOption,
} from "#/features/warehouse/components/warehouse-comboboxes";
import { dec } from "#/lib/decimal";
import { applyServerErrors, getErrorMessage } from "#/lib/form-errors";
import { formatMoney, formatNumber } from "#/lib/format";
import {
	decimalSchema,
	isValidDecimal,
	normalizeDecimal,
	optionalDecimalSchema,
	optionalIntSchema,
	optionalTextSchema,
	sameDecimal,
	toOptionalDecimal,
	toOptionalInt,
} from "#/lib/master-data";
import {
	convertPartialDate,
	expiryAfterMfg,
	optionalPartialDateSchema,
	SAME_PRECISION_MESSAGE,
	samePrecision,
} from "#/lib/partial-date";
import { priceGapWarning } from "#/lib/price-gap";
import {
	receiptCheckOptions,
	receivingBinTypes,
	sameCheck,
} from "../constants";
import { useGrMutations } from "../hooks";
import { useOpenPurchaseOrders } from "./open-po-checklist";

type VendorLotMode = "none" | "existing" | "new";

const PRICE_MESSAGE =
	"Đơn giá phải từ 0 trở lên, tối đa 11 chữ số phần nguyên và 4 chữ số thập phân";

const baseSchema = z
	.object({
		po_id: z.string(),
		po_line: z.custom<PurchaseOrderLine | null>(),
		item: z.custom<ItemOption | null>(),
		uom_id: z.string(),
		invoice_qty: decimalSchema(QTY_LIMIT, QTY_MESSAGE),
		received_qty: decimalSchema(QTY_LIMIT, QTY_MESSAGE),
		unit_cost: optionalDecimalSchema(PRICE_LIMIT, PRICE_MESSAGE),
		bin: z
			.custom<BinOption | null>()
			.refine((v) => !!v, "Vui lòng chọn vị trí"),
		vl_mode: z.string(),
		vendor_lot: z.custom<VendorLotRef | null>(),
		new_code: z.string().max(100, "Số lô NCC tối đa 100 ký tự"),
		new_coa_name: optionalTextSchema(255, "Tên trên COA"),
		new_manufacturer: optionalTextSchema(255, "Nhà sản xuất"),
		new_origin: optionalTextSchema(100, "Xuất xứ"),
		new_mfg: optionalPartialDateSchema("Ngày sản xuất"),
		new_expiry: optionalPartialDateSchema("Hạn dùng"),
		package_count: optionalIntSchema(
			1,
			MAX_PACKAGES,
			`Số thùng phải từ 1 đến ${MAX_PACKAGES}`,
		),
		notes: optionalTextSchema(500, "Ghi chú dòng"),
		delivery_note_no: optionalTextSchema(50, "Số phiếu giao hàng"),
		check_method: z.string(),
		check_matched: z.boolean(),
		check_notes: optionalTextSchema(500, "Ghi chú đối chiếu"),
	})
	.superRefine((v, ctx) => {
		const issue = (path: string, message: string) =>
			ctx.addIssue({ code: "custom", path: [path], message });
		if (v.vl_mode === "existing" && !v.vendor_lot)
			issue("vendor_lot", "Vui lòng chọn lô NCC");
		if (v.vl_mode === "new") {
			if (!v.new_code.trim()) issue("new_code", "Vui lòng nhập số lô NCC");
			if (!samePrecision(v.new_mfg, v.new_expiry))
				issue("new_expiry", SAME_PRECISION_MESSAGE);
			else if (!expiryAfterMfg(v.new_mfg, v.new_expiry))
				issue("new_expiry", "Hạn dùng phải sau ngày sản xuất");
		}
		if (!v.check_matched) {
			if (!v.check_method)
				issue("check_method", "Vui lòng chọn cách đối chiếu");
			if (!v.check_notes.trim())
				issue("check_notes", "Vui lòng ghi chỗ không khớp");
			if (v.bin && v.bin.bin_type !== "TEMPORARY")
				issue("bin", "Hàng không khớp phải để ở vị trí tạm trữ");
		}
	});

const poLineRemaining = (l: PurchaseOrderLine) =>
	dec.sub(l.ordered_qty_base, l.received_qty);

function lastDeliveryNote(lines: GoodsReceiptLine[], poId?: string) {
	const match = lines.filter(
		(l) => !!l.delivery_note_no && (poId ? l.po_line?.po_id === poId : true),
	);
	return match.at(-1)?.delivery_note_no ?? "";
}

export function GrLineDialog({
	open,
	onOpenChange,
	gr,
	line,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	gr: GoodsReceiptDetail;
	line?: GoodsReceiptLine;
}) {
	const byPo = gr.source_type === "PURCHASE_ORDER";
	const poMode = line ? !!line.po_line : byPo;
	const vendorId = gr.vendor?.id;
	const canPickVendorItems = usePermission("VENDOR_VIEW");
	const { addLine, updateLine } = useGrMutations(gr.id);
	const [dateMonth, setDateMonth] = useState(false);

	const form = useForm({
		defaultValues: {
			po_id: "",
			po_line: null as PurchaseOrderLine | null,
			item: (line?.item ?? null) as ItemOption | null,
			uom_id: line?.uom_id ?? "",
			invoice_qty: line?.invoice_qty ?? "",
			received_qty: line?.received_qty ?? "",
			unit_cost: line?.unit_cost ?? "",
			bin: (line?.bin ?? null) as BinOption | null,
			vl_mode: (line?.vendor_lot ? "existing" : "none") as string,
			vendor_lot: (line?.vendor_lot ?? null) as VendorLotRef | null,
			new_code: "",
			new_coa_name: "",
			new_manufacturer: "",
			new_origin: "",
			new_mfg: "",
			new_expiry: "",
			package_count: line?.package_count ? String(line.package_count) : "",
			notes: line?.notes ?? "",
			delivery_note_no: line
				? (line.delivery_note_no ?? "")
				: byPo
					? ""
					: lastDeliveryNote(gr.lines),
			check_method: (line?.check.method ?? "") as string,
			check_matched: line?.check.matched ?? true,
			check_notes: line?.check.notes ?? "",
		},
		validators: {
			onSubmit: line
				? baseSchema
				: baseSchema.superRefine((v, ctx) => {
						const issue = (path: string, message: string) =>
							ctx.addIssue({ code: "custom", path: [path], message });
						if (poMode) {
							if (!v.po_line) issue("po_line", "Vui lòng chọn dòng PO");
						} else {
							if (!v.item) issue("item", "Vui lòng chọn hàng hoá");
							if (!v.uom_id) issue("uom_id", "Vui lòng chọn đơn vị");
							if (!normalizeDecimal(v.unit_cost))
								issue(
									"unit_cost",
									"Nhập đơn giá (nhập 0 nếu là hàng tặng / mẫu)",
								);
						}
					}),
		},
		onSubmit: async ({ value }) => {
			const mode = value.vl_mode as VendorLotMode;
			const newVendorLot: NewVendorLotInput | undefined =
				mode === "new"
					? {
							vendor_lot_code: value.new_code.trim(),
							coa_name: value.new_coa_name.trim() || null,
							manufacturer: value.new_manufacturer.trim() || null,
							origin: value.new_origin.trim() || null,
							mfg_date: value.new_mfg || null,
							expiry_date: value.new_expiry || null,
						}
					: undefined;
			const qty = normalizeDecimal(value.received_qty);
			const invoiceQty = normalizeDecimal(value.invoice_qty);
			const unitCost = toOptionalDecimal(value.unit_cost);
			const packages = toOptionalInt(value.package_count);
			const notes = value.notes.trim();
			const deliveryNote = value.delivery_note_no.trim();
			const binId = (value.bin as BinOption).id;
			const check: ReceiptCheck = {
				method: (value.check_method || null) as ReceiptCheckMethod | null,
				matched: value.check_matched,
				notes: value.check_notes.trim() || null,
			};
			try {
				if (!line) {
					const input: GrLineInput = {
						received_qty: qty,
						invoice_qty: invoiceQty,
						storage_bin_id: binId,
						unit_cost: unitCost,
						vendor_lot_id:
							mode === "existing" ? value.vendor_lot?.id : undefined,
						new_vendor_lot: newVendorLot,
						package_count: packages,
						notes: notes || null,
						delivery_note_no: deliveryNote || null,
						check,
					};
					if (poMode) input.po_line_id = value.po_line?.id;
					else {
						input.item_id = value.item?.id;
						input.uom_id = value.uom_id;
					}
					await addLine.mutateAsync(input);
					toast.add({ type: "success", title: "Đã thêm dòng" });
				} else {
					const patch: UpdateGrLineInput = {};
					if (binId !== line.bin.id) patch.storage_bin_id = binId;
					if (!poMode && value.uom_id !== line.uom_id)
						patch.uom_id = value.uom_id;
					if (!sameDecimal(qty, line.received_qty)) patch.received_qty = qty;
					if (!sameDecimal(invoiceQty, line.invoice_qty))
						patch.invoice_qty = invoiceQty;
					if (unitCost && !sameDecimal(unitCost, line.unit_cost))
						patch.unit_cost = unitCost;
					if (mode === "none" && line.vendor_lot) patch.vendor_lot_id = null;
					if (
						mode === "existing" &&
						value.vendor_lot &&
						value.vendor_lot.id !== line.vendor_lot?.id
					)
						patch.vendor_lot_id = value.vendor_lot.id;
					if (newVendorLot) patch.new_vendor_lot = newVendorLot;
					if ((packages ?? null) !== line.package_count)
						patch.package_count = packages ?? null;
					if (notes !== (line.notes ?? "")) patch.notes = notes;
					if (deliveryNote !== (line.delivery_note_no ?? ""))
						patch.delivery_note_no = deliveryNote;
					if (!sameCheck(check, line.check)) patch.check = check;
					if (Object.keys(patch).length > 0)
						await updateLine.mutateAsync({ lineId: line.id, input: patch });
					toast.add({
						type: "success",
						title: `Đã cập nhật dòng ${line.line_no}`,
					});
				}
				onOpenChange(false);
				form.reset();
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	const lastInvoice = useRef(line?.invoice_qty ?? "");
	const followInvoice = (value: string) => {
		const received = form.getFieldValue("received_qty");
		if (!received || sameDecimal(received, lastInvoice.current))
			form.setFieldValue("received_qty", value);
		lastInvoice.current = value;
	};

	const switchDateMode = (month: boolean) => {
		setDateMonth(month);
		form.setFieldValue("new_mfg", (v) => convertPartialDate(v, month));
		form.setFieldValue("new_expiry", (v) => convertPartialDate(v, month));
	};

	const lastNote = useRef("");
	const followPo = (id: string) => {
		const next = lastDeliveryNote(gr.lines, id);
		const current = form.getFieldValue("delivery_note_no");
		if (!current.trim() || current === lastNote.current)
			form.setFieldValue("delivery_note_no", next);
		lastNote.current = next;
	};

	const poId = useStore(form.store, (s) => s.values.po_id);
	const poLine = useStore(form.store, (s) => s.values.po_line);
	const pickedItemId = useStore(form.store, (s) => s.values.item?.id);
	const poPrice = line?.po_line?.unit_price ?? poLine?.unit_price;
	const itemId = line?.item.id ?? poLine?.item.id ?? pickedItemId;
	const vlMode = useStore(form.store, (s) => s.values.vl_mode);

	const suggestedName = useCoaNameSuggestion({
		form,
		name: "new_coa_name",
		itemId,
		vendorId,
		active: open && vlMode === "new",
		autofill: true,
	});

	const openPos = useOpenPurchaseOrders(!line && poMode ? vendorId : undefined);
	const po = useQuery({ ...poDetailQueryOptions(poId), enabled: !!poId });
	const item = useQuery({
		...itemDetailQueryOptions(itemId ?? ""),
		enabled: !!itemId && !line,
	});
	const requiresQc = line?.requires_qc ?? item.data?.requires_qc;
	const itemType =
		line?.item.item_type ?? poLine?.item.item_type ?? item.data?.item_type;
	const matched = useStore(form.store, (s) => s.values.check_matched);
	const { mode, isBasic } = useOperationMode();
	const allowedBins = receivingBinTypes(mode, requiresQc, matched);

	const poLines = po.data?.lines ?? [];

	return (
		<FormDialog
			open={open}
			onOpenChange={onOpenChange}
			form={form}
			title={line ? `Dòng ${line.line_no}` : "Thêm dòng nhận hàng"}
			description={
				line
					? "Muốn đổi hàng / dòng PO: xoá dòng này rồi thêm dòng mới."
					: poMode
						? "Chọn dòng của phiếu mua hàng đang mở; đơn vị và đơn giá lấy theo PO."
						: "Hàng mua trực tiếp; cần đơn giá (0 nếu là hàng tặng / mẫu)."
			}
			submitLabel={line ? "Lưu" : "Thêm dòng"}
			className="sm:max-w-2xl"
		>
			{line ? (
				<Field>
					<FieldLabel>Hàng hoá</FieldLabel>
					<CodeNameBox
						name={line.item.name}
						code={line.item.code}
						note={
							line.po_line &&
							`${line.po_line.po_number} dòng ${line.po_line.line_no}`
						}
					/>
				</Field>
			) : poMode ? (
				<div className="grid gap-4 sm:grid-cols-2">
					<form.Field
						name="po_id"
						listeners={{
							onChange: ({ value }) => {
								form.setFieldValue("po_line", null);
								followPo(value);
							},
						}}
					>
						{(field) => (
							<FormField field={field} label="Phiếu mua hàng" required>
								<Select<string | null>
									value={field.state.value || null}
									onValueChange={(next) => field.handleChange(next ?? "")}
									items={(openPos.data ?? []).map((p) => ({
										value: p.id,
										label: p.po_number,
									}))}
									disabled={!vendorId}
								>
									<SelectTrigger id={field.name} className="w-full">
										<SelectValue
											placeholder={
												openPos.isPending
													? "Đang tải..."
													: "Chọn phiếu mua hàng"
											}
										/>
									</SelectTrigger>
									<SelectContent>
										{(openPos.data ?? []).map((p) => (
											<SelectItem key={p.id} value={p.id}>
												<span className="font-mono">{p.po_number}</span>
											</SelectItem>
										))}
									</SelectContent>
								</Select>
								{openPos.data?.length === 0 && (
									<FieldDescription>
										NCC không có phiếu mua hàng nào đang chờ nhận hàng.
									</FieldDescription>
								)}
							</FormField>
						)}
					</form.Field>
					<form.Field
						name="po_line"
						listeners={{
							onChange: ({ value }) => {
								if (!value || form.getFieldValue("invoice_qty")) return;
								const left = dec.div(
									poLineRemaining(value),
									value.conversion_factor,
									9,
								);
								const qty = dec.trunc(left, 3);
								if (dec.sign(qty) <= 0) return;
								form.setFieldValue("invoice_qty", qty);
								followInvoice(qty);
							},
						}}
					>
						{(field) => (
							<FormField field={field} label="Dòng PO" required>
								<Select<string | null>
									value={field.state.value?.id ?? null}
									onValueChange={(id) =>
										field.handleChange(poLines.find((l) => l.id === id) ?? null)
									}
									items={poLines.map((l) => ({
										value: l.id,
										label: (
											<CodeName
												name={l.item.name}
												code={l.item.code}
												note={`dòng ${l.line_no}`}
											/>
										),
									}))}
									disabled={!poId}
								>
									<SelectTrigger id={field.name} className={WRAP_SELECT}>
										<SelectValue
											placeholder={
												!poId
													? "Chọn PO trước"
													: po.isPending
														? "Đang tải..."
														: "Chọn dòng"
											}
										/>
									</SelectTrigger>
									<SelectContent>
										{poLines.map((l) => (
											<SelectItem
												key={l.id}
												value={l.id}
												disabled={dec.sign(poLineRemaining(l)) <= 0}
											>
												<span className="flex w-full flex-col">
													<CodeName
														name={l.item.name}
														code={l.item.code}
														note={`dòng ${l.line_no}`}
													/>
													<span className="text-xs text-muted-foreground">
														Đặt {formatNumber(l.ordered_qty)} {l.uom_code} · còn{" "}
														{formatNumber(dec.positive(poLineRemaining(l)))}{" "}
														{l.item.base_uom_code} ·{" "}
														{formatMoney(
															l.unit_price,
															po.data?.currency ?? "VND",
														)}
													</span>
												</span>
											</SelectItem>
										))}
									</SelectContent>
								</Select>
								{po.isError && (
									<FieldDescription className="text-destructive">
										{getErrorMessage(po.error, "Không tải được dòng PO")}
									</FieldDescription>
								)}
							</FormField>
						)}
					</form.Field>
				</div>
			) : (
				<form.Field
					name="item"
					listeners={{
						onChange: () => {
							form.setFieldValue("uom_id", "");
							form.setFieldValue("vendor_lot", null);
						},
					}}
				>
					{(field) => (
						<FormField field={field} label="Hàng hoá" required>
							{vendorId && canPickVendorItems ? (
								<VendorItemCombobox
									id={field.name}
									vendorId={vendorId}
									value={field.state.value as ItemRef | null}
									onChange={field.handleChange}
									invalid={field.state.meta.errors.length > 0}
								/>
							) : (
								<ItemCombobox
									id={field.name}
									value={field.state.value}
									onChange={field.handleChange}
									filter={{ is_stock_tracked: true }}
									invalid={field.state.meta.errors.length > 0}
								/>
							)}
						</FormField>
					)}
				</form.Field>
			)}

			<div className="grid gap-4 sm:grid-cols-2">
				<form.Field
					name="invoice_qty"
					listeners={{ onChange: ({ value }) => followInvoice(value) }}
				>
					{(field) => (
						<TextFormField
							field={field}
							label="SL theo hoá đơn"
							required
							inputMode="decimal"
							suffix={poMode ? (poLine?.uom_code ?? line?.uom_code) : undefined}
							description="Tính thành tiền, PO và hoá đơn NCC."
						/>
					)}
				</form.Field>
				<form.Field name="received_qty">
					{(field) => (
						<TextFormField
							field={field}
							label="SL thực nhận (kiểm lại)"
							required
							inputMode="decimal"
							suffix={poMode ? (poLine?.uom_code ?? line?.uom_code) : undefined}
							description={
								<form.Subscribe
									selector={(s) =>
										[s.values.invoice_qty, s.values.received_qty] as const
									}
								>
									{([invoice, received]) => (
										<ReceiveDiff invoice={invoice} received={received} />
									)}
								</form.Subscribe>
							}
						/>
					)}
				</form.Field>
			</div>
			<div className="grid gap-4 sm:grid-cols-2">
				{poMode ? (
					<form.Field name="unit_cost">
						{(field) => (
							<TextFormField
								field={field}
								label="Đơn giá"
								inputMode="decimal"
								suffix={gr.currency}
								placeholder={
									poLine ? formatNumber(poLine.unit_price) : "Theo PO"
								}
								description="Bỏ trống = theo đơn giá PO; sửa nếu hoá đơn khác giá. Thành tiền = SL hoá đơn × đơn giá."
								warning={priceGapWarning(
									field.state.value,
									[{ label: "giá đơn mua", price: poPrice }],
									gr.currency,
								)}
							/>
						)}
					</form.Field>
				) : (
					<form.Field name="uom_id">
						{(field) => (
							<FormField field={field} label="Đơn vị" required>
								<UnitSelect
									id={field.name}
									itemId={itemId}
									value={field.state.value}
									onChange={field.handleChange}
									current={
										line ? { id: line.uom_id, code: line.uom_code } : undefined
									}
									invalid={field.state.meta.errors.length > 0}
								/>
							</FormField>
						)}
					</form.Field>
				)}
			</div>
			{!poMode && (
				<div className="grid gap-4 sm:grid-cols-2">
					<form.Field name="unit_cost">
						{(field) => (
							<TextFormField
								field={field}
								label="Đơn giá"
								required
								inputMode="decimal"
								suffix={gr.currency}
								description="Thành tiền = SL hoá đơn × đơn giá."
							/>
						)}
					</form.Field>
				</div>
			)}

			<form.Field name="bin">
				{(field) => (
					<FormField
						field={field}
						label="Vị trí nhận"
						required
						description={
							!matched
								? "Hàng không khớp: để ở vị trí tạm trữ, lô bị giữ lại."
								: allowedBins?.length === 1
									? "Hàng cần kiểm nhập (QC): chỉ nhận vào vị trí tạm trữ."
									: allowedBins
										? "Vị trí lưu trữ hoặc tạm trữ."
										: undefined
						}
					>
						<BinCombobox
							id={field.name}
							value={field.state.value}
							onChange={field.handleChange}
							allowedTypes={allowedBins}
							itemType={itemType}
							invalid={field.state.meta.errors.length > 0}
						/>
					</FormField>
				)}
			</form.Field>

			<div className="space-y-4 rounded-2xl border p-4">
				<div>
					<div className="text-sm font-medium">Kho đối chiếu</div>
					<p className="text-xs text-muted-foreground">
						{isBasic
							? "Hàng quản lý theo lô: phải chọn cách đối chiếu và có lô NCC thì mới ghi sổ được. Khớp thì lô dùng được ngay."
							: "Ghi lại kho đã xem gì khi nhận hàng. QC vẫn duyệt lô sau khi ghi sổ."}
					</p>
				</div>
				<div className="grid gap-4 sm:grid-cols-2">
					<form.Field name="check_method">
						{(field) => (
							<SelectFormField
								field={field}
								label="Đối chiếu bằng"
								options={receiptCheckOptions}
								placeholder="Chưa đối chiếu"
							/>
						)}
					</form.Field>
					<form.Field name="check_matched">
						{(field) => (
							<CheckboxFormField
								field={field}
								label="Khớp thông tin"
								description="Bỏ chọn nếu sai tên, số lô, hạn dùng hoặc bao bì hư."
							/>
						)}
					</form.Field>
				</div>
				<form.Field name="check_notes">
					{(field) => (
						<TextareaFormField
							field={field}
							label={matched ? "Ghi chú đối chiếu" : "Chỗ không khớp"}
							required={!matched}
							rows={2}
							maxLength={500}
						/>
					)}
				</form.Field>
			</div>

			<div className="space-y-3 rounded-2xl border p-4">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<span className="text-sm font-medium">Lô nhà cung cấp</span>
					<form.Field name="vl_mode">
						{(field) => (
							<Tabs
								value={field.state.value}
								onValueChange={(v) => field.handleChange(String(v))}
							>
								<TabsList>
									<TabsTrigger value="none">Không</TabsTrigger>
									<TabsTrigger value="existing">Chọn lô có sẵn</TabsTrigger>
									<TabsTrigger value="new">Khai báo mới</TabsTrigger>
								</TabsList>
							</Tabs>
						)}
					</form.Field>
				</div>
				{vlMode === "existing" && (
					<form.Field name="vendor_lot">
						{(field) => (
							<FormField field={field} label="Lô NCC" required>
								<VendorLotCombobox
									id={field.name}
									itemId={itemId}
									vendorId={vendorId}
									value={field.state.value}
									onChange={field.handleChange}
									invalid={field.state.meta.errors.length > 0}
								/>
							</FormField>
						)}
					</form.Field>
				)}
				{vlMode === "new" && (
					<>
						<div className="grid gap-4 sm:grid-cols-2">
							<form.Field name="new_code">
								{(field) => (
									<TextFormField
										field={field}
										label="Số lô NCC"
										required
										maxLength={100}
									/>
								)}
							</form.Field>
							<form.Field name="new_manufacturer">
								{(field) => (
									<TextFormField
										field={field}
										label="Nhà sản xuất"
										maxLength={255}
									/>
								)}
							</form.Field>
							<form.Field name="new_origin">
								{(field) => (
									<TextFormField
										field={field}
										label="Xuất xứ"
										maxLength={100}
										placeholder="VD: Hàn Quốc"
									/>
								)}
							</form.Field>
						</div>
						<form.Field name="new_coa_name">
							{(field) => (
								<CoaNameField field={field} suggested={suggestedName} />
							)}
						</form.Field>
						<div className="space-y-2">
							<div className="flex flex-wrap items-center justify-between gap-2">
								<span className="text-sm text-muted-foreground">
									Ngày sản xuất và hạn dùng nhập theo
								</span>
								<PartialDateModeToggle
									month={dateMonth}
									onChange={switchDateMode}
								/>
							</div>
							<div className="grid gap-4 sm:grid-cols-2">
								<form.Field name="new_mfg">
									{(field) => (
										<FormField field={field} label="Ngày sản xuất">
											<PartialDateInput
												id={field.name}
												value={field.state.value}
												month={dateMonth}
												onChange={field.handleChange}
												onBlur={field.handleBlur}
												invalid={field.state.meta.errors.length > 0}
											/>
										</FormField>
									)}
								</form.Field>
								<form.Field name="new_expiry">
									{(field) => (
										<FormField field={field} label="Hạn dùng">
											<PartialDateInput
												id={field.name}
												value={field.state.value}
												month={dateMonth}
												onChange={field.handleChange}
												onBlur={field.handleBlur}
												invalid={field.state.meta.errors.length > 0}
											/>
										</FormField>
									)}
								</form.Field>
							</div>
						</div>
						<p className="text-xs text-muted-foreground">
							Số lô đã khai báo cho hàng + NCC này với cùng thông tin thì được
							dùng lại.
						</p>
					</>
				)}
			</div>

			<div className="grid gap-4 sm:grid-cols-2">
				<form.Field name="package_count">
					{(field) => (
						<TextFormField
							field={field}
							label="Số thùng"
							inputMode="numeric"
							placeholder="Không chia thùng"
							description="Tạo mã thùng để in nhãn khi ghi sổ."
						/>
					)}
				</form.Field>
				<form.Field name="delivery_note_no">
					{(field) => (
						<TextFormField
							field={field}
							label="Số phiếu giao hàng"
							maxLength={50}
							description="Số trên phiếu xuất kho / giao hàng của bên bán."
						/>
					)}
				</form.Field>
			</div>
			<form.Field name="notes">
				{(field) => (
					<TextareaFormField
						field={field}
						label="Ghi chú dòng"
						rows={2}
						maxLength={500}
					/>
				)}
			</form.Field>
		</FormDialog>
	);
}

function ReceiveDiff({
	invoice,
	received,
}: {
	invoice: string;
	received: string;
}) {
	if (
		!isValidDecimal(invoice, QTY_LIMIT) ||
		!isValidDecimal(received, QTY_LIMIT)
	)
		return <>Vào tồn / lô / số thùng.</>;
	const diff = dec.sub(received, invoice);
	if (dec.sign(diff) === 0) return <>Khớp hoá đơn.</>;
	return dec.sign(diff) > 0 ? (
		<span className="text-emerald-700 dark:text-emerald-400">
			Dư {formatNumber(diff)} so với hoá đơn.
		</span>
	) : (
		<span className="text-destructive">
			Hụt {formatNumber(dec.abs(diff))} so với hoá đơn.
		</span>
	);
}
