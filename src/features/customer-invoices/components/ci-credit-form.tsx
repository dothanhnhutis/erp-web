import { useForm } from "@tanstack/react-form";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import * as z from "zod";
import type { CustomerInvoiceDetail } from "#/api/customer-invoice-api";
import { CardForm } from "#/components/common/card-form";
import { CodeName } from "#/components/common/code-name";
import {
	FormField,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { InfoList } from "#/components/common/info-list";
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
import { applyServerErrors } from "#/lib/form-errors";
import { formatDate, formatMoney, todayVN } from "#/lib/format";
import { createInput } from "../ci-form";
import { invoiceNo } from "../constants";
import { useCreateCustomerInvoice } from "../hooks";
import { fromCreditable, groupPickLines, pickSelection } from "../pick-lines";
import { creditableQueryOptions } from "../queries";
import { ciHeaderFields, refineCiHeader } from "../schema";
import { PickLinesChecklist } from "./pick-lines-checklist";

const schema = z
	.object({ selected: z.array(z.string()), ...ciHeaderFields })
	.superRefine((v, ctx) => refineCiHeader(v, ctx));

const groupsOf = (lines: Parameters<typeof fromCreditable>[0][]) =>
	groupPickLines(lines.map(fromCreditable));

export function CiCreditForm({
	original,
}: {
	original: CustomerInvoiceDetail;
}) {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const create = useCreateCustomerInvoice();
	const creditable = useQuery({
		...creditableQueryOptions(original.id),
		select: groupsOf,
	});

	const form = useForm({
		defaultValues: {
			selected: [] as string[],
			series: original.series ?? "",
			number: "",
			invoice_date: todayVN(),
			due_date: "",
			currency: original.currency as string,
			exchange_rate: original.exchange_rate,
			amount: "",
			notes: "",
		},
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			const input = createInput("CREDIT_NOTE", original.customer.id, value);
			input.original_invoice_id = original.id;
			input.due_date = undefined;
			const lines =
				queryClient.getQueryData(
					creditableQueryOptions(original.id).queryKey,
				) ?? [];
			const { docIds, lines: picked } = pickSelection(
				groupsOf(lines),
				value.selected,
				"return_line_id",
			);
			if (docIds.length > 0) input.return_ids = docIds;
			if (picked.length > 0) input.lines = picked;
			try {
				const { data } = await create.mutateAsync(input);
				toast.add({
					type: "success",
					title: `Đã tạo hoá đơn điều chỉnh giảm ${data.invoice_number}`,
					description:
						data.lines.length > 0
							? "Kiểm tra số lượng / đơn giá, nhập ký hiệu, số hoá đơn rồi ghi sổ."
							: "Thêm dòng hàng trả hoặc dòng giảm giá, nhập ký hiệu, số hoá đơn rồi ghi sổ.",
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
				<CardTitle>Hoá đơn điều chỉnh giảm</CardTitle>
				<CardDescription>
					Giảm trừ cho hoá đơn gốc do khách trả hàng hoặc được giảm giá. Khi ghi
					sổ, số tiền được cấn trừ vào hoá đơn gốc; phần dư là khách trả trước.
				</CardDescription>
			</CardHeader>
			<CardForm onSubmit={() => form.handleSubmit()}>
				<CardContent>
					<FieldGroup>
						<InfoList
							className="rounded-2xl border p-3"
							items={[
								{
									label: "Khách hàng",
									value: (
										<CodeName
											name={original.customer.name}
											code={original.customer.code}
										/>
									),
								},
								{
									label: "Hoá đơn gốc",
									value: `${original.invoice_number} · HĐ ${invoiceNo(original) ?? "—"} ngày ${formatDate(original.invoice_date)}`,
								},
								{
									label: "Tổng hoá đơn gốc",
									value: formatMoney(original.total_amount, original.currency),
								},
								{
									label: "Còn nợ",
									value: formatMoney(
										original.outstanding_amount,
										original.currency,
									),
								},
							]}
						/>
						<form.Field name="selected">
							{(field) => (
								<FormField
									field={field}
									label="Hàng khách trả chưa điều chỉnh"
									description="Dòng phiếu khách trả hàng đã ghi sổ của các dòng hàng trong hoá đơn gốc. Bỏ trống nếu chỉ giảm giá: thêm dòng giảm giá sau khi tạo."
								>
									<PickLinesChecklist
										query={creditable}
										value={field.state.value}
										onChange={field.handleChange}
										currency={original.currency}
										emptyMessage="Không có hàng khách trả nào chưa điều chỉnh cho hoá đơn này."
										errorMessage="Không tải được hàng khách trả"
									/>
								</FormField>
							)}
						</form.Field>
						<div className="grid gap-4 sm:grid-cols-3">
							<form.Field name="series">
								{(field) => (
									<TextFormField
										field={field}
										label="Ký hiệu"
										required
										maxLength={20}
									/>
								)}
							</form.Field>
							<form.Field name="number">
								{(field) => (
									<TextFormField
										field={field}
										label="Số hoá đơn"
										required
										maxLength={50}
										description="Ký hiệu và số hoá đơn bắt buộc trước khi ghi sổ."
									/>
								)}
							</form.Field>
							<form.Field name="invoice_date">
								{(field) => (
									<TextFormField
										field={field}
										label="Ngày hoá đơn"
										type="date"
										required
										max={todayVN()}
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
								Tạo điều chỉnh giảm nháp
							</Button>
						)}
					</form.Subscribe>
				</CardFooter>
			</CardForm>
		</Card>
	);
}
