import { useForm } from "@tanstack/react-form";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import * as z from "zod";
import type { CustomerRef } from "#/api/customer-api";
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
import { usePermission } from "#/features/auth/permissions";
import { CustomerCombobox } from "#/features/customers/components/customer-combobox";
import { customerQueryOptions } from "#/features/customers/queries";
import { currencyOptions } from "#/features/purchase-orders/constants";
import { applyServerErrors } from "#/lib/form-errors";
import { formatDate, todayVN } from "#/lib/format";
import { createInput, ORDER_CURRENCY, suggestedDueDate } from "../ci-form";
import { MAX_PICK_DOCS } from "../constants";
import { useCreateCustomerInvoice } from "../hooks";
import {
	fromInvoiceable,
	groupPickLines,
	type PickGroup,
	pickSelection,
	selectedCurrencies,
} from "../pick-lines";
import { invoiceableQueryOptions } from "../queries";
import { ciHeaderFields, refineCiHeader } from "../schema";
import { PickLinesChecklist } from "./pick-lines-checklist";

export type CreateKind = "INVOICE" | "OPENING";

const groupsOf = (lines: Parameters<typeof fromInvoiceable>[0][]) =>
	groupPickLines(lines.map(fromInvoiceable));

function selectionProblem(
	groups: readonly PickGroup[],
	selected: readonly string[],
	currency: string,
) {
	const { docIds } = pickSelection(groups, selected, "issue_line_id");
	if (docIds.length > MAX_PICK_DOCS)
		return `Tối đa ${MAX_PICK_DOCS} phiếu xuất mỗi lần`;
	const found = selectedCurrencies(groups, selected);
	if (found.length > 1)
		return "Các dòng đã chọn thuộc đơn bán khác loại tiền, hãy lập hoá đơn riêng cho từng loại tiền";
	if (
		currency !== ORDER_CURRENCY &&
		found.length === 1 &&
		found[0] !== currency
	)
		return `Các dòng đã chọn theo đơn bán ${found[0]}, khác loại tiền hoá đơn`;
	return undefined;
}

export function CiCreateForm({
	kind,
	initialCustomer,
	initialLineIds = [],
}: {
	kind: CreateKind;
	initialCustomer?: CustomerRef;
	initialLineIds?: string[];
}) {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const create = useCreateCustomerInvoice();
	const opening = kind === "OPENING";
	const canViewCustomer = usePermission("CUSTOMER_VIEW");

	const schema = z
		.object({
			customer: z.custom<CustomerRef | null>(),
			selected: z.array(z.string()),
			...ciHeaderFields,
		})
		.superRefine((v, ctx) => {
			if (!v.customer)
				ctx.addIssue({
					code: "custom",
					path: ["customer"],
					message: "Vui lòng chọn khách hàng",
				});
			refineCiHeader(v, ctx, { opening });
		});

	const form = useForm({
		defaultValues: {
			customer: (initialCustomer ?? null) as CustomerRef | null,
			selected: initialLineIds,
			series: "",
			number: "",
			invoice_date: todayVN(),
			due_date: "",
			currency: (initialLineIds.length > 0 ? ORDER_CURRENCY : "VND") as string,
			exchange_rate: "",
			amount: "",
			notes: "",
		},
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			const customer = value.customer as CustomerRef;
			const input = createInput(kind, customer.id, value);
			if (!opening) {
				const lines =
					queryClient.getQueryData(
						invoiceableQueryOptions(customer.id).queryKey,
					) ?? [];
				const { docIds, lines: picked } = pickSelection(
					groupsOf(lines),
					value.selected,
					"issue_line_id",
				);
				if (docIds.length > 0) input.issue_ids = docIds;
				if (picked.length > 0) input.lines = picked;
			}
			try {
				const { data } = await create.mutateAsync(input);
				toast.add({
					type: "success",
					title: `Đã tạo ${opening ? "số dư đầu kỳ" : "hoá đơn"} ${data.invoice_number}`,
					description: opening
						? "Kiểm tra lại rồi ghi sổ."
						: data.lines.length > 0
							? `${data.lines.length} dòng được điền sẵn. Sửa số lượng / đơn giá, thêm dòng khác nếu có, nhập ký hiệu, số hoá đơn rồi ghi sổ.`
							: "Thêm dòng hàng / dòng khác, nhập ký hiệu, số hoá đơn rồi ghi sổ.",
				});
				await navigate({
					to: "/customer-invoices/$invoiceId",
					params: { invoiceId: data.id },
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
				<CardTitle>
					{opening ? "Thông tin số dư đầu kỳ" : "Thông tin hoá đơn bán"}
				</CardTitle>
				<CardDescription>
					{opening
						? "Khoản khách còn nợ từ trước khi dùng phần mềm. Tạo nháp, ghi sổ thì mới tính vào công nợ."
						: "Hoá đơn được tạo ở trạng thái nháp; công nợ của khách chỉ tăng khi ghi sổ."}
				</CardDescription>
			</CardHeader>
			<CardForm onSubmit={() => form.handleSubmit()}>
				<CardContent>
					<FieldGroup>
						<form.Field
							name="customer"
							listeners={{
								onChange: () => {
									form.setFieldValue("selected", []);
									if (form.getFieldValue("currency") === ORDER_CURRENCY)
										form.setFieldValue("currency", "VND");
								},
							}}
						>
							{(field) => (
								<FormField field={field} label="Khách hàng" required>
									<CustomerCombobox
										id={field.name}
										value={field.state.value}
										onChange={field.handleChange}
										invalid={field.state.meta.errors.length > 0}
									/>
								</FormField>
							)}
						</form.Field>

						{!opening && (
							<form.Subscribe
								selector={(s) =>
									[s.values.customer?.id, s.values.currency] as const
								}
							>
								{([customerId, currency]) => (
									<form.Field
										name="selected"
										validators={{
											onSubmit: ({ value }) => {
												const lines = queryClient.getQueryData(
													invoiceableQueryOptions(customerId ?? "").queryKey,
												);
												return selectionProblem(
													groupsOf(lines ?? []),
													value,
													currency,
												);
											},
										}}
										listeners={{
											onChange: ({ value }) => {
												const current = form.getFieldValue("currency");
												if (value.length > 0 && current === "VND")
													form.setFieldValue("currency", ORDER_CURRENCY);
												if (value.length === 0 && current === ORDER_CURRENCY)
													form.setFieldValue("currency", "VND");
											},
										}}
									>
										{(field) => (
											<FormField
												field={field}
												label="Hàng đã giao chưa lập hoá đơn"
												description="Dòng phiếu xuất bán đã ghi sổ. Bỏ trống nếu muốn tự thêm từng dòng."
											>
												<InvoiceableChecklist
													customerId={customerId}
													value={field.state.value}
													onChange={field.handleChange}
													invalid={field.state.meta.errors.length > 0}
												/>
											</FormField>
										)}
									</form.Field>
								)}
							</form.Subscribe>
						)}

						<div className="grid gap-4 sm:grid-cols-2">
							<form.Field name="series">
								{(field) => (
									<TextFormField
										field={field}
										label={opening ? "Ký hiệu hoá đơn gốc" : "Ký hiệu"}
										required={!opening}
										maxLength={20}
										placeholder="VD: 1C26TAA"
									/>
								)}
							</form.Field>
							<form.Field name="number">
								{(field) => (
									<TextFormField
										field={field}
										label={opening ? "Số hoá đơn gốc" : "Số hoá đơn"}
										required={!opening}
										maxLength={50}
										placeholder="VD: 00001234"
										description={
											opening
												? "Tuỳ chọn."
												: "Nhập khi đã phát hành hoá đơn điện tử; ký hiệu và số hoá đơn bắt buộc trước khi ghi sổ."
										}
									/>
								)}
							</form.Field>
						</div>
						<form.Subscribe
							selector={(s) =>
								[s.values.customer?.id, s.values.invoice_date] as const
							}
						>
							{([customerId, invoiceDate]) => (
								<div className="grid gap-4 sm:grid-cols-2">
									<form.Field name="invoice_date">
										{(field) => (
											<TextFormField
												field={field}
												label={opening ? "Ngày phát sinh nợ" : "Ngày hoá đơn"}
												type="date"
												required
												max={todayVN()}
											/>
										)}
									</form.Field>
									<form.Field name="due_date">
										{(field) => (
											<TextFormField
												field={field}
												label="Hạn thanh toán"
												type="date"
												description={
													<DueHint
														customerId={
															canViewCustomer ? customerId : undefined
														}
														invoiceDate={invoiceDate}
													/>
												}
											/>
										)}
									</form.Field>
								</div>
							)}
						</form.Subscribe>

						<form.Subscribe
							selector={(s) =>
								[s.values.selected.length > 0, s.values.currency] as const
							}
						>
							{([prefill, currency]) => (
								<div className="grid gap-4 sm:grid-cols-2">
									<form.Field name="currency">
										{(field) => (
											<SelectFormField
												field={field}
												label="Loại tiền"
												options={
													prefill
														? [
																{
																	value: ORDER_CURRENCY,
																	label: "Theo đơn bán",
																	description:
																		"Cùng loại tiền và tỉ giá với đơn bán của các dòng đã chọn.",
																},
																...currencyOptions,
															]
														: currencyOptions
												}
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

						{opening && (
							<form.Subscribe selector={(s) => s.values.currency}>
								{(currency) => (
									<form.Field name="amount">
										{(field) => (
											<TextFormField
												field={field}
												label="Số tiền khách còn nợ"
												required
												inputMode="decimal"
												suffix={currency}
											/>
										)}
									</form.Field>
								)}
							</form.Subscribe>
						)}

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
								{opening ? "Tạo số dư nháp" : "Tạo hoá đơn nháp"}
							</Button>
						)}
					</form.Subscribe>
				</CardFooter>
			</CardForm>
		</Card>
	);
}

function InvoiceableChecklist({
	customerId,
	value,
	onChange,
	invalid,
}: {
	customerId: string | undefined;
	value: string[];
	onChange: (ids: string[]) => void;
	invalid?: boolean;
}) {
	const query = useQuery({
		...invoiceableQueryOptions(customerId ?? ""),
		enabled: !!customerId,
		select: groupsOf,
	});
	if (!customerId)
		return (
			<p className="text-sm text-muted-foreground">Chọn khách hàng trước.</p>
		);
	return (
		<PickLinesChecklist
			query={query}
			value={value}
			onChange={onChange}
			invalid={invalid}
			emptyMessage="Khách này không còn hàng đã giao nào chưa lập hoá đơn."
			errorMessage="Không tải được hàng đã giao"
		/>
	);
}

function DueHint({
	customerId,
	invoiceDate,
}: {
	customerId: string | undefined;
	invoiceDate: string;
}) {
	const customer = useQuery({
		...customerQueryOptions(customerId ?? ""),
		enabled: !!customerId,
	});
	const term = customer.data?.payment_term_days;
	const due = suggestedDueDate(invoiceDate, term);
	if (!customerId || term == null || !due)
		return "Bỏ trống = theo số ngày nợ của khách (nếu có).";
	return `Bỏ trống = ${formatDate(due)} (khách được nợ ${term} ngày).`;
}
