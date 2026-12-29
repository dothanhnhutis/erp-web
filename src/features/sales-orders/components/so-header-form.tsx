import { useForm } from "@tanstack/react-form";
import { useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import * as z from "zod";
import type { CustomerRef } from "#/api/customer-api";
import type {
	SalesOrderDetail,
	UpdateSalesOrderInput,
} from "#/api/sales-order-api";
import type { Currency } from "#/api/types";
import { CardForm } from "#/components/common/card-form";
import { CodeName } from "#/components/common/code-name";
import {
	FormField,
	SelectFormField,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { InfoCard } from "#/components/common/info-list";
import { OutdatedNotice } from "#/components/common/outdated-notice";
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
import { CustomerCombobox } from "#/features/customers/components/customer-combobox";
import { ShipAddressSelect } from "#/features/customers/components/ship-address-select";
import { useLoadShipInfo } from "#/features/customers/hooks";
import type { ShipInfo } from "#/features/customers/ship-info";
import {
	currencyOptions,
	MONEY_LIMIT,
	RATE_LIMIT,
} from "#/features/purchase-orders/constants";
import { useDocBase, useDocSync } from "#/hooks/use-doc-sync";
import { applyServerErrors } from "#/lib/form-errors";
import { formatDate, formatMoney, formatNumber, todayVN } from "#/lib/format";
import {
	isValidDecimal,
	normalizeDecimal,
	optionalDecimalSchema,
	optionalTextSchema,
	sameDecimal,
	toOptionalDecimal,
} from "#/lib/master-data";
import { isOpenSo } from "../constants";
import { useCreateSo, useSoMutations } from "../hooks";

const moneyMessage = (label: string) =>
	`${label} phải từ 0 trở lên, tối đa 13 chữ số phần nguyên và 2 chữ số thập phân`;

const schema = z
	.object({
		customer: z
			.custom<CustomerRef | null>()
			.refine((v) => !!v, "Vui lòng chọn khách hàng"),
		customer_po_no: optionalTextSchema(100, "Số đơn của khách"),
		order_date: z.string().min(1, "Vui lòng chọn ngày đặt hàng"),
		expected_delivery_date: z.string(),
		ship_address: optionalTextSchema(500, "Địa chỉ giao"),
		ship_contact: optionalTextSchema(255, "Người nhận"),
		ship_phone: optionalTextSchema(50, "Số điện thoại"),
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
						: "Vui lòng nhập tỉ giá cho đơn USD",
				});
		}
		if (v.expected_delivery_date && v.expected_delivery_date < v.order_date)
			ctx.addIssue({
				code: "custom",
				path: ["expected_delivery_date"],
				message: "Ngày giao dự kiến không được trước ngày đặt hàng",
			});
	});

const toValues = (so: SalesOrderDetail | undefined) => ({
	customer: (so?.customer ?? null) as CustomerRef | null,
	customer_po_no: so?.customer_po_no ?? "",
	order_date: so?.order_date ?? todayVN(),
	expected_delivery_date: so?.expected_delivery_date ?? "",
	ship_address: so?.ship_address ?? "",
	ship_contact: so?.ship_contact ?? "",
	ship_phone: so?.ship_phone ?? "",
	currency: (so?.currency ?? "VND") as string,
	exchange_rate: so?.currency === "USD" ? so.exchange_rate : "",
	shipping_fee: so && !sameDecimal(so.shipping_fee, "0") ? so.shipping_fee : "",
	discount_amount:
		so && !sameDecimal(so.discount_amount, "0") ? so.discount_amount : "",
	notes: so?.notes ?? "",
});

type Values = ReturnType<typeof toValues>;

const TEXT_FIELDS = [
	"customer_po_no",
	"ship_address",
	"ship_contact",
	"ship_phone",
] as const;

function toPatch(value: Values, so: SalesOrderDetail): UpdateSalesOrderInput {
	const patch: UpdateSalesOrderInput = {};
	if ((value.expected_delivery_date || null) !== so.expected_delivery_date)
		patch.expected_delivery_date = value.expected_delivery_date || null;
	const notes = value.notes.trim();
	if (notes !== (so.notes ?? "")) patch.notes = notes;
	if (so.status !== "DRAFT") return patch;

	if (value.customer && value.customer.id !== so.customer.id)
		patch.customer_id = value.customer.id;
	for (const key of TEXT_FIELDS) {
		const text = value[key].trim();
		if (text !== (so[key] ?? "")) patch[key] = text;
	}
	if (value.order_date !== so.order_date) patch.order_date = value.order_date;
	const currency = value.currency as Currency;
	if (currency !== so.currency) patch.currency = currency;
	if (currency === "USD") {
		const rate = normalizeDecimal(value.exchange_rate);
		if (currency !== so.currency || !sameDecimal(rate, so.exchange_rate)) {
			patch.currency = currency;
			patch.exchange_rate = rate;
		}
	}
	const fee = toOptionalDecimal(value.shipping_fee) ?? "0";
	if (!sameDecimal(fee, so.shipping_fee)) patch.shipping_fee = fee;
	const discount = toOptionalDecimal(value.discount_amount) ?? "0";
	if (!sameDecimal(discount, so.discount_amount))
		patch.discount_amount = discount;
	return patch;
}

export function SoHeaderForm({
	so,
	onDirtyChange,
}: {
	so?: SalesOrderDetail;
	onDirtyChange?: (dirty: boolean) => void;
}) {
	const navigate = useNavigate();
	const canSave = usePermission(
		so ? "SALES_ORDER_UPDATE" : "SALES_ORDER_CREATE",
	);
	const canViewCustomers = usePermission("CUSTOMER_VIEW");
	const loadShipInfo = useLoadShipInfo();
	const create = useCreateSo();
	const { update } = useSoMutations(so?.id ?? "");

	const isDraft = !so || so.status === "DRAFT";
	const editable = canSave && (isDraft || isOpenSo(so.status));
	const draftOnly = !canSave || !isDraft;

	const doc = useDocBase(so, toValues);
	const { base } = doc;

	const form = useForm({
		defaultValues: base.values,
		validators: { onSubmit: schema },
		onSubmit: async ({ value, formApi }) => {
			try {
				if (!base.doc) {
					const currency = value.currency as Currency;
					const { data } = await create.mutateAsync({
						customer_id: (value.customer as CustomerRef).id,
						customer_po_no: value.customer_po_no.trim() || undefined,
						order_date: value.order_date,
						expected_delivery_date: value.expected_delivery_date || undefined,
						ship_address: value.ship_address.trim() || undefined,
						ship_contact: value.ship_contact.trim() || undefined,
						ship_phone: value.ship_phone.trim() || undefined,
						currency,
						exchange_rate:
							currency === "USD"
								? normalizeDecimal(value.exchange_rate)
								: undefined,
						shipping_fee: toOptionalDecimal(value.shipping_fee),
						discount_amount: toOptionalDecimal(value.discount_amount),
						notes: value.notes.trim() || undefined,
					});
					toast.add({
						type: "success",
						title: `Đã tạo đơn ${data.so_number}`,
						description: "Thêm các dòng hàng rồi xác nhận đơn.",
					});
					await navigate({
						to: "/sales-orders/$soId",
						params: { soId: data.id },
						replace: true,
					});
					return;
				}
				const input = toPatch(value, base.doc);
				if (Object.keys(input).length === 0) {
					formApi.reset(doc.rebase(base.doc));
					return;
				}
				const { data } = await update.mutateAsync({
					revision: base.doc.revision,
					input,
				});
				formApi.reset(doc.rebase(data));
				toast.add({ type: "success", title: "Đã cập nhật đơn" });
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	const { isDirty, outdated, loadLatest } = useDocSync(form, so, doc);
	useEffect(() => onDirtyChange?.(isDirty), [isDirty, onDirtyChange]);

	const setShipInfo = (info: ShipInfo) => {
		form.setFieldValue("ship_address", info.ship_address);
		form.setFieldValue("ship_contact", info.ship_contact);
		form.setFieldValue("ship_phone", info.ship_phone);
	};

	const pickCustomer = async (customer: CustomerRef) => {
		const info = await loadShipInfo(customer);
		if (form.state.values.customer?.id === customer.id) setShipInfo(info);
	};

	if (so && !editable)
		return (
			<InfoCard
				title="Thông tin đơn"
				items={[
					{
						label: "Khách hàng",
						value: <CodeName name={so.customer.name} code={so.customer.code} />,
					},
					{ label: "Số đơn của khách", value: so.customer_po_no },
					{ label: "Ngày đặt hàng", value: formatDate(so.order_date) },
					{
						label: "Ngày giao dự kiến",
						value: formatDate(so.expected_delivery_date),
					},
					{ label: "Người nhận", value: so.ship_contact },
					{ label: "Số điện thoại", value: so.ship_phone },
					{ label: "Địa chỉ giao", value: so.ship_address, wide: true },
					{ label: "Loại tiền", value: so.currency },
					so.currency !== "VND" && {
						label: "Tỉ giá",
						value: formatNumber(so.exchange_rate),
					},
					{
						label: "Phí vận chuyển",
						value: formatMoney(so.shipping_fee, so.currency),
					},
					{
						label: "Chiết khấu",
						value: formatMoney(so.discount_amount, so.currency),
					},
					{ label: "Ghi chú", value: so.notes, wide: true },
				]}
			/>
		);

	return (
		<Card>
			<CardHeader>
				<CardTitle>Thông tin đơn</CardTitle>
				{so && isOpenSo(so.status) && (
					<CardDescription>
						Đơn đã xác nhận: chỉ sửa được ngày giao dự kiến và ghi chú.
					</CardDescription>
				)}
			</CardHeader>
			<CardForm onSubmit={() => form.handleSubmit()}>
				<CardContent>
					<FieldGroup>
						{so && outdated && (
							<OutdatedNotice
								updatedAt={so.updated_at}
								onLoadLatest={loadLatest}
							/>
						)}
						<div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
							<form.Field name="customer">
								{(field) => (
									<FormField field={field} label="Khách hàng" required>
										<CustomerCombobox
											id={field.name}
											value={field.state.value}
											onChange={(next) => {
												const changed = next?.id !== field.state.value?.id;
												field.handleChange(next);
												if (next && changed) void pickCustomer(next);
											}}
											invalid={field.state.meta.errors.length > 0}
											disabled={draftOnly}
										/>
									</FormField>
								)}
							</form.Field>
							<form.Field name="customer_po_no">
								{(field) => (
									<TextFormField
										field={field}
										label="Số đơn của khách"
										maxLength={100}
										disabled={draftOnly}
									/>
								)}
							</form.Field>
						</div>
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

						{!draftOnly && canViewCustomers && (
							<form.Subscribe
								selector={(s) =>
									[
										s.values.customer?.id,
										s.values.ship_address,
										s.values.ship_contact,
										s.values.ship_phone,
									] as const
								}
							>
								{([customerId, ship_address, ship_contact, ship_phone]) =>
									customerId && (
										<ShipAddressSelect
											customerId={customerId}
											current={{ ship_address, ship_contact, ship_phone }}
											onPick={setShipInfo}
										/>
									)
								}
							</form.Subscribe>
						)}
						<form.Field name="ship_address">
							{(field) => (
								<TextFormField
									field={field}
									label="Địa chỉ giao"
									maxLength={500}
									disabled={draftOnly}
								/>
							)}
						</form.Field>
						<div className="grid gap-4 sm:grid-cols-2">
							<form.Field name="ship_contact">
								{(field) => (
									<TextFormField
										field={field}
										label="Người nhận"
										maxLength={255}
										disabled={draftOnly}
									/>
								)}
							</form.Field>
							<form.Field name="ship_phone">
								{(field) => (
									<TextFormField
										field={field}
										label="Số điện thoại"
										type="tel"
										maxLength={50}
										disabled={draftOnly}
									/>
								)}
							</form.Field>
						</div>

						<form.Subscribe selector={(s) => s.values.currency}>
							{(currency) => (
								<>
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
										{currency === "USD" && (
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
										)}
									</div>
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
													description="Trừ vào tổng tiền đơn."
													inputMode="decimal"
													placeholder="0"
													suffix={currency}
													disabled={draftOnly}
												/>
											)}
										</form.Field>
									</div>
								</>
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
						<form.Subscribe selector={(s) => s.isSubmitting}>
							{(isSubmitting) => (
								<>
									{so && (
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
										disabled={(!!so && !isDirty) || outdated || isSubmitting}
									>
										{isSubmitting && <Spinner />}
										{so ? "Lưu thay đổi" : "Tạo đơn nháp"}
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
