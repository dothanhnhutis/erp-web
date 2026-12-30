import { useForm, useStore } from "@tanstack/react-form";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { SparklesIcon } from "lucide-react";
import { useRef, useState } from "react";
import * as z from "zod";
import globalServices from "#/api/global";
import type { ItemDetail } from "#/api/item-api";
import type { ProductionOrderDetail } from "#/api/production-order-api";
import type { SalesOrderDetail } from "#/api/sales-order-api";
import type { PickSuggestion } from "#/api/stock-api";
import type {
	IssueLineInput,
	StockIssueDetail,
	StockIssueLine,
	UpdateIssueLineInput,
} from "#/api/stock-issue-api";
import type { Location } from "#/api/warehouse-api";
import {
	CodeName,
	CodeNameBox,
	WRAP_SELECT,
} from "#/components/common/code-name";
import { DecimalInput } from "#/components/common/decimal-input";
import { FormDialog } from "#/components/common/form-dialog";
import {
	FormField,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { WarningBox } from "#/components/common/warning-box";
import { Button } from "#/components/ui/button";
import { Field, FieldLabel } from "#/components/ui/field";
import { Label } from "#/components/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { Spinner } from "#/components/ui/spinner";
import { Switch } from "#/components/ui/switch";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { componentItemTypes } from "#/features/boms/constants";
import {
	ItemCombobox,
	type ItemOption,
} from "#/features/items/components/item-combobox";
import { UnitSelect } from "#/features/items/components/unit-select";
import { itemDetailQueryOptions } from "#/features/items/queries";
import {
	type LotBinOption,
	LotBinSelect,
	LotCombobox,
	type LotOption,
} from "#/features/lots/components/lot-combobox";
import { lotDetailQueryOptions } from "#/features/lots/queries";
import { useOperationMode } from "#/features/operation-mode/queries";
import { issueQtyOf } from "#/features/production-orders/material-picks";
import {
	deliveryUnit,
	remainingToDeliver,
	soLineForItem,
} from "#/features/sales-orders/delivery";
import { lotFieldScan } from "#/features/scan/lot-field-scan";
import type { ScanPrefill } from "#/features/scan/prefill";
import { ScanFieldButton } from "#/features/scan/scan-button";
import { binPath } from "#/features/stock-docs/components/line-cells";
import {
	issueLotRules,
	issueStrict,
	QTY_LIMIT,
	QTY_MESSAGE,
} from "#/features/stock-docs/constants";
import { LocationCombobox } from "#/features/warehouse/components/warehouse-comboboxes";
import { applyServerErrors, getErrorMessage } from "#/lib/form-errors";
import { formatNumber } from "#/lib/format";
import {
	decimalSchema,
	isValidDecimal,
	normalizeDecimal,
	optionalTextSchema,
	sameDecimal,
} from "#/lib/master-data";
import { needsExpiredUse } from "../expired-use";
import { useIssueMutations } from "../hooks";
import { notInFormula, notInSalesOrder, orderForScan } from "../scan-check";
import { suggestedForQty } from "../substitute";
import { ExpiredLots } from "./expired-lots";
import { PickPreview } from "./pick-preview";

type Values = {
	material_id: string;
	sales_order_line_id: string;
	item: ItemOption | null;
	uom_id: string;
	qty: string;
	lot: LotOption | null;
	from: LotBinOption | null;
	location: Location | null;
	notes: string;
	substitute: boolean;
	for_qty: string | null;
	substitute_reason: string;
};

const editSchema = z.object({
	material_id: z.string(),
	sales_order_line_id: z.string(),
	item: z.custom<ItemOption | null>(),
	uom_id: z.string(),
	qty: decimalSchema(QTY_LIMIT, QTY_MESSAGE),
	lot: z.custom<LotOption | null>(),
	from: z.custom<LotBinOption | null>(),
	location: z.custom<Location | null>(),
	notes: optionalTextSchema(500, "Ghi chú dòng"),
	substitute: z.boolean(),
	for_qty: z.string().nullable(),
	substitute_reason: optionalTextSchema(500, "Lý do thay thế"),
});

const schema = editSchema.superRefine((v, ctx) => {
	if (!v.item)
		ctx.addIssue({
			code: "custom",
			path: ["item"],
			message: "Vui lòng chọn hàng hoá",
		});
	if (v.item?.is_lot_managed && !v.lot)
		ctx.addIssue({
			code: "custom",
			path: ["lot"],
			message: "Hàng quản lý theo lô, phải chọn lô",
		});
});

const orderSchema = schema.superRefine((v, ctx) => {
	if (!v.sales_order_line_id)
		ctx.addIssue({
			code: "custom",
			path: ["sales_order_line_id"],
			message: "Phiếu theo đơn bán, phải chọn dòng của đơn",
		});
});

function toLineInput(v: Values): IssueLineInput | null {
	if (!v.item || !isValidDecimal(v.qty, QTY_LIMIT)) return null;
	return {
		item_id: v.item.id,
		lot_id: v.lot?.id,
		storage_bin_id: v.from?.bin.id,
		location_id: v.from ? undefined : v.location?.id,
		uom_id: v.uom_id || undefined,
		qty: normalizeDecimal(v.qty),
		material_id: v.material_id || undefined,
		sales_order_line_id: v.sales_order_line_id || undefined,
	};
}

const SUBSTITUTE_TYPES = componentItemTypes.COMPOUNDING;

const trackedMaterials = (order?: ProductionOrderDetail) =>
	(order?.materials ?? []).filter((m) => m.is_stock_tracked);

function materialFor(
	materials: readonly ProductionOrderDetail["materials"][number][],
	itemId: string,
) {
	const matches = materials.filter((m) => m.item.id === itemId);
	return matches.length === 1 ? matches[0] : undefined;
}

export function IssueLineDialog({
	open,
	onOpenChange,
	issue,
	line,
	order,
	orderError,
	salesOrder,
	initialLot,
	prefill,
	onSaved,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	issue: StockIssueDetail;
	line?: StockIssueLine;
	order?: ProductionOrderDetail;
	orderError?: unknown;
	salesOrder?: SalesOrderDetail;
	initialLot?: LotOption;
	prefill?: ScanPrefill;
	onSaved?: () => void;
}) {
	const queryClient = useQueryClient();
	const { addLine, updateLine } = useIssueMutations(issue.id);
	const type = issue.issue_type;
	const { mode } = useOperationMode();
	const strict = issueStrict(type);
	const lotRules = issueLotRules(type, mode);
	const canViewOrder = usePermission("PRODUCTION_ORDER_VIEW");
	const materials = trackedMaterials(order);
	const scanLot = prefill?.lot;
	const forOrder = !!issue.sales_order;
	const soLines = salesOrder?.lines ?? [];
	const firstLot = initialLot ?? scanLot;
	const firstSoLine = firstLot
		? soLineForItem(soLines, firstLot.item.id, issue.lines)
		: undefined;
	const [preview, setPreview] = useState<{
		key: string;
		result: PickSuggestion;
	} | null>(null);
	const [previewing, setPreviewing] = useState(false);

	const itemRef = useRef<ItemDetail | undefined>(undefined);
	const materialOf = (id: string) => materials.find((m) => m.id === id);
	const forUomCode = (values: Values) =>
		line?.substitute?.for_uom_code ??
		materialOf(values.material_id)?.item.base_uom_code;
	const forQtyOf = (values: Values) =>
		values.for_qty ??
		suggestedForQty({
			qty: isValidDecimal(values.qty, QTY_LIMIT)
				? normalizeDecimal(values.qty)
				: "",
			uomId: values.uom_id,
			units: itemRef.current?.units ?? [],
			sameBaseUnit: itemRef.current?.base_uom.code === forUomCode(values),
			line,
		});
	const withSubstitute = <T extends typeof editSchema | typeof schema>(s: T) =>
		s.superRefine((value, ctx) => {
			const v = value as Values;
			if (!v.substitute) return;
			if (!line && !v.material_id)
				ctx.addIssue({
					code: "custom",
					path: ["material_id"],
					message: "Chọn dòng định mức cần thay",
				});
			if (!isValidDecimal(forQtyOf(v), QTY_LIMIT))
				ctx.addIssue({
					code: "custom",
					path: ["for_qty"],
					message: "Lượng > 0, tối đa 3 chữ số thập phân",
				});
			if (!v.substitute_reason.trim())
				ctx.addIssue({
					code: "custom",
					path: ["substitute_reason"],
					message: "Vui lòng ghi lý do thay thế",
				});
		});

	const form = useForm({
		defaultValues: {
			material_id:
				line?.material_id ??
				(scanLot && type === "PRODUCTION"
					? (materialFor(materials, scanLot.item.id)?.id ?? "")
					: ""),
			sales_order_line_id: line?.sales_order_line_id ?? firstSoLine?.id ?? "",
			item: (line?.item ??
				initialLot?.item ??
				scanLot?.item ??
				null) as ItemOption | null,
			uom_id: line?.uom_id ?? "",
			qty: line?.planned_qty ?? prefill?.qty ?? "",
			lot: (initialLot ?? scanLot ?? null) as LotOption | null,
			from: (prefill?.from ?? null) as LotBinOption | null,
			location: null as Location | null,
			notes: line?.notes ?? "",
			substitute: !!line?.substitute,
			for_qty: null,
			substitute_reason: line?.substitute?.reason ?? "",
		} satisfies Values as Values,
		validators: {
			onSubmit: line
				? withSubstitute(editSchema)
				: forOrder
					? orderSchema
					: withSubstitute(schema),
		},
		onSubmit: async ({ value }) => {
			const notes = value.notes.trim();
			try {
				if (!line) {
					const input = toLineInput(value);
					if (!input) return;
					const before = issue.lines.length;
					const { data } = await addLine.mutateAsync({
						...input,
						notes: notes || null,
						substitute: value.substitute
							? {
									for_qty_base: normalizeDecimal(forQtyOf(value)),
									reason: value.substitute_reason.trim(),
								}
							: undefined,
					});
					const added = data.lines.length - before;
					toast.add({
						type: "success",
						title:
							added > 1
								? `Đã thêm ${added} dòng (tách theo lô)`
								: "Đã thêm dòng",
					});
				} else {
					const qty = normalizeDecimal(value.qty);
					const patch: UpdateIssueLineInput = {};
					if (value.uom_id && value.uom_id !== line.uom_id)
						patch.uom_id = value.uom_id;
					if (!sameDecimal(qty, line.planned_qty)) patch.qty = qty;
					if (notes !== (line.notes ?? "")) patch.notes = notes;
					if (line.substitute) {
						const forQty = normalizeDecimal(forQtyOf(value));
						const reason = value.substitute_reason.trim();
						if (
							patch.qty ||
							patch.uom_id ||
							(value.for_qty !== null &&
								!sameDecimal(forQty, line.substitute.for_qty_base))
						)
							patch.substitute_for_qty = forQty;
						if (reason !== line.substitute.reason)
							patch.substitute_reason = reason;
					}
					if (Object.keys(patch).length > 0)
						await updateLine.mutateAsync({ lineId: line.id, input: patch });
					toast.add({
						type: "success",
						title: `Đã cập nhật dòng ${line.line_no}`,
						description: line.verified_by
							? "Dòng đã sửa cần kiểm cân lại."
							: undefined,
					});
				}
				onOpenChange(false);
				form.reset();
				onSaved?.();
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	const itemId = useStore(form.store, (s) => s.values.item?.id);
	const itemDetail = useQuery({
		...itemDetailQueryOptions(itemId ?? ""),
		enabled: open && !!itemId,
	});
	itemRef.current = itemDetail.data;

	const keepLotIn = async (location: Location | null) => {
		if (!location) return;
		const { lot, from } = form.state.values;
		if (from && from.bin.location.id !== location.id)
			form.setFieldValue("from", null);
		if (!lot) return;
		const detail = await queryClient
			.fetchQuery(lotDetailQueryOptions(lot.id))
			.catch(() => null);
		const now = form.state.values;
		if (
			detail &&
			now.lot?.id === lot.id &&
			now.location?.id === location.id &&
			!detail.balances.some(
				(b) => b.bin.location.id === location.id && Number(b.qty_base) > 0,
			)
		)
			form.setFieldValue("lot", null);
	};

	const leaveLocation = (from: LotBinOption | null) => {
		const { location } = form.state.values;
		if (location && from?.bin.location.id !== location.id)
			form.setFieldValue("location", null);
	};

	const applyScan = async (result: Parameters<typeof lotFieldScan>[0]) => {
		const values = form.state.values;
		const scan = await lotFieldScan(result, {
			queryClient,
			currentLotId: values.lot?.id,
			currentBinId: values.from?.bin.id,
			allowedBinTypes: strict ? ["PRESERVATION"] : undefined,
			...lotRules,
		});
		if (scan.kind === "error") return scan.feedback;
		if (scan.kind === "bin") {
			leaveLocation(scan.from);
			form.setFieldValue("from", scan.from);
			return scan.feedback;
		}
		const { lot, from, qty } = scan.prefill;
		const checked = await orderForScan(queryClient, issue, order, canViewOrder);
		if (checked.problem) return checked.problem;
		if (values.substitute) {
			const material = materialOf(values.material_id);
			if (material?.item.id === lot.item.id)
				return {
					tone: "error" as const,
					title: "Trùng với dòng định mức",
					text: `${lot.item.code} chính là hàng của dòng định mức. Tắt “Dùng nguyên liệu thay thế” rồi quét lại.`,
				};
			if (!SUBSTITUTE_TYPES.includes(lot.item.item_type))
				return {
					tone: "error" as const,
					title: "Không dùng thay thế được",
					text: "Hàng thay thế phải là nguyên liệu, dung môi hoặc bán thành phẩm.",
				};
			if (values.item?.id !== lot.item.id) form.setFieldValue("item", lot.item);
		} else if (checked.order) {
			const foreign = notInFormula(checked.order, lot);
			if (foreign) return foreign;
			if (values.item?.id !== lot.item.id) {
				form.setFieldValue("item", lot.item);
				form.setFieldValue(
					"material_id",
					materialFor(trackedMaterials(checked.order), lot.item.id)?.id ?? "",
					{
						dontRunListeners: true,
					},
				);
			}
		} else if (forOrder) {
			const soLine = soLineForItem(soLines, lot.item.id, issue.lines);
			if (!soLine)
				return salesOrder
					? notInSalesOrder(salesOrder, lot)
					: {
							tone: "error" as const,
							title: "Chưa kiểm tra được đơn bán",
							text: "Không tải được đơn bán của phiếu, hãy thử lại.",
						};
			if (values.item?.id !== lot.item.id) {
				form.setFieldValue("item", lot.item);
				form.setFieldValue("sales_order_line_id", soLine.id, {
					dontRunListeners: true,
				});
			}
		} else if (values.item?.id !== lot.item.id) {
			form.setFieldValue("item", lot.item);
		}
		leaveLocation(from);
		form.setFieldValue("lot", lot);
		form.setFieldValue("from", from);
		if (qty) {
			form.setFieldValue("uom_id", "");
			form.setFieldValue("qty", qty);
		}
		return scan.feedback;
	};

	const runPreview = async () => {
		const input = toLineInput(form.state.values);
		if (!input) {
			toast.add({
				type: "error",
				title: "Chọn hàng và nhập số lượng hợp lệ trước khi xem gợi ý",
			});
			return;
		}
		setPreviewing(true);
		try {
			const { data } = await globalServices.stock.pickSuggestions({
				issue_type: type,
				production_order_id: issue.production_order?.id,
				lines: [input],
			});
			if (data[0]) setPreview({ key: JSON.stringify(input), result: data[0] });
		} catch (error) {
			toast.add({
				type: "error",
				title: getErrorMessage(error, "Không lấy được gợi ý lô"),
			});
		} finally {
			setPreviewing(false);
		}
	};

	return (
		<FormDialog
			open={open}
			onOpenChange={onOpenChange}
			form={form}
			title={line ? `Dòng ${line.line_no}` : "Thêm dòng xuất"}
			description={
				line
					? `Chỉ sửa được số lượng / đơn vị / ghi chú. Muốn đổi lô / vị trí: xoá dòng rồi thêm lại.${line.weighed_by ? " Dòng đã cân: đổi số lượng / đơn vị sẽ xoá số cân và xác nhận cân." : ""}`
					: "Bỏ trống lô / vị trí để hệ thống chọn theo FEFO (hết hạn trước xuất trước); một chỗ không đủ thì tách thành nhiều dòng."
			}
			submitLabel={line ? "Lưu" : "Thêm dòng"}
			className="sm:max-w-2xl"
		>
			{line ? (
				<div className="grid gap-4 sm:grid-cols-2">
					<Field>
						<FieldLabel>Hàng hoá</FieldLabel>
						<CodeNameBox name={line.item.name} code={line.item.code} />
					</Field>
					<Field>
						<FieldLabel>Lô / vị trí</FieldLabel>
						<CodeNameBox name={line.lot.lot_code} code={binPath(line.bin)} />
					</Field>
				</div>
			) : (
				<>
					{type === "PRODUCTION" && (
						<form.Field
							name="material_id"
							listeners={{
								onChange: ({ value }) => {
									const m = materialOf(value);
									if (!m) return;
									if (form.state.values.substitute) {
										form.setFieldValue("for_qty", null);
										if (Number(m.remaining_qty_base) > 0)
											form.setFieldValue(
												"qty",
												issueQtyOf(m.remaining_qty_base),
											);
										return;
									}
									form.setFieldValue("item", {
										...m.item,
										is_lot_managed: m.is_lot_managed,
									});
									form.setFieldValue("uom_id", "");
									form.setFieldValue("lot", null);
									form.setFieldValue("from", null);
									if (Number(m.remaining_qty_base) > 0)
										form.setFieldValue("qty", issueQtyOf(m.remaining_qty_base));
								},
							}}
						>
							{(field) => (
								<FormField
									field={field}
									label="Dòng định mức"
									description={
										orderError
											? getErrorMessage(
													orderError,
													"Không tải được định mức của lệnh — chọn hàng trực tiếp",
												)
											: "Bỏ trống: tự gắn khi lệnh chỉ có một dòng của hàng đó."
									}
								>
									<Select<string | null>
										value={field.state.value || null}
										onValueChange={(next) => field.handleChange(next ?? "")}
										items={materials.map((m) => ({
											value: m.id,
											label: <CodeName name={m.item.name} code={m.item.code} />,
										}))}
										disabled={materials.length === 0}
									>
										<SelectTrigger id={field.name} className={WRAP_SELECT}>
											<SelectValue placeholder="Chọn dòng định mức..." />
										</SelectTrigger>
										<SelectContent>
											{materials.map((m) => (
												<SelectItem key={m.id} value={m.id}>
													<span className="flex w-full items-baseline justify-between gap-4">
														<CodeName
															name={m.item.name}
															code={m.item.code}
															note={m.phase_code && `pha ${m.phase_code}`}
														/>
														<span className="shrink-0 text-xs text-muted-foreground">
															còn {formatNumber(m.remaining_qty_base)}{" "}
															{m.item.base_uom_code}
														</span>
													</span>
												</SelectItem>
											))}
										</SelectContent>
									</Select>
								</FormField>
							)}
						</form.Field>
					)}

					{order?.production_type === "COMPOUNDING" && (
						<form.Subscribe selector={(s) => s.values.material_id}>
							{(materialId) => {
								const material = materialOf(materialId);
								return material ? (
									<form.Field
										name="substitute"
										listeners={{
											onChange: ({ value }) => {
												form.setFieldValue("for_qty", null);
												form.setFieldValue(
													"item",
													value
														? null
														: {
																...material.item,
																is_lot_managed: material.is_lot_managed,
															},
												);
											},
										}}
									>
										{(field) => (
											<div className="flex items-center gap-2">
												<Switch
													id={field.name}
													checked={field.state.value}
													onCheckedChange={field.handleChange}
												/>
												<Label htmlFor={field.name} className="font-normal">
													Dùng nguyên liệu thay thế cho mẻ này
												</Label>
											</div>
										)}
									</form.Field>
								) : null;
							}}
						</form.Subscribe>
					)}

					{forOrder && (
						<form.Field
							name="sales_order_line_id"
							listeners={{
								onChange: ({ value }) => {
									const soLine = soLines.find((x) => x.id === value);
									if (!soLine) return;
									const { uom_id, qty } = deliveryUnit(
										soLine,
										remainingToDeliver(soLine, issue.lines),
									);
									form.setFieldValue("item", soLine.item);
									form.setFieldValue("uom_id", uom_id ?? "");
									if (Number(qty) > 0) form.setFieldValue("qty", qty);
								},
							}}
						>
							{(field) => (
								<FormField
									field={field}
									label="Dòng đơn bán"
									required
									description="Số còn phải giao đã trừ các dòng đang có trong phiếu này."
								>
									<Select<string | null>
										value={field.state.value || null}
										onValueChange={(next) => field.handleChange(next ?? "")}
										items={soLines.map((l) => ({
											value: l.id,
											label: (
												<CodeName
													name={l.item.name}
													code={l.item.code}
													note={`dòng ${l.line_no}`}
												/>
											),
										}))}
										disabled={soLines.length === 0}
									>
										<SelectTrigger
											id={field.name}
											className={WRAP_SELECT}
											aria-invalid={
												field.state.meta.errors.length > 0 || undefined
											}
										>
											<SelectValue placeholder="Chọn dòng của đơn..." />
										</SelectTrigger>
										<SelectContent>
											{soLines.map((l) => (
												<SelectItem key={l.id} value={l.id}>
													<span className="flex w-full items-baseline justify-between gap-4">
														<CodeName
															name={l.item.name}
															code={l.item.code}
															note={`dòng ${l.line_no}`}
														/>
														<span className="shrink-0 text-xs text-muted-foreground">
															còn{" "}
															{formatNumber(remainingToDeliver(l, issue.lines))}{" "}
															{l.item.base_uom_code}
														</span>
													</span>
												</SelectItem>
											))}
										</SelectContent>
									</Select>
								</FormField>
							)}
						</form.Field>
					)}

					<form.Subscribe selector={(s) => s.values.substitute}>
						{(substitute) => (
							<form.Field
								name="item"
								listeners={{
									onChange: () => {
										form.setFieldValue("uom_id", "");
										form.setFieldValue("lot", null);
										form.setFieldValue("from", null);
									},
								}}
							>
								{(field) => (
									<FormField
										field={field}
										label={substitute ? "Nguyên liệu thay thế" : "Hàng hoá"}
										required
									>
										<ItemCombobox
											id={field.name}
											value={field.state.value}
											onChange={(next) => {
												field.handleChange(next);
												if (!substitute) form.setFieldValue("material_id", "");
											}}
											filter={{ is_stock_tracked: true }}
											allowedTypes={substitute ? SUBSTITUTE_TYPES : undefined}
											isItemDisabled={
												substitute
													? (x) =>
															x.id === order?.item.id ||
															x.id ===
																materialOf(form.state.values.material_id)?.item
																	.id
													: undefined
											}
											disabled={forOrder}
											invalid={field.state.meta.errors.length > 0}
										/>
									</FormField>
								)}
							</form.Field>
						)}
					</form.Subscribe>
				</>
			)}

			<form.Subscribe selector={(s) => s.values.item?.id}>
				{(itemId) => (
					<div className="grid gap-4 sm:grid-cols-2">
						<form.Field name="qty">
							{(field) => (
								<TextFormField
									field={field}
									label="Số lượng"
									required
									inputMode="decimal"
								/>
							)}
						</form.Field>
						<form.Field name="uom_id">
							{(field) => (
								<FormField field={field} label="Đơn vị">
									<UnitSelect
										id={field.name}
										itemId={itemId}
										value={field.state.value}
										onChange={field.handleChange}
										current={
											line
												? { id: line.uom_id, code: line.uom_code }
												: undefined
										}
									/>
								</FormField>
							)}
						</form.Field>
					</div>
				)}
			</form.Subscribe>

			<form.Subscribe selector={(s) => s.values}>
				{(values) => {
					if (!values.substitute) return null;
					const target =
						line?.substitute?.for_item_name ??
						materialOf(values.material_id)?.item.name;
					return (
						<div className="space-y-4 rounded-2xl border p-4">
							<div className="grid gap-4 sm:grid-cols-2">
								<form.Field name="for_qty">
									{(field) => (
										<FormField
											field={field}
											label={`Thay cho bao nhiêu (${forUomCode(values) ?? "đơn vị chính"})`}
											required
											description={`Lượng ${target ?? "trong định mức"} được tính là đã xuất.`}
										>
											<DecimalInput
												id={field.name}
												value={forQtyOf(values)}
												onBlur={field.handleBlur}
												onValueChange={field.handleChange}
												aria-invalid={field.state.meta.errors.length > 0}
											/>
										</FormField>
									)}
								</form.Field>
								<form.Field name="substitute_reason">
									{(field) => (
										<TextareaFormField
											field={field}
											label="Lý do thay thế"
											required
											rows={2}
											maxLength={500}
										/>
									)}
								</form.Field>
							</div>
							<WarningBox>
								{line
									? "Sửa số lượng, lượng được thay hoặc lý do thì phải cho dùng thay thế lại."
									: "Thêm dòng được, nhưng người có quyền duyệt công thức phải bấm “Cho dùng thay thế” thì phiếu mới ghi sổ được. Công thức gốc không đổi."}
							</WarningBox>
						</div>
					);
				}}
			</form.Subscribe>

			{!line && (
				<form.Subscribe
					selector={(s) =>
						[
							s.values.item,
							s.values.lot,
							s.values.from,
							s.values.location,
						] as const
					}
				>
					{([item, lot, from, location]) => (
						<>
							<form.Field
								name="location"
								listeners={{ onChange: ({ value }) => keepLotIn(value) }}
							>
								{(field) => (
									<FormField
										field={field}
										label="Kho xuất"
										description="Chỉ lấy lô và vị trí trong kho này. Bỏ trống: mọi kho."
									>
										<LocationCombobox
											id={field.name}
											value={field.state.value}
											onChange={field.handleChange}
											usableOnly
											clearable
										/>
									</FormField>
								)}
							</form.Field>
							<div className="grid gap-4 sm:grid-cols-2">
								<form.Field
									name="lot"
									listeners={{
										onChange: () => form.setFieldValue("from", null),
									}}
								>
									{(field) => (
										<FormField
											field={field}
											label="Lô"
											required={!!item?.is_lot_managed}
											description={
												item?.is_lot_managed
													? "Hàng quản lý theo lô: phải chọn lô."
													: "Bỏ trống: chọn theo FEFO."
											}
										>
											<div className="flex gap-2">
												<LotCombobox
													id={field.name}
													className="min-w-0 flex-1"
													value={field.state.value}
													onChange={field.handleChange}
													filter={{
														item_id: item?.id,
														location_id: location?.id,
														has_stock: true,
													}}
													{...lotRules}
													hideItem
													disabled={!item}
													clearable
													placeholder={
														item ? undefined : "Chọn hàng / quét nhãn"
													}
													invalid={field.state.meta.errors.length > 0}
												/>
												<ScanFieldButton
													accept={["PACKAGE", "LOT", "BIN"]}
													title="Quét nhãn thùng / lô / vị trí"
													onResult={applyScan}
												/>
											</div>
										</FormField>
									)}
								</form.Field>
								<form.Field name="from">
									{(field) => (
										<FormField
											field={field}
											label="Vị trí"
											description={
												lot && from?.qty_base !== undefined
													? `Đang có ${formatNumber(from.qty_base)} ${lot.item.base_uom_code}.`
													: "Bỏ trống: chọn vị trí theo FEFO."
											}
										>
											<LotBinSelect
												id={field.name}
												lotId={lot?.id}
												locationId={location?.id}
												value={field.state.value}
												onChange={field.handleChange}
												allowedTypes={strict ? ["PRESERVATION"] : undefined}
												hideQty
												placeholder="Tự chọn vị trí"
											/>
										</FormField>
									)}
								</form.Field>
							</div>

							{type === "PRODUCTION" && lot && needsExpiredUse(lot) && (
								<WarningBox>
									Lô {lot.lot_code} đã hết hạn hoặc đang chờ đánh giá lại. Thêm
									dòng được, nhưng phải có người được phép bấm “Cho dùng lô hết
									hạn” kèm lý do thì phiếu mới ghi sổ được.
								</WarningBox>
							)}

							<form.Subscribe selector={(s) => s.values}>
								{(values) => {
									const input = toLineInput(values);
									const current =
										preview && input && preview.key === JSON.stringify(input)
											? preview.result
											: null;
									return (
										<div className="space-y-3">
											<Button
												type="button"
												variant="outline"
												size="sm"
												disabled={!input || previewing}
												onClick={runPreview}
											>
												{previewing ? <Spinner /> : <SparklesIcon />}
												Gợi ý lô
											</Button>
											{current && <PickPreview suggestion={current} />}
											{current &&
												type === "PRODUCTION" &&
												mode === "BASIC" &&
												item &&
												!lot &&
												Number(current.short_qty_base ?? 0) > 0 && (
													<ExpiredLots
														itemId={item.id}
														locationId={location?.id}
														onPick={(next) => form.setFieldValue("lot", next)}
													/>
												)}
										</div>
									);
								}}
							</form.Subscribe>
						</>
					)}
				</form.Subscribe>
			)}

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
