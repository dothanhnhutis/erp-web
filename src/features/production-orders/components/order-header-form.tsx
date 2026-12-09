import { useForm } from "@tanstack/react-form";
import { useNavigate } from "@tanstack/react-router";
import { PencilIcon } from "lucide-react";
import { useState } from "react";
import * as z from "zod";
import type {
	ProductionOrderDetail,
	UpdateProductionOrderInput,
} from "#/api/production-order-api";
import { CardForm } from "#/components/common/card-form";
import {
	FormField,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { InfoCard } from "#/components/common/info-list";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { FieldGroup } from "#/components/ui/field";
import { Spinner } from "#/components/ui/spinner";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import {
	BomCombobox,
	type BomOption,
} from "#/features/boms/components/bom-combobox";
import { outputItemTypes } from "#/features/boms/constants";
import {
	ItemCombobox,
	type ItemOption,
} from "#/features/items/components/item-combobox";
import { UnitSelect } from "#/features/items/components/unit-select";
import { MarketLotCodeDialog } from "#/features/market-lots/components/market-lot-code-dialog";
import {
	lotCodeError,
	marketLotCodeError,
} from "#/features/stock-docs/constants";
import { applyServerErrors } from "#/lib/form-errors";
import { formatDate, formatNumber, todayVN } from "#/lib/format";
import {
	decimalSchema,
	normalizeDecimal,
	optionalTextSchema,
	sameDecimal,
} from "#/lib/master-data";
import { ORDER_QTY_LIMIT, ORDER_QTY_MESSAGE } from "../constants";
import { useCreateOrder, useOrderMutations } from "../hooks";

/** Hàng ra được của lệnh: mọi loại hàng ra của pha chế / chiết rót */
const OUTPUT_TYPES = [
	...new Set([...outputItemTypes.COMPOUNDING, ...outputItemTypes.PACKAGING]),
];

/** `currentBatch`: số lô đang lưu (dạng hệ thống cấp vẫn hợp lệ nếu không đổi) */
const buildSchema = (currentBatch?: string) =>
	z
		.object({
			item: z
				.custom<ItemOption | null>()
				.refine((v) => !!v, "Vui lòng chọn hàng ra"),
			bom: z.custom<BomOption | null>(),
			batch_no: z.string().superRefine((v, ctx) => {
				if (v.trim().toUpperCase() === currentBatch) return;
				const message = lotCodeError(v);
				if (message) ctx.addIssue({ code: "custom", message });
			}),
			market_lot_code: z.string().superRefine((v, ctx) => {
				const message = marketLotCodeError(v);
				if (message) ctx.addIssue({ code: "custom", message });
			}),
			planned_qty: decimalSchema(ORDER_QTY_LIMIT, ORDER_QTY_MESSAGE),
			uom_id: z.string().min(1, "Vui lòng chọn đơn vị"),
			planned_start: z.iso.date("Vui lòng chọn ngày bắt đầu"),
			planned_end: z.iso.date("Vui lòng chọn ngày kết thúc"),
			notes: optionalTextSchema(2000, "Ghi chú"),
		})
		.refine((v) => v.planned_end >= v.planned_start, {
			path: ["planned_end"],
			message: "Ngày kết thúc không được trước ngày bắt đầu",
		});

/**
 * Phần đầu lệnh sản xuất. Không có `order` = tạo nháp (theo hàng → BE lấy công thức đang dùng tại
 * ngày bắt đầu, hoặc chọn đích danh một bản). Chỉ lệnh nháp sửa được; không đổi được hàng ra.
 */
export function OrderHeaderForm({
	order,
	initialBom,
}: {
	order?: ProductionOrderDetail;
	/** Tạo từ trang công thức (`?bom_id=`) */
	initialBom?: BomOption & { item: ItemOption };
}) {
	const navigate = useNavigate();
	const canSave = usePermission(
		order ? "PRODUCTION_ORDER_UPDATE" : "PRODUCTION_ORDER_CREATE",
	);
	const create = useCreateOrder();
	const { update } = useOrderMutations(order?.id ?? "");
	const editable = canSave && (!order || order.status === "DRAFT");
	/** Đã phát / đang sản xuất: chỉ sửa được số lô thị trường */
	const marketLotEditable =
		canSave &&
		!!order &&
		(order.status === "RELEASED" || order.status === "IN_PROGRESS");
	const [marketLotOpen, setMarketLotOpen] = useState(false);

	const form = useForm({
		defaultValues: {
			item: (order?.item ?? initialBom?.item ?? null) as ItemOption | null,
			bom: (order
				? {
						id: order.bom_id,
						version: order.bom_version,
						effective_from: "",
						effective_to: null,
					}
				: (initialBom ?? null)) as BomOption | null,
			batch_no: order?.batch_no ?? "",
			market_lot_code: order?.market_lot_code ?? "",
			planned_qty: order?.planned_qty ?? "",
			uom_id: order?.uom_id ?? "",
			planned_start: order?.planned_start ?? todayVN(),
			planned_end: order?.planned_end ?? todayVN(),
			notes: order?.notes ?? "",
		},
		validators: { onSubmit: buildSchema(order?.batch_no) },
		onSubmit: async ({ value }) => {
			const batchNo = value.batch_no.trim().toUpperCase();
			const marketLot = value.market_lot_code.trim().toUpperCase();
			const notes = value.notes.trim();
			try {
				if (!order) {
					const { data } = await create.mutateAsync({
						...(value.bom
							? { bom_id: value.bom.id }
							: { item_id: (value.item as ItemOption).id }),
						batch_no: batchNo || undefined,
						market_lot_code: marketLot || undefined,
						planned_qty: normalizeDecimal(value.planned_qty),
						uom_id: value.uom_id || undefined,
						planned_start: value.planned_start,
						planned_end: value.planned_end,
						notes: notes || null,
					});
					toast.add({
						type: "success",
						title: `Đã tạo lệnh ${data.order_number}`,
						description: `Công thức v${data.bom_version}, lô ra ${data.batch_no}. Kiểm tra rồi phát lệnh.`,
					});
					await navigate({
						to: "/production-orders/$orderId",
						params: { orderId: data.id },
						replace: true,
					});
					return;
				}
				const patch: UpdateProductionOrderInput = {};
				if (value.bom && value.bom.id !== order.bom_id)
					patch.bom_id = value.bom.id;
				if (batchNo && batchNo !== order.batch_no) patch.batch_no = batchNo;
				if (marketLot !== (order.market_lot_code ?? ""))
					patch.market_lot_code = marketLot;
				if (!sameDecimal(value.planned_qty, order.planned_qty))
					patch.planned_qty = normalizeDecimal(value.planned_qty);
				if (value.uom_id !== order.uom_id) patch.uom_id = value.uom_id;
				if (value.planned_start !== order.planned_start)
					patch.planned_start = value.planned_start;
				if (value.planned_end !== order.planned_end)
					patch.planned_end = value.planned_end;
				if (notes !== (order.notes ?? "")) patch.notes = notes;
				if (Object.keys(patch).length === 0) return;
				await update.mutateAsync(patch);
				toast.add({ type: "success", title: "Đã cập nhật lệnh" });
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	// Không sửa được (đã ghi sổ / đã huỷ / không có quyền): xem gọn, không hiện form khoá
	if (order && !editable)
		return (
			<>
				<InfoCard
					title="Thông tin lệnh"
					items={[
						{
							label: "Hàng ra",
							value: `${order.item.code} — ${order.item.name}`,
						},
						{ label: "Công thức", value: `v${order.bom_version}` },
						{ label: "Số lô ra", value: order.batch_no },
						{
							label: "Số lô thị trường",
							value: marketLotEditable ? (
								<span className="inline-flex items-center gap-1">
									{order.market_lot_code ?? "—"}
									<Button
										variant="ghost"
										size="icon-xs"
										aria-label="Sửa số lô thị trường"
										title="Sửa số lô thị trường"
										onClick={() => setMarketLotOpen(true)}
									>
										<PencilIcon />
									</Button>
								</span>
							) : (
								order.market_lot_code
							),
						},
						{
							label: "Lượng sản xuất",
							value: `${formatNumber(order.planned_qty)} ${order.uom_code}`,
						},
						{
							label: "Bắt đầu kế hoạch",
							value: formatDate(order.planned_start),
						},
						{
							label: "Kết thúc kế hoạch",
							value: formatDate(order.planned_end),
						},
						{ label: "Ghi chú", value: order.notes, wide: true },
					]}
				/>
				{marketLotEditable && (
					<MarketLotCodeDialog
						open={marketLotOpen}
						onOpenChange={setMarketLotOpen}
						title={`Số lô thị trường — lệnh ${order.order_number}`}
						description="Chép sang lô ra khi hoàn thành. Nhiều mẻ (lệnh) có thể dùng chung một số."
						current={order.market_lot_code}
						onSave={(code) =>
							update.mutateAsync({ market_lot_code: code ?? "" })
						}
					/>
				)}
			</>
		);

	return (
		<Card>
			<CardHeader>
				<CardTitle>Thông tin lệnh</CardTitle>
				<CardDescription>
					Lượng sản xuất theo đơn vị đã chọn. Định mức nguyên vật liệu được chụp
					từ công thức khi phát lệnh.
				</CardDescription>
			</CardHeader>
			<CardForm onSubmit={() => form.handleSubmit()}>
				<CardContent>
					<FieldGroup>
						<div className="grid gap-4 sm:grid-cols-2">
							<form.Field
								name="item"
								listeners={{
									onChange: () => {
										form.setFieldValue("bom", null);
										form.setFieldValue("uom_id", "");
									},
								}}
							>
								{(field) => (
									<FormField
										field={field}
										label="Hàng ra"
										required
										description={
											order
												? "Không đổi được hàng ra của lệnh."
												: "Bán thành phẩm hoặc thành phẩm có công thức đang dùng."
										}
									>
										<ItemCombobox
											id={field.name}
											value={field.state.value}
											onChange={field.handleChange}
											allowedTypes={OUTPUT_TYPES}
											disabled={!!order || !editable}
											invalid={field.state.meta.errors.length > 0}
										/>
									</FormField>
								)}
							</form.Field>
							<form.Subscribe selector={(s) => s.values.item?.id}>
								{(itemId) => (
									<form.Field name="bom">
										{(field) => (
											<FormField
												field={field}
												label="Công thức"
												description="Bỏ trống: công thức đang dùng có hiệu lực tại ngày bắt đầu."
											>
												<BomCombobox
													id={field.name}
													itemId={itemId}
													value={field.state.value}
													onChange={field.handleChange}
													clearable={!order}
													disabled={!editable}
													invalid={field.state.meta.errors.length > 0}
												/>
											</FormField>
										)}
									</form.Field>
								)}
							</form.Subscribe>
						</div>
						<div className="grid gap-4 sm:grid-cols-3">
							<form.Field name="planned_qty">
								{(field) => (
									<TextFormField
										field={field}
										label="Lượng sản xuất"
										required
										inputMode="decimal"
										disabled={!editable}
									/>
								)}
							</form.Field>
							<form.Subscribe selector={(s) => s.values.item?.id}>
								{(itemId) => (
									<form.Field name="uom_id">
										{(field) => (
											<FormField field={field} label="Đơn vị" required>
												<UnitSelect
													id={field.name}
													itemId={itemId}
													value={field.state.value}
													onChange={field.handleChange}
													current={
														order
															? { id: order.uom_id, code: order.uom_code }
															: undefined
													}
													invalid={field.state.meta.errors.length > 0}
												/>
											</FormField>
										)}
									</form.Field>
								)}
							</form.Subscribe>
							<form.Field name="batch_no">
								{(field) => (
									<TextFormField
										field={field}
										label="Số lô ra"
										maxLength={50}
										normalize={(v) => v.toUpperCase()}
										disabled={!editable}
										description={
											order ? undefined : "Bỏ trống: hệ thống cấp LOTyymm-nnnn."
										}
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
										normalize={(v) => v.toUpperCase()}
										disabled={!editable}
										description="In trên bao bì; nhiều mẻ dùng chung được. Sửa được tới khi hoàn thành."
									/>
								)}
							</form.Field>
							<form.Field name="planned_start">
								{(field) => (
									<TextFormField
										field={field}
										label="Bắt đầu kế hoạch"
										type="date"
										required
										disabled={!editable}
									/>
								)}
							</form.Field>
							<form.Field name="planned_end">
								{(field) => (
									<TextFormField
										field={field}
										label="Kết thúc kế hoạch"
										type="date"
										required
										disabled={!editable}
									/>
								)}
							</form.Field>
						</div>
						<form.Field name="notes">
							{(field) => (
								<TextareaFormField
									field={field}
									label="Ghi chú"
									maxLength={2000}
									rows={2}
									disabled={!editable}
								/>
							)}
						</form.Field>
					</FieldGroup>
				</CardContent>
				{editable && (
					<CardFooter className="justify-end gap-2">
						<form.Subscribe
							selector={(s) => [s.isDirty, s.isSubmitting] as const}
						>
							{([isDirty, isSubmitting]) => (
								<>
									{order && (
										<Button
											type="button"
											variant="outline"
											disabled={!isDirty || isSubmitting}
											onClick={() => form.reset()}
										>
											Hoàn tác
										</Button>
									)}
									<Button
										type="submit"
										disabled={(!!order && !isDirty) || isSubmitting}
									>
										{isSubmitting && <Spinner />}
										{order ? "Lưu thay đổi" : "Tạo lệnh nháp"}
									</Button>
								</>
							)}
						</form.Subscribe>
					</CardFooter>
				)}
			</CardForm>
		</Card>
	);
}
