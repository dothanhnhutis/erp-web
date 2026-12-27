import { useForm, useStore } from "@tanstack/react-form";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import * as z from "zod";
import type { GrSourceType } from "#/api/goods-receipt-api";
import type { PurchaseOrder } from "#/api/purchase-order-api";
import type { Currency } from "#/api/types";
import type { VendorRef } from "#/api/vendor-api";
import type { Location } from "#/api/warehouse-api";
import { CardForm } from "#/components/common/card-form";
import {
	FormField,
	SelectFormField,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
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
import { useOperationMode } from "#/features/operation-mode/queries";
import {
	currencyOptions,
	MONEY_LIMIT,
	RATE_LIMIT,
} from "#/features/purchase-orders/constants";
import { VendorCombobox } from "#/features/vendors/components/vendor-combobox";
import { LocationCombobox } from "#/features/warehouse/components/warehouse-comboboxes";
import { applyServerErrors } from "#/lib/form-errors";
import { fromDateTimeLocal, todayVN } from "#/lib/format";
import {
	isValidDecimal,
	normalizeDecimal,
	optionalDecimalSchema,
	optionalTextSchema,
	toOptionalDecimal,
} from "#/lib/master-data";
import { defaultReceivingBinType, grSourceOptions } from "../constants";
import { useCreateGr } from "../hooks";
import { type ReceivingNeed, receivingBinNames } from "../receiving-plan";
import { OpenPoChecklist } from "./open-po-checklist";
import {
	type ReceivingBins,
	ReceivingBinsField,
	useReceivingPlan,
} from "./receiving-bins-field";

const NO_IDS: string[] = [];

const PO_CURRENCY = "PO";

const schema = z
	.object({
		source_type: z.string(),
		vendor: z.custom<VendorRef | null>(),
		seller_name: optionalTextSchema(255, "Tên người bán"),
		po_ids: z.array(z.string()),
		location: z.custom<Location | null>(),
		receiving_bins: z.custom<ReceivingBins>(),
		currency: z.string(),
		exchange_rate: z.string(),
		invoice_no: optionalTextSchema(50, "Số hoá đơn"),
		invoice_date: z
			.string()
			.refine(
				(v) => !v || v <= todayVN(),
				"Ngày hoá đơn không được sau hôm nay",
			),
		delivery_note_no: optionalTextSchema(50, "Số phiếu giao hàng"),
		received_at: z
			.string()
			.refine(
				(v) => !v || new Date(v).getTime() <= Date.now() + 5 * 60_000,
				"Thời điểm nhận hàng không được sau hiện tại",
			),
		extra_cost: optionalDecimalSchema(
			MONEY_LIMIT,
			"Chi phí mua phải từ 0 trở lên, tối đa 13 chữ số phần nguyên và 2 chữ số thập phân",
		),
		extra_cost_notes: optionalTextSchema(500, "Ghi chú chi phí"),
		notes: optionalTextSchema(2000, "Ghi chú"),
	})
	.superRefine((v, ctx) => {
		const issue = (path: string, message: string) =>
			ctx.addIssue({ code: "custom", path: [path], message });
		if (v.source_type === "PURCHASE_ORDER") {
			if (!v.vendor) issue("vendor", "Vui lòng chọn nhà cung cấp");
			if (v.po_ids.length > 0 && !v.location)
				issue("location", "Vui lòng chọn kho nhận để điền sẵn dòng từ PO");
		} else if (!v.vendor && !v.seller_name.trim()) {
			issue("seller_name", "Nhập tên người bán khi không chọn nhà cung cấp");
		}
		if (v.currency === "USD" && v.source_type !== "PURCHASE_ORDER") {
			const rate = normalizeDecimal(v.exchange_rate);
			if (!rate || !isValidDecimal(rate, RATE_LIMIT))
				issue(
					"exchange_rate",
					rate
						? "Tỉ giá phải lớn hơn 0, tối đa 9 chữ số phần nguyên và 6 chữ số thập phân"
						: "Vui lòng nhập tỉ giá cho phiếu USD",
				);
		}
	});

export function GrCreateForm({ initialPo }: { initialPo?: PurchaseOrder }) {
	const navigate = useNavigate();
	const [planRef] = useState<{
		needs: ReceivingNeed[] | null;
		problems: ReceivingNeed[];
	}>(() => ({ needs: null, problems: [] }));
	const create = useCreateGr();

	const form = useForm({
		defaultValues: {
			source_type: "PURCHASE_ORDER" as string,
			vendor: (initialPo?.vendor ?? null) as VendorRef | null,
			seller_name: "",
			po_ids: initialPo ? [initialPo.id] : ([] as string[]),
			location: null as Location | null,
			receiving_bins: {} as ReceivingBins,
			currency: PO_CURRENCY as string,
			exchange_rate: "",
			invoice_no: "",
			invoice_date: "",
			delivery_note_no: "",
			received_at: "",
			extra_cost: "",
			extra_cost_notes: "",
			notes: "",
		},
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			const source = value.source_type as GrSourceType;
			const byPo = source === "PURCHASE_ORDER";
			const prefill = byPo && value.po_ids.length > 0;
			if (prefill && planRef.problems.length > 0) {
				toast.add({
					type: "error",
					title: "Có hàng chưa có chỗ nhận trong kho đã chọn",
					description: planRef.problems.map((n) => n.problem).join("; "),
				});
				return;
			}
			const receivingBinIds = prefill
				? (planRef.needs ?? [])
						.map((n) => value.receiving_bins[n.zoneType]?.id)
						.filter((id): id is string => !!id)
				: [];
			const currency =
				value.currency === PO_CURRENCY
					? undefined
					: (value.currency as Currency);
			const text = (v: string) => v.trim() || undefined;
			try {
				const { data } = await create.mutateAsync({
					source_type: source,
					vendor_id: value.vendor?.id,
					seller_name: byPo ? undefined : text(value.seller_name),
					po_ids: prefill ? value.po_ids : undefined,
					location_id: prefill ? value.location?.id : undefined,
					receiving_bin_ids:
						receivingBinIds.length > 0 ? receivingBinIds : undefined,
					currency,
					exchange_rate:
						currency === "USD" && !byPo
							? normalizeDecimal(value.exchange_rate)
							: undefined,
					invoice_no: text(value.invoice_no),
					invoice_date: value.invoice_date || undefined,
					delivery_note_no: text(value.delivery_note_no),
					received_at: fromDateTimeLocal(value.received_at),
					extra_cost: toOptionalDecimal(value.extra_cost),
					extra_cost_notes: text(value.extra_cost_notes),
					notes: text(value.notes),
				});
				toast.add({
					type: "success",
					title: `Đã tạo phiếu ${data.gr_number}`,
					description: prefill
						? `${data.lines.length} dòng được điền sẵn từ PO. Kiểm tra số lượng, vị trí, lô NCC rồi ghi sổ.`
						: "Thêm các dòng nhận hàng rồi ghi sổ phiếu.",
				});
				await navigate({
					to: "/goods-receipts/$grId",
					params: { grId: data.id },
					replace: true,
				});
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	const poIds = useStore(form.store, (s) =>
		s.values.source_type === "PURCHASE_ORDER" ? s.values.po_ids : NO_IDS,
	);
	const location = useStore(form.store, (s) => s.values.location);
	const { mode } = useOperationMode();
	const binType = defaultReceivingBinType(mode);
	const plan = useReceivingPlan(
		poIds,
		poIds.length > 0 ? location : null,
		binType,
	);
	planRef.needs = plan.needs;
	planRef.problems = plan.problems;

	return (
		<Card>
			<CardHeader>
				<CardTitle>Thông tin phiếu</CardTitle>
				<CardDescription>
					Phiếu được tạo ở trạng thái nháp; tồn kho chỉ thay đổi khi ghi sổ.
				</CardDescription>
			</CardHeader>
			<CardForm onSubmit={() => form.handleSubmit()}>
				<CardContent>
					<FieldGroup>
						<form.Field
							name="source_type"
							listeners={{
								onChange: ({ value }) => {
									form.setFieldValue("po_ids", []);
									form.setFieldValue(
										"currency",
										value === "DIRECT" ? "VND" : PO_CURRENCY,
									);
								},
							}}
						>
							{(field) => (
								<SelectFormField
									field={field}
									label="Loại phiếu"
									required
									options={grSourceOptions}
								/>
							)}
						</form.Field>

						<form.Subscribe selector={(s) => s.values.source_type}>
							{(source) => {
								const byPo = source === "PURCHASE_ORDER";
								return (
									<>
										<form.Field
											name="vendor"
											listeners={{
												onChange: () => form.setFieldValue("po_ids", []),
											}}
										>
											{(field) => (
												<FormField
													field={field}
													label="Nhà cung cấp"
													required={byPo}
													description={
														byPo
															? undefined
															: "Bỏ trống nếu mua lẻ; khi đó nhập tên người bán."
													}
												>
													<VendorCombobox
														id={field.name}
														value={field.state.value}
														onChange={field.handleChange}
														clearable={!byPo}
														invalid={field.state.meta.errors.length > 0}
													/>
												</FormField>
											)}
										</form.Field>

										{byPo ? (
											<>
												<form.Subscribe selector={(s) => s.values.vendor?.id}>
													{(vendorId) => (
														<form.Field name="po_ids">
															{(field) => (
																<FormField
																	field={field}
																	label="Điền sẵn dòng từ phiếu mua hàng"
																	description="Bỏ trống nếu muốn tự thêm từng dòng sau."
																>
																	<OpenPoChecklist
																		vendorId={vendorId}
																		value={field.state.value}
																		onChange={field.handleChange}
																	/>
																</FormField>
															)}
														</form.Field>
													)}
												</form.Subscribe>
												<form.Subscribe
													selector={(s) => s.values.po_ids.length > 0}
												>
													{(prefill) =>
														prefill && (
															<>
																<form.Field
																	name="location"
																	listeners={{
																		onChange: () =>
																			form.setFieldValue("receiving_bins", {}),
																	}}
																>
																	{(field) => (
																		<FormField
																			field={field}
																			label="Kho nhận"
																			required
																			description={`Mỗi loại hàng vào ${receivingBinNames[binType]} chọn bên dưới (bỏ trống = vị trí đầu tiên của khu); sửa từng dòng được sau.`}
																		>
																			<LocationCombobox
																				id={field.name}
																				value={field.state.value}
																				onChange={field.handleChange}
																				usableOnly
																				invalid={
																					field.state.meta.errors.length > 0
																				}
																			/>
																		</FormField>
																	)}
																</form.Field>
																{location && (
																	<form.Field name="receiving_bins">
																		{(field) => (
																			<ReceivingBinsField
																				location={location}
																				plan={plan}
																				value={field.state.value}
																				onChange={field.handleChange}
																			/>
																		)}
																	</form.Field>
																)}
															</>
														)
													}
												</form.Subscribe>
											</>
										) : (
											<form.Field name="seller_name">
												{(field) => (
													<TextFormField
														field={field}
														label="Tên người bán"
														maxLength={255}
														placeholder="VD: Cửa hàng hoá chất ABC"
													/>
												)}
											</form.Field>
										)}

										<div className="grid gap-4 sm:grid-cols-2">
											<form.Field name="currency">
												{(field) => (
													<SelectFormField
														field={field}
														label="Loại tiền"
														options={
															byPo
																? [
																		{
																			value: PO_CURRENCY,
																			label: "Theo phiếu mua hàng",
																		},
																		...currencyOptions,
																	]
																: currencyOptions
														}
													/>
												)}
											</form.Field>
											<form.Subscribe selector={(s) => s.values.currency}>
												{(currency) =>
													(currency === "USD" || currency === PO_CURRENCY) &&
													(byPo ? (
														<p className="self-end pb-2 text-sm text-muted-foreground">
															Tỉ giá lấy theo từng phiếu mua hàng.
														</p>
													) : (
														<form.Field name="exchange_rate">
															{(field) => (
																<TextFormField
																	field={field}
																	label="Tỉ giá"
																	required
																	inputMode="decimal"
																	suffix="VND / USD"
																/>
															)}
														</form.Field>
													))
												}
											</form.Subscribe>
										</div>
									</>
								);
							}}
						</form.Subscribe>

						<div className="grid gap-4 sm:grid-cols-3">
							<form.Field name="invoice_no">
								{(field) => (
									<TextFormField
										field={field}
										label="Số hoá đơn"
										maxLength={50}
									/>
								)}
							</form.Field>
							<form.Field name="invoice_date">
								{(field) => (
									<TextFormField
										field={field}
										label="Ngày hoá đơn"
										type="date"
									/>
								)}
							</form.Field>
							<form.Field name="delivery_note_no">
								{(field) => (
									<TextFormField
										field={field}
										label="Số phiếu giao hàng"
										maxLength={50}
										description="Điền sẵn cho các dòng, sửa riêng từng dòng sau."
									/>
								)}
							</form.Field>
						</div>

						<div className="grid gap-4 sm:grid-cols-2">
							<form.Field name="received_at">
								{(field) => (
									<TextFormField
										field={field}
										label="Thời điểm nhận hàng"
										type="datetime-local"
										description="Bỏ trống = lúc tạo phiếu."
									/>
								)}
							</form.Field>
							<form.Subscribe selector={(s) => s.values.currency}>
								{(currency) => (
									<form.Field name="extra_cost">
										{(field) => (
											<TextFormField
												field={field}
												label="Chi phí mua thêm"
												inputMode="decimal"
												placeholder="0"
												suffix={currency === PO_CURRENCY ? "theo PO" : currency}
												description="Vận chuyển, bốc xếp... phân bổ vào giá vốn các dòng khi ghi sổ."
											/>
										)}
									</form.Field>
								)}
							</form.Subscribe>
						</div>
						<form.Field name="extra_cost_notes">
							{(field) => (
								<TextFormField
									field={field}
									label="Ghi chú chi phí"
									maxLength={500}
								/>
							)}
						</form.Field>
						<form.Field name="notes">
							{(field) => (
								<TextareaFormField
									field={field}
									label="Ghi chú phiếu"
									maxLength={2000}
								/>
							)}
						</form.Field>
					</FieldGroup>
				</CardContent>
				<CardFooter className="justify-end">
					<form.Subscribe selector={(s) => s.isSubmitting}>
						{(isSubmitting) => (
							<Button type="submit" disabled={isSubmitting}>
								{isSubmitting && <Spinner />}
								Tạo phiếu nháp
							</Button>
						)}
					</form.Subscribe>
				</CardFooter>
			</CardForm>
		</Card>
	);
}
