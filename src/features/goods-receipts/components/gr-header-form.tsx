import { useForm } from "@tanstack/react-form";
import * as z from "zod";
import type {
	GoodsReceiptDetail,
	UpdateGoodsReceiptInput,
} from "#/api/goods-receipt-api";
import type { Currency } from "#/api/types";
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
import { FieldGroup } from "#/components/ui/field";
import { Spinner } from "#/components/ui/spinner";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import {
	currencyOptions,
	MONEY_LIMIT,
	RATE_LIMIT,
} from "#/features/purchase-orders/constants";
import { applyServerErrors } from "#/lib/form-errors";
import {
	formatDate,
	formatDateTime,
	formatMoney,
	formatNumber,
	fromDateTimeLocal,
	toDateTimeLocal,
	todayVN,
} from "#/lib/format";
import {
	isValidDecimal,
	normalizeDecimal,
	optionalDecimalSchema,
	optionalTextSchema,
	sameDecimal,
} from "#/lib/master-data";
import { useGrMutations } from "../hooks";

const schema = z
	.object({
		seller_name: optionalTextSchema(255, "Tên người bán"),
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
			.min(1, "Vui lòng nhập thời điểm nhận hàng")
			.refine(
				(v) => new Date(v).getTime() <= Date.now() + 5 * 60_000,
				"Thời điểm nhận hàng không được sau hiện tại",
			),
		currency: z.string(),
		exchange_rate: z.string(),
		by_po: z.boolean(),
		extra_cost: optionalDecimalSchema(
			MONEY_LIMIT,
			"Chi phí mua phải từ 0 trở lên, tối đa 13 chữ số phần nguyên và 2 chữ số thập phân",
		),
		extra_cost_notes: optionalTextSchema(500, "Ghi chú chi phí"),
		notes: optionalTextSchema(2000, "Ghi chú"),
	})
	.superRefine((v, ctx) => {
		if (v.currency !== "USD" || v.by_po) return;
		const rate = normalizeDecimal(v.exchange_rate);
		if (!rate || !isValidDecimal(rate, RATE_LIMIT))
			ctx.addIssue({
				code: "custom",
				path: ["exchange_rate"],
				message: rate
					? "Tỉ giá phải lớn hơn 0, tối đa 9 chữ số phần nguyên và 6 chữ số thập phân"
					: "Vui lòng nhập tỉ giá cho phiếu USD",
			});
	});

export function GrHeaderForm({ gr }: { gr: GoodsReceiptDetail }) {
	const canSave = usePermission("GOODS_RECEIPT_UPDATE");
	const { update } = useGrMutations(gr.id);
	const isDraft = gr.status === "DRAFT";
	const editable = canSave && gr.status !== "CANCELLED";
	const draftOnly = !canSave || !isDraft;
	const currencyLocked = draftOnly || gr.lines.length > 0;
	const byPo = gr.source_type === "PURCHASE_ORDER";

	const form = useForm({
		defaultValues: {
			seller_name: gr.seller_name ?? "",
			invoice_no: gr.invoice_no ?? "",
			invoice_date: gr.invoice_date ?? "",
			delivery_note_no: gr.delivery_note_no ?? "",
			received_at: toDateTimeLocal(gr.received_at),
			currency: gr.currency as string,
			exchange_rate: gr.currency === "USD" ? gr.exchange_rate : "",
			by_po: gr.source_type === "PURCHASE_ORDER",
			extra_cost: sameDecimal(gr.extra_cost, "0") ? "" : gr.extra_cost,
			extra_cost_notes: gr.extra_cost_notes ?? "",
			notes: gr.notes ?? "",
		},
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			const patch: UpdateGoodsReceiptInput = {};
			const text = (next: string, prev: string | null) =>
				next.trim() !== (prev ?? "") ? next.trim() : undefined;

			const invoiceNo = text(value.invoice_no, gr.invoice_no);
			if (invoiceNo !== undefined) patch.invoice_no = invoiceNo;
			if ((value.invoice_date || null) !== gr.invoice_date)
				patch.invoice_date = value.invoice_date || null;
			const delivery = text(value.delivery_note_no, gr.delivery_note_no);
			if (delivery !== undefined) patch.delivery_note_no = delivery;
			const notes = text(value.notes, gr.notes);
			if (notes !== undefined) patch.notes = notes;

			if (isDraft) {
				if (gr.source_type === "DIRECT") {
					const seller = text(value.seller_name, gr.seller_name);
					if (seller !== undefined) patch.seller_name = seller;
				}
				if (value.received_at !== toDateTimeLocal(gr.received_at))
					patch.received_at = fromDateTimeLocal(value.received_at);
				const currency = value.currency as Currency;
				const rate =
					currency === "USD" && !byPo
						? normalizeDecimal(value.exchange_rate)
						: undefined;
				if (currency !== gr.currency) patch.currency = currency;
				if (
					rate &&
					(currency !== gr.currency || !sameDecimal(rate, gr.exchange_rate))
				) {
					patch.currency = currency;
					patch.exchange_rate = rate;
				}
				const extra = normalizeDecimal(value.extra_cost) || "0";
				if (!sameDecimal(extra, gr.extra_cost)) patch.extra_cost = extra;
				const extraNotes = text(value.extra_cost_notes, gr.extra_cost_notes);
				if (extraNotes !== undefined) patch.extra_cost_notes = extraNotes;
			}
			if (Object.keys(patch).length === 0) return;
			try {
				await update.mutateAsync(patch);
				toast.add({ type: "success", title: "Đã cập nhật phiếu" });
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	if (gr && !editable)
		return (
			<InfoCard
				title="Thông tin phiếu"
				items={[
					!gr.vendor && { label: "Tên người bán", value: gr.seller_name },
					{ label: "Số hoá đơn", value: gr.invoice_no },
					{ label: "Ngày hoá đơn", value: formatDate(gr.invoice_date) },
					{ label: "Số phiếu giao hàng", value: gr.delivery_note_no },
					{
						label: "Thời điểm nhận hàng",
						value: formatDateTime(gr.received_at),
					},
					{ label: "Loại tiền", value: gr.currency },
					gr.currency !== "VND" && {
						label: "Tỉ giá",
						value: byPo
							? "Theo từng phiếu mua hàng"
							: formatNumber(gr.exchange_rate),
					},
					{
						label: "Chi phí mua thêm",
						value: formatMoney(gr.extra_cost, gr.currency),
					},
					{ label: "Ghi chú chi phí", value: gr.extra_cost_notes },
					{ label: "Ghi chú phiếu", value: gr.notes, wide: true },
				]}
			/>
		);

	return (
		<Card>
			<CardHeader>
				<CardTitle>Thông tin phiếu</CardTitle>
				{gr.status === "POSTED" && (
					<CardDescription>
						Phiếu đã ghi sổ: chỉ sửa được số / ngày hoá đơn, số phiếu giao hàng
						và ghi chú.
					</CardDescription>
				)}
			</CardHeader>
			<CardForm onSubmit={() => form.handleSubmit()}>
				<CardContent>
					<FieldGroup>
						{gr.source_type === "DIRECT" && (
							<form.Field name="seller_name">
								{(field) => (
									<TextFormField
										field={field}
										label="Tên người bán"
										maxLength={255}
										disabled={draftOnly}
										description={
											gr.vendor ? undefined : "Bắt buộc khi không có NCC."
										}
									/>
								)}
							</form.Field>
						)}
						<div className="grid gap-4 sm:grid-cols-3">
							<form.Field name="invoice_no">
								{(field) => (
									<TextFormField
										field={field}
										label="Số hoá đơn"
										maxLength={50}
										disabled={!editable}
									/>
								)}
							</form.Field>
							<form.Field name="invoice_date">
								{(field) => (
									<TextFormField
										field={field}
										label="Ngày hoá đơn"
										type="date"
										disabled={!editable}
									/>
								)}
							</form.Field>
							<form.Field name="delivery_note_no">
								{(field) => (
									<TextFormField
										field={field}
										label="Số phiếu giao hàng"
										maxLength={50}
										disabled={!editable}
									/>
								)}
							</form.Field>
						</div>
						<div className="grid gap-4 sm:grid-cols-3">
							<form.Field name="received_at">
								{(field) => (
									<TextFormField
										field={field}
										label="Thời điểm nhận hàng"
										type="datetime-local"
										required
										disabled={draftOnly}
									/>
								)}
							</form.Field>
							<form.Field name="currency">
								{(field) => (
									<SelectFormField
										field={field}
										label="Loại tiền"
										options={currencyOptions}
										disabled={currencyLocked}
										description={
											isDraft && gr.lines.length > 0
												? "Chỉ đổi được khi phiếu chưa có dòng."
												: undefined
										}
									/>
								)}
							</form.Field>
							<form.Subscribe selector={(s) => s.values.currency}>
								{(currency) =>
									currency === "USD" &&
									(byPo ? (
										<RateFromOrders />
									) : (
										<form.Field name="exchange_rate">
											{(field) => (
												<TextFormField
													field={field}
													label="Tỉ giá"
													required
													inputMode="decimal"
													suffix="VND / USD"
													disabled={draftOnly}
												/>
											)}
										</form.Field>
									))
								}
							</form.Subscribe>
						</div>
						<div className="grid gap-4 sm:grid-cols-2">
							<form.Field name="extra_cost">
								{(field) => (
									<TextFormField
										field={field}
										label="Chi phí mua thêm"
										inputMode="decimal"
										placeholder="0"
										suffix={gr.currency}
										disabled={draftOnly}
										description="Phân bổ vào giá vốn các dòng theo giá trị khi ghi sổ."
									/>
								)}
							</form.Field>
							<form.Field name="extra_cost_notes">
								{(field) => (
									<TextFormField
										field={field}
										label="Ghi chú chi phí"
										maxLength={500}
										disabled={draftOnly}
									/>
								)}
							</form.Field>
						</div>
						<form.Field name="notes">
							{(field) => (
								<TextareaFormField
									field={field}
									label="Ghi chú phiếu"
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
									<Button
										variant="outline"
										disabled={!isDirty || isSubmitting}
										onClick={() => form.reset()}
									>
										Hoàn tác
									</Button>
									<Button type="submit" disabled={!isDirty || isSubmitting}>
										{isSubmitting && <Spinner />}
										Lưu thay đổi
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

function RateFromOrders() {
	return (
		<div className="space-y-1.5">
			<div className="text-sm font-medium">Tỉ giá</div>
			<p className="text-sm text-muted-foreground">
				Theo từng phiếu mua hàng, xem ở cột Thành tiền của từng dòng. Hoá đơn về
				có tỉ giá khác thì giá vốn tự điều chỉnh.
			</p>
		</div>
	);
}
