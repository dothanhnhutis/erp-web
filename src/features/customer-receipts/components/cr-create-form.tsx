import { useForm } from "@tanstack/react-form";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import * as z from "zod";
import type { CustomerRef } from "#/api/customer-api";
import type { ReceiptMethod } from "#/api/customer-receipt-api";
import type { Currency } from "#/api/types";
import { CardForm } from "#/components/common/card-form";
import {
	FormField,
	SelectFormField,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { LoadError } from "#/components/common/load-error";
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
import { Skeleton } from "#/components/ui/skeleton";
import { Spinner } from "#/components/ui/spinner";
import { toast } from "#/components/ui/toast";
import { CustomerCombobox } from "#/features/customers/components/customer-combobox";
import { currencyOptions } from "#/features/purchase-orders/constants";
import { openReceivablesQueryOptions } from "#/features/receivables/queries";
import {
	AMOUNT_LIMIT,
	paymentMethodOptions,
} from "#/features/vendor-payments/constants";
import { dec } from "#/lib/decimal";
import { applyServerErrors } from "#/lib/form-errors";
import { formatMoney, todayVN } from "#/lib/format";
import { isValidDecimal, normalizeDecimal } from "#/lib/master-data";
import {
	type AllocationDrafts,
	allocatedTotal,
	allocationError,
	allocationInputs,
	allocationRows,
	type OpenDoc,
} from "../allocations";
import { useCreateReceipt } from "../hooks";
import { receiptHeaderFields, refineRate } from "../schema";
import { AllocationPicker } from "./allocation-picker";

const schema = z
	.object({
		customer: z
			.custom<CustomerRef | null>()
			.refine((v) => !!v, "Vui lòng chọn khách hàng"),
		...receiptHeaderFields,
		drafts: z.custom<AllocationDrafts>(),
	})
	.superRefine((v, ctx) => refineRate(v, ctx));

const validAmount = (amount: string) =>
	isValidDecimal(amount, AMOUNT_LIMIT) ? normalizeDecimal(amount) : undefined;

export function CrCreateForm({
	initialCustomer,
	initialCurrency = "VND",
	initialInvoice,
}: {
	initialCustomer?: CustomerRef;
	initialCurrency?: Currency;
	initialInvoice?: OpenDoc;
}) {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const create = useCreateReceipt();

	const form = useForm({
		defaultValues: {
			customer: (initialCustomer ?? null) as CustomerRef | null,
			receipt_date: todayVN(),
			method: "BANK_TRANSFER" as ReceiptMethod,
			reference_no: "",
			currency: initialCurrency as string,
			exchange_rate: "",
			amount: initialInvoice?.outstanding_amount ?? "",
			notes: "",
			drafts: (initialInvoice
				? { [initialInvoice.id]: initialInvoice.outstanding_amount }
				: {}) as AllocationDrafts,
		},
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			const currency = value.currency as Currency;
			try {
				const { data } = await create.mutateAsync({
					customer_id: (value.customer as CustomerRef).id,
					receipt_date: value.receipt_date,
					method: value.method,
					reference_no: value.reference_no.trim() || undefined,
					currency,
					exchange_rate:
						currency === "USD"
							? normalizeDecimal(value.exchange_rate)
							: undefined,
					amount: normalizeDecimal(value.amount),
					notes: value.notes.trim() || undefined,
					allocations: allocationInputs(value.drafts),
				});
				toast.add({
					type: "success",
					title: `Đã tạo phiếu thu ${data.receipt_number}`,
					description: "Kiểm tra lại rồi gửi duyệt.",
				});
				await navigate({
					to: "/customer-receipts/$receiptId",
					params: { receiptId: data.id },
					replace: true,
				});
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	return (
		<Card>
			<CardHeader>
				<CardTitle>Thông tin phiếu thu</CardTitle>
				<CardDescription>
					Công nợ chỉ giảm khi phiếu được duyệt. Phần chưa phân bổ vào chứng từ
					là tiền khách trả trước.
				</CardDescription>
			</CardHeader>
			<CardForm onSubmit={() => form.handleSubmit()}>
				<CardContent>
					<FieldGroup>
						<form.Field
							name="customer"
							listeners={{ onChange: () => form.setFieldValue("drafts", {}) }}
						>
							{(field) => (
								<FormField field={field} label="Khách hàng" required>
									<CustomerCombobox
										id={field.name}
										value={field.state.value}
										onChange={field.handleChange}
										activeOnly={false}
										invalid={field.state.meta.errors.length > 0}
									/>
								</FormField>
							)}
						</form.Field>
						<div className="grid gap-4 sm:grid-cols-3">
							<form.Field name="receipt_date">
								{(field) => (
									<TextFormField
										field={field}
										label="Ngày thu"
										type="date"
										required
										max={todayVN()}
									/>
								)}
							</form.Field>
							<form.Field name="method">
								{(field) => (
									<SelectFormField
										field={field}
										label="Hình thức"
										required
										options={paymentMethodOptions}
									/>
								)}
							</form.Field>
							<form.Field name="reference_no">
								{(field) => (
									<TextFormField
										field={field}
										label="Số tham chiếu"
										maxLength={100}
										placeholder="Số giao dịch ngân hàng, số phiếu thu giấy..."
									/>
								)}
							</form.Field>
						</div>
						<form.Subscribe selector={(s) => s.values.currency}>
							{(currency) => (
								<div className="grid gap-4 sm:grid-cols-2">
									<form.Field
										name="currency"
										listeners={{
											onChange: () => form.setFieldValue("drafts", {}),
										}}
									>
										{(field) => (
											<SelectFormField
												field={field}
												label="Loại tiền"
												options={currencyOptions}
												description="Phải trùng loại tiền của chứng từ được thu."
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
												/>
											)}
										</form.Field>
									)}
								</div>
							)}
						</form.Subscribe>
						<form.Subscribe
							selector={(s) => [s.values.currency, s.values.drafts] as const}
						>
							{([currency, drafts]) => {
								const total = allocatedTotal(drafts);
								return (
									<form.Field name="amount">
										{(field) => (
											<TextFormField
												field={field}
												label="Số tiền thu"
												required
												inputMode="decimal"
												suffix={currency}
												description={
													dec.sign(total) > 0 &&
													dec.cmp(total, field.state.value) !== 0 && (
														<Button
															type="button"
															variant="link"
															size="sm"
															className="h-auto p-0 text-xs"
															onClick={() => field.handleChange(total)}
														>
															Lấy bằng tổng phân bổ{" "}
															{formatMoney(total, currency)}
														</Button>
													)
												}
											/>
										)}
									</form.Field>
								);
							}}
						</form.Subscribe>

						<form.Subscribe
							selector={(s) =>
								[
									s.values.customer?.id,
									s.values.currency as Currency,
									s.values.amount,
								] as const
							}
						>
							{([customerId, currency, amount]) => (
								<form.Field
									name="drafts"
									validators={{
										onSubmit: ({ value }) => {
											const open = queryClient.getQueryData(
												openReceivablesQueryOptions(customerId ?? "", currency)
													.queryKey,
											);
											return (
												allocationError(
													allocationRows(open?.items ?? [], value),
													value,
													validAmount(amount),
												) ?? undefined
											);
										},
									}}
								>
									{(field) => (
										<FormField field={field} label="Thu cho chứng từ">
											<CustomerOpenDocs
												customerId={customerId}
												currency={currency}
												available={validAmount(amount)}
												drafts={field.state.value}
												onChange={field.handleChange}
											/>
										</FormField>
									)}
								</form.Field>
							)}
						</form.Subscribe>

						<form.Field name="notes">
							{(field) => (
								<TextareaFormField
									field={field}
									label="Ghi chú"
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
								Tạo phiếu thu nháp
							</Button>
						)}
					</form.Subscribe>
				</CardFooter>
			</CardForm>
		</Card>
	);
}

function CustomerOpenDocs({
	customerId,
	currency,
	available,
	drafts,
	onChange,
}: {
	customerId: string | undefined;
	currency: Currency;
	available: string | undefined;
	drafts: AllocationDrafts;
	onChange: (drafts: AllocationDrafts) => void;
}) {
	const open = useQuery({
		...openReceivablesQueryOptions(customerId ?? "", currency),
		enabled: !!customerId,
	});
	if (!customerId)
		return (
			<p className="text-sm text-muted-foreground">Chọn khách hàng trước.</p>
		);
	if (open.isPending) return <Skeleton className="h-24 w-full rounded-2xl" />;
	if (!open.data)
		return (
			<LoadError
				error={open.error}
				fallback="Không tải được chứng từ còn nợ"
				onRetry={() => open.refetch()}
			/>
		);
	return (
		<AllocationPicker
			invoices={open.data.items}
			truncated={open.data.pagination.total > open.data.items.length}
			currency={currency}
			available={available}
			drafts={drafts}
			onChange={onChange}
			emptyMessage={`Không còn chứng từ ${currency} nào chưa thu. Toàn bộ số tiền là khách trả trước.`}
		/>
	);
}
