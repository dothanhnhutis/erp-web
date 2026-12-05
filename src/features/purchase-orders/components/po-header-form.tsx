import { useForm } from "@tanstack/react-form";
import { useNavigate } from "@tanstack/react-router";
import * as z from "zod";
import type {
	PurchaseOrderDetail,
	UpdatePurchaseOrderInput,
} from "#/api/purchase-order-api";
import type { Currency } from "#/api/types";
import type { VendorRef } from "#/api/vendor-api";
import { CardForm } from "#/components/common/card-form";
import {
	SelectFormField,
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
import {
	Field,
	FieldDescription,
	FieldError,
	FieldGroup,
	FieldLabel,
} from "#/components/ui/field";
import { Spinner } from "#/components/ui/spinner";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { VendorCombobox } from "#/features/vendors/components/vendor-combobox";
import { applyServerErrors, toFieldErrors } from "#/lib/form-errors";
import { formatDate, formatMoney, formatNumber, todayVN } from "#/lib/format";
import {
	isValidDecimal,
	normalizeDecimal,
	optionalDecimalSchema,
	optionalTextSchema,
	sameDecimal,
	toOptionalDecimal,
} from "#/lib/master-data";
import {
	currencyOptions,
	isOpenPo,
	MONEY_LIMIT,
	RATE_LIMIT,
} from "../constants";
import { useCreatePo, usePoMutations } from "../hooks";

const moneyMessage = (label: string) =>
	`${label} phải từ 0 trở lên, tối đa 13 chữ số phần nguyên và 2 chữ số thập phân`;

const schema = z
	.object({
		vendor: z
			.custom<VendorRef | null>()
			.refine((v) => !!v, "Vui lòng chọn nhà cung cấp"),
		order_date: z.string().min(1, "Vui lòng chọn ngày đặt hàng"),
		expected_delivery_date: z.string(),
		currency: z.string(),
		exchange_rate: z.string(),
		shipping_fee: optionalDecimalSchema(
			MONEY_LIMIT,
			moneyMessage("Phí vận chuyển"),
		),
		discount_amount: optionalDecimalSchema(
			MONEY_LIMIT,
			moneyMessage("Chiết khấu"),
		),
		notes: optionalTextSchema(2000, "Ghi chú"),
	})
	.superRefine((v, ctx) => {
		if (v.currency === "USD") {
			const rate = normalizeDecimal(v.exchange_rate);
			if (!rate || !isValidDecimal(rate, RATE_LIMIT))
				ctx.addIssue({
					code: "custom",
					path: ["exchange_rate"],
					message: rate
						? "Tỉ giá phải lớn hơn 0, tối đa 9 chữ số phần nguyên và 6 chữ số thập phân"
						: "Vui lòng nhập tỉ giá cho phiếu USD",
				});
		}
		if (v.expected_delivery_date && v.expected_delivery_date < v.order_date)
			ctx.addIssue({
				code: "custom",
				path: ["expected_delivery_date"],
				message: "Ngày giao dự kiến không được trước ngày đặt hàng",
			});
	});

/**
 * Phần đầu phiếu mua hàng. Không có `po` = tạo phiếu nháp (dòng hàng thêm ở trang chi tiết).
 * Nháp: sửa mọi trường. Đã xác nhận / nhận một phần: chỉ ngày giao dự kiến và ghi chú.
 */
export function PoHeaderForm({ po }: { po?: PurchaseOrderDetail }) {
	const navigate = useNavigate();
	const canSave = usePermission(
		po ? "PURCHASE_ORDER_UPDATE" : "PURCHASE_ORDER_CREATE",
	);
	const create = useCreatePo();
	const { update } = usePoMutations(po?.id ?? "");

	const isDraft = !po || po.status === "DRAFT";
	const editable = canSave && (isDraft || isOpenPo(po.status));
	// Trường chỉ sửa được khi phiếu còn nháp
	const draftOnly = !canSave || !isDraft;

	const form = useForm({
		defaultValues: {
			vendor: (po?.vendor ?? null) as VendorRef | null,
			order_date: po?.order_date ?? todayVN(),
			expected_delivery_date: po?.expected_delivery_date ?? "",
			currency: (po?.currency ?? "VND") as string,
			exchange_rate: po && po.currency === "USD" ? po.exchange_rate : "",
			shipping_fee:
				po && !sameDecimal(po.shipping_fee, "0") ? po.shipping_fee : "",
			discount_amount:
				po && !sameDecimal(po.discount_amount, "0") ? po.discount_amount : "",
			notes: po?.notes ?? "",
		},
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			const currency = value.currency as Currency;
			const rate =
				currency === "USD" ? normalizeDecimal(value.exchange_rate) : undefined;
			const notes = value.notes.trim();
			try {
				if (!po) {
					const { data } = await create.mutateAsync({
						vendor_id: (value.vendor as VendorRef).id,
						order_date: value.order_date,
						expected_delivery_date: value.expected_delivery_date || undefined,
						currency,
						exchange_rate: rate,
						shipping_fee: toOptionalDecimal(value.shipping_fee),
						discount_amount: toOptionalDecimal(value.discount_amount),
						notes: notes || undefined,
					});
					toast.add({
						type: "success",
						title: `Đã tạo phiếu ${data.po_number}`,
						description: "Thêm các dòng hàng rồi xác nhận phiếu.",
					});
					await navigate({
						to: "/purchase-orders/$poId",
						params: { poId: data.id },
						replace: true,
					});
					return;
				}

				const patch: UpdatePurchaseOrderInput = {};
				if (
					(value.expected_delivery_date || null) !== po.expected_delivery_date
				)
					patch.expected_delivery_date = value.expected_delivery_date || null;
				if (notes !== (po.notes ?? "")) patch.notes = notes;
				if (isDraft) {
					const vendorId = (value.vendor as VendorRef).id;
					if (vendorId !== po.vendor.id) patch.vendor_id = vendorId;
					if (value.order_date !== po.order_date)
						patch.order_date = value.order_date;
					if (currency !== po.currency) patch.currency = currency;
					// Đổi sang USD phải kèm tỉ giá; VND thì BE tự đặt về 1
					if (
						rate &&
						(currency !== po.currency || !sameDecimal(rate, po.exchange_rate))
					) {
						patch.currency = currency;
						patch.exchange_rate = rate;
					}
					const fee = toOptionalDecimal(value.shipping_fee) ?? "0";
					if (!sameDecimal(fee, po.shipping_fee)) patch.shipping_fee = fee;
					const discount = toOptionalDecimal(value.discount_amount) ?? "0";
					if (!sameDecimal(discount, po.discount_amount))
						patch.discount_amount = discount;
				}
				if (Object.keys(patch).length === 0) return;

				await update.mutateAsync(patch);
				toast.add({ type: "success", title: "Đã cập nhật phiếu" });
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	// Không sửa được (đã ghi sổ / đã huỷ / không có quyền): xem gọn, không hiện form khoá
	if (po && !editable)
		return (
			<InfoCard
				title="Thông tin phiếu"
				items={[
					{
						label: "Nhà cung cấp",
						value: `${po.vendor.code} — ${po.vendor.name}`,
					},
					{ label: "Ngày đặt hàng", value: formatDate(po.order_date) },
					{
						label: "Ngày giao dự kiến",
						value: formatDate(po.expected_delivery_date),
					},
					{ label: "Loại tiền", value: po.currency },
					po.currency !== "VND" && {
						label: "Tỉ giá",
						value: formatNumber(po.exchange_rate),
					},
					{
						label: "Phí vận chuyển",
						value: formatMoney(po.shipping_fee, po.currency),
					},
					{
						label: "Chiết khấu",
						value: formatMoney(po.discount_amount, po.currency),
					},
					{ label: "Ghi chú", value: po.notes, wide: true },
				]}
			/>
		);

	return (
		<Card>
			<CardHeader>
				<CardTitle>Thông tin phiếu</CardTitle>
				{po && isOpenPo(po.status) && (
					<CardDescription>
						Phiếu đã xác nhận: chỉ sửa được ngày giao dự kiến và ghi chú.
					</CardDescription>
				)}
			</CardHeader>
			<CardForm onSubmit={() => form.handleSubmit()}>
				<CardContent>
					<FieldGroup>
						<form.Field name="vendor">
							{(field) => (
								<Field data-invalid={field.state.meta.errors.length > 0}>
									<FieldLabel htmlFor={field.name}>
										Nhà cung cấp<span className="text-destructive">*</span>
									</FieldLabel>
									<VendorCombobox
										id={field.name}
										value={field.state.value}
										onChange={field.handleChange}
										invalid={field.state.meta.errors.length > 0}
										disabled={draftOnly}
									/>
									{po && isDraft && po.lines.length > 0 && !draftOnly && (
										<FieldDescription>
											Đổi NCC: các dòng hiện có phải nằm trong danh sách hàng
											của NCC mới.
										</FieldDescription>
									)}
									<FieldError errors={toFieldErrors(field.state.meta.errors)} />
								</Field>
							)}
						</form.Field>
						<div className="grid gap-4 sm:grid-cols-2">
							<form.Field name="order_date">
								{(field) => (
									<TextFormField
										field={field}
										label="Ngày đặt hàng"
										type="date"
										required
										disabled={draftOnly}
									/>
								)}
							</form.Field>
							<form.Field name="expected_delivery_date">
								{(field) => (
									<TextFormField
										field={field}
										label="Ngày giao dự kiến"
										type="date"
										disabled={!editable}
									/>
								)}
							</form.Field>
						</div>
						<div className="grid gap-4 sm:grid-cols-2">
							<form.Field name="currency">
								{(field) => (
									<SelectFormField
										field={field}
										label="Loại tiền"
										options={currencyOptions}
										disabled={draftOnly}
									/>
								)}
							</form.Field>
							<form.Subscribe selector={(s) => s.values.currency}>
								{(currency) =>
									currency === "USD" && (
										<form.Field name="exchange_rate">
											{(field) => (
												<TextFormField
													field={field}
													label="Tỉ giá"
													required
													inputMode="decimal"
													placeholder="VD: 25400"
													suffix="VND / USD"
													disabled={draftOnly}
												/>
											)}
										</form.Field>
									)
								}
							</form.Subscribe>
						</div>
						<form.Subscribe selector={(s) => s.values.currency}>
							{(currency) => (
								<div className="grid gap-4 sm:grid-cols-2">
									<form.Field name="shipping_fee">
										{(field) => (
											<TextFormField
												field={field}
												label="Phí vận chuyển"
												inputMode="decimal"
												placeholder="0"
												suffix={currency}
												disabled={draftOnly}
											/>
										)}
									</form.Field>
									<form.Field name="discount_amount">
										{(field) => (
											<TextFormField
												field={field}
												label="Chiết khấu"
												description="Trừ vào tổng tiền phiếu."
												inputMode="decimal"
												placeholder="0"
												suffix={currency}
												disabled={draftOnly}
											/>
										)}
									</form.Field>
								</div>
							)}
						</form.Subscribe>
						<form.Field name="notes">
							{(field) => (
								<TextareaFormField
									field={field}
									label="Ghi chú"
									maxLength={2000}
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
									{po && (
										<Button
											variant="outline"
											disabled={!isDirty || isSubmitting}
											onClick={() => form.reset()}
										>
											Hoàn tác
										</Button>
									)}
									<Button
										type="submit"
										disabled={(!!po && !isDirty) || isSubmitting}
									>
										{isSubmitting && <Spinner />}
										{po ? "Lưu thay đổi" : "Tạo phiếu nháp"}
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
