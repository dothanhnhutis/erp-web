import { useForm } from "@tanstack/react-form";
import { Link, useNavigate } from "@tanstack/react-router";
import * as z from "zod";
import type {
	StockIssueDetail,
	UpdateStockIssueInput,
} from "#/api/stock-issue-api";
import type { IssueType, VendorRef } from "#/api/stock-types";
import { CardForm } from "#/components/common/card-form";
import {
	FormField,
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
import { Field, FieldGroup, FieldLabel } from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import { Spinner } from "#/components/ui/spinner";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import {
	ProductionOrderCombobox,
	type ProductionOrderOption,
} from "#/features/production-orders/components/production-order-combobox";
import {
	docTimeNotFuture,
	issueTypeLabels,
	issueTypeOptions,
} from "#/features/stock-docs/constants";
import { VendorCombobox } from "#/features/vendors/components/vendor-combobox";
import { applyServerErrors } from "#/lib/form-errors";
import {
	formatDateTime,
	fromDateTimeLocal,
	toDateTimeLocal,
} from "#/lib/format";
import { optionalTextSchema } from "#/lib/master-data";
import { useCreateIssue, useIssueMutations } from "../hooks";

const counterpartyLabel = (type: string) =>
	type === "SALE"
		? "Khách hàng / bên nhận"
		: type === "RETURN_VENDOR"
			? "Bên nhận (NCC ngoài danh mục)"
			: "Bên nhận";

/**
 * Phần đầu phiếu xuất kho. Không có `issue` = tạo phiếu nháp rồi chuyển sang trang chi tiết
 * (`addLotId`: mở sẵn dialog thêm dòng cho lô đó; `defaultOrder`: lệnh chọn sẵn khi mở từ lệnh
 * sản xuất). Loại phiếu / lệnh sản xuất không đổi được sau khi tạo.
 */
export function IssueHeaderForm({
	issue,
	addLotId,
	defaultType,
	defaultOrder,
}: {
	issue?: StockIssueDetail;
	addLotId?: string;
	defaultType?: IssueType;
	defaultOrder?: ProductionOrderOption;
}) {
	const navigate = useNavigate();
	const canSave = usePermission(
		issue ? "STOCK_ISSUE_UPDATE" : "STOCK_ISSUE_CREATE",
	);
	const create = useCreateIssue();
	const { update } = useIssueMutations(issue?.id ?? "");
	const editable = canSave && (!issue || issue.status === "DRAFT");

	const schema = z
		.object({
			issue_type: z.string().min(1, "Vui lòng chọn loại xuất"),
			production_order: z.custom<ProductionOrderOption | null>(),
			vendor: z.custom<VendorRef | null>(),
			counterparty: optionalTextSchema(255, "Bên nhận"),
			issued_at: z
				.string()
				.refine((v) => !issue || !!v, "Vui lòng chọn thời điểm xuất")
				.refine(docTimeNotFuture, "Thời điểm xuất không được sau hiện tại"),
			reason: optionalTextSchema(255, "Lý do xuất"),
			notes: optionalTextSchema(2000, "Ghi chú"),
		})
		.superRefine((v, ctx) => {
			if (!issue && v.issue_type === "PRODUCTION" && !v.production_order)
				ctx.addIssue({
					code: "custom",
					path: ["production_order"],
					message: "Xuất sản xuất phải chọn lệnh sản xuất",
				});
			if (
				v.issue_type === "RETURN_VENDOR" &&
				!v.vendor &&
				!v.counterparty.trim()
			)
				ctx.addIssue({
					code: "custom",
					path: ["vendor"],
					message: "Trả NCC phải chọn nhà cung cấp hoặc ghi bên nhận",
				});
		});

	const form = useForm({
		defaultValues: {
			issue_type: (issue?.issue_type ?? defaultType ?? "") as string,
			production_order: (issue?.production_order ??
				defaultOrder ??
				null) as ProductionOrderOption | null,
			vendor: (issue?.vendor ?? null) as VendorRef | null,
			counterparty: issue?.counterparty ?? "",
			issued_at: toDateTimeLocal(issue?.issued_at),
			reason: issue?.reason ?? "",
			notes: issue?.notes ?? "",
		},
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			const type = value.issue_type as IssueType;
			const counterparty =
				type === "PRODUCTION" ? "" : value.counterparty.trim();
			const vendorId =
				type === "RETURN_VENDOR" ? (value.vendor?.id ?? null) : null;
			const reason = value.reason.trim();
			const notes = value.notes.trim();
			try {
				if (!issue) {
					const { data } = await create.mutateAsync({
						issue_type: type,
						production_order_id:
							type === "PRODUCTION" ? value.production_order?.id : undefined,
						vendor_id: vendorId ?? undefined,
						counterparty: counterparty || null,
						issued_at: fromDateTimeLocal(value.issued_at),
						reason: reason || null,
						notes: notes || null,
					});
					toast.add({
						type: "success",
						title: `Đã tạo phiếu ${data.issue_number}`,
						description: "Thêm các dòng xuất rồi ghi sổ phiếu.",
					});
					await navigate({
						to: "/stock-issues/$issueId",
						params: { issueId: data.id },
						search: { add_lot: addLotId },
						replace: true,
					});
					return;
				}
				const patch: UpdateStockIssueInput = {};
				if (vendorId !== (issue.vendor?.id ?? null)) patch.vendor_id = vendorId;
				if (counterparty !== (issue.counterparty ?? ""))
					patch.counterparty = counterparty;
				if (value.issued_at !== toDateTimeLocal(issue.issued_at))
					patch.issued_at = fromDateTimeLocal(value.issued_at);
				if (reason !== (issue.reason ?? "")) patch.reason = reason;
				if (notes !== (issue.notes ?? "")) patch.notes = notes;
				if (Object.keys(patch).length === 0) return;
				await update.mutateAsync(patch);
				toast.add({ type: "success", title: "Đã cập nhật phiếu" });
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	// Không sửa được (đã ghi sổ / đã huỷ / không có quyền): xem gọn, không hiện form khoá
	if (issue && !editable)
		return (
			<InfoCard
				title="Thông tin phiếu"
				items={[
					{ label: "Loại xuất", value: issueTypeLabels[issue.issue_type] },
					{ label: "Thời điểm xuất", value: formatDateTime(issue.issued_at) },
					issue.production_order && {
						label: "Lệnh sản xuất",
						value: (
							<Link
								to="/production-orders/$orderId"
								params={{ orderId: issue.production_order.id }}
								className="font-mono underline-offset-4 hover:underline"
							>
								{issue.production_order.order_number}
							</Link>
						),
					},
					issue.vendor && {
						label: "Nhà cung cấp",
						value: `${issue.vendor.code} — ${issue.vendor.name}`,
					},
					!!issue.counterparty && {
						label: "Bên nhận",
						value: issue.counterparty,
					},
					{ label: "Lý do xuất", value: issue.reason, wide: true },
					{ label: "Ghi chú", value: issue.notes, wide: true },
				]}
			/>
		);

	return (
		<Card>
			<CardHeader>
				<CardTitle>Thông tin phiếu</CardTitle>
				<CardDescription>
					Dòng xuất có thể bỏ trống lô / vị trí để hệ thống chọn theo FEFO (hết
					hạn trước xuất trước). Xuất sản xuất / bán chỉ lấy lô đã duyệt, còn
					hạn, ở vị trí lưu trữ.
				</CardDescription>
			</CardHeader>
			<CardForm onSubmit={() => form.handleSubmit()}>
				<CardContent>
					<FieldGroup>
						<div className="grid gap-4 sm:grid-cols-2">
							{issue ? (
								<Field>
									<FieldLabel>Loại xuất</FieldLabel>
									<Input value={issueTypeLabels[issue.issue_type]} disabled />
								</Field>
							) : (
								<form.Field name="issue_type">
									{(field) => (
										<SelectFormField
											field={field}
											label="Loại xuất"
											required
											options={issueTypeOptions}
											description="Không đổi được sau khi tạo phiếu."
										/>
									)}
								</form.Field>
							)}
							<form.Field name="issued_at">
								{(field) => (
									<TextFormField
										field={field}
										label="Thời điểm xuất"
										type="datetime-local"
										required={!!issue}
										disabled={!editable}
										description={
											issue ? undefined : "Bỏ trống = lúc tạo phiếu."
										}
									/>
								)}
							</form.Field>
						</div>

						<form.Subscribe selector={(s) => s.values.issue_type}>
							{(type) => (
								<>
									{type === "PRODUCTION" &&
										(issue ? (
											<Field>
												<FieldLabel>Lệnh sản xuất</FieldLabel>
												<Input
													value={
														issue.production_order
															? `${issue.production_order.order_number} — mẻ ${issue.production_order.batch_no}`
															: "—"
													}
													disabled
												/>
											</Field>
										) : (
											<form.Field name="production_order">
												{(field) => (
													<FormField
														field={field}
														label="Lệnh sản xuất"
														required
														description="Lệnh đã phát / đang sản xuất. Không đổi được sau khi tạo phiếu."
													>
														<ProductionOrderCombobox
															id={field.name}
															value={field.state.value}
															onChange={field.handleChange}
															invalid={field.state.meta.errors.length > 0}
														/>
													</FormField>
												)}
											</form.Field>
										))}
									{type && type !== "PRODUCTION" && (
										<div className="grid gap-4 sm:grid-cols-2">
											{type === "RETURN_VENDOR" && (
												<form.Field name="vendor">
													{(field) => (
														<FormField field={field} label="Nhà cung cấp">
															<VendorCombobox
																id={field.name}
																value={field.state.value}
																onChange={field.handleChange}
																activeOnly={false}
																clearable
																disabled={!editable}
																invalid={field.state.meta.errors.length > 0}
															/>
														</FormField>
													)}
												</form.Field>
											)}
											<form.Field name="counterparty">
												{(field) => (
													<TextFormField
														field={field}
														label={counterpartyLabel(type)}
														maxLength={255}
														disabled={!editable}
													/>
												)}
											</form.Field>
										</div>
									)}
								</>
							)}
						</form.Subscribe>

						<form.Field name="reason">
							{(field) => (
								<TextFormField
									field={field}
									label="Lý do xuất"
									maxLength={255}
									disabled={!editable}
								/>
							)}
						</form.Field>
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
									{issue && (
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
										disabled={(!!issue && !isDirty) || isSubmitting}
									>
										{isSubmitting && <Spinner />}
										{issue ? "Lưu thay đổi" : "Tạo phiếu nháp"}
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
