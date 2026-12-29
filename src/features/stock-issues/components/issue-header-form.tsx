import { useForm } from "@tanstack/react-form";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import * as z from "zod";
import type { CustomerRef } from "#/api/customer-api";
import type {
	IssueLineInput,
	StockIssueDetail,
	UpdateStockIssueInput,
} from "#/api/stock-issue-api";
import type { IssueType, VendorRef } from "#/api/stock-types";
import { CardForm } from "#/components/common/card-form";
import { CodeName } from "#/components/common/code-name";
import {
	FormField,
	SelectFormField,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { InfoCard } from "#/components/common/info-list";
import { WarningBox } from "#/components/common/warning-box";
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
import { CustomerCombobox } from "#/features/customers/components/customer-combobox";
import { CustomerLink } from "#/features/customers/components/customer-link";
import { useLoadShipInfo } from "#/features/customers/hooks";
import {
	ProductionOrderCombobox,
	type ProductionOrderOption,
} from "#/features/production-orders/components/production-order-combobox";
import {
	SalesOrderCombobox,
	type SalesOrderOption,
} from "#/features/sales-orders/components/sales-order-combobox";
import { SoLink } from "#/features/sales-orders/components/so-link";
import {
	type DeliveryDrafts,
	deliveryRequests,
	deliveryRows,
} from "#/features/sales-orders/delivery";
import { soDetailQueryOptions } from "#/features/sales-orders/queries";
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
import { pickSaleLines } from "../sale-picks";
import { SaleOrderLines } from "./sale-order-lines";

const counterpartyLabel = (type: string) =>
	type === "SALE"
		? "Bên nhận đã ghi trước đây"
		: type === "RETURN_VENDOR"
			? "Bên nhận (NCC ngoài danh mục)"
			: "Bên nhận";

export function IssueHeaderForm({
	issue,
	addLotId,
	defaultType,
	defaultOrder,
	defaultSalesOrder,
}: {
	issue?: StockIssueDetail;
	addLotId?: string;
	defaultType?: IssueType;
	defaultOrder?: ProductionOrderOption;
	defaultSalesOrder?: SalesOrderOption;
}) {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const canViewSalesOrders = usePermission("SALES_ORDER_VIEW");
	const loadShipInfo = useLoadShipInfo();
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
			customer: z.custom<CustomerRef | null>(),
			sales_order: z.custom<SalesOrderOption | null>(),
			ship_address: optionalTextSchema(500, "Địa chỉ giao"),
			drafts: z.custom<DeliveryDrafts>(),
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
			if (v.issue_type === "SALE" && !v.customer)
				ctx.addIssue({
					code: "custom",
					path: ["customer"],
					message: "Xuất bán phải chọn khách hàng",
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
			customer: (issue?.customer ??
				defaultSalesOrder?.customer ??
				null) as CustomerRef | null,
			sales_order: (issue?.sales_order ??
				defaultSalesOrder ??
				null) as SalesOrderOption | null,
			ship_address:
				issue?.ship_address ?? defaultSalesOrder?.ship_address ?? "",
			drafts: {} as DeliveryDrafts,
			counterparty: issue?.counterparty ?? "",
			issued_at: toDateTimeLocal(issue?.issued_at),
			reason: issue?.reason ?? "",
			notes: issue?.notes ?? "",
		},
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			const type = value.issue_type as IssueType;
			const isSale = type === "SALE";
			const counterparty =
				type === "PRODUCTION" || (isSale && !issue)
					? ""
					: value.counterparty.trim();
			const shipAddress = value.ship_address.trim();
			const vendorId =
				type === "RETURN_VENDOR" ? (value.vendor?.id ?? null) : null;
			const reason = value.reason.trim();
			const notes = value.notes.trim();
			try {
				if (!issue) {
					const issuedAt = fromDateTimeLocal(value.issued_at);
					let lines: IssueLineInput[] | undefined;
					let problems: string[] = [];
					if (isSale && value.sales_order) {
						const order = await queryClient.ensureQueryData(
							soDetailQueryOptions(value.sales_order.id),
						);
						const rows = deliveryRows(order.lines, value.drafts);
						if (rows.some((row) => row.problem)) {
							toast.add({
								type: "error",
								title: "Kiểm tra lại số lượng xuất của các dòng",
							});
							return;
						}
						const requests = deliveryRequests(rows);
						if (requests.length > 0) {
							const picked = await pickSaleLines(requests, issuedAt);
							if (picked.lines.length === 0) {
								toast.add({
									type: "error",
									title: "Không có lô nào xuất được cho các dòng đã chọn",
									description: `${picked.problems.join("; ")}. Bỏ chọn hết các dòng nếu vẫn muốn tạo phiếu nháp.`,
								});
								return;
							}
							lines = picked.lines;
							problems = picked.problems;
						}
					}
					const { data } = await create.mutateAsync({
						issue_type: type,
						production_order_id:
							type === "PRODUCTION" ? value.production_order?.id : undefined,
						vendor_id: vendorId ?? undefined,
						customer_id: isSale ? value.customer?.id : undefined,
						sales_order_id: isSale ? value.sales_order?.id : undefined,
						ship_address: isSale ? shipAddress || null : undefined,
						counterparty: counterparty || null,
						issued_at: issuedAt,
						reason: reason || null,
						notes: notes || null,
						lines,
					});
					toast.add({
						type: problems.length > 0 ? "warning" : "success",
						title: `Đã tạo phiếu ${data.issue_number}`,
						description:
							problems.length > 0
								? `Chưa đủ hàng: ${problems.join("; ")}`
								: lines
									? `Đã điền ${data.lines.length} dòng từ đơn bán. Kiểm tra lô rồi ghi sổ.`
									: "Thêm các dòng xuất rồi ghi sổ phiếu.",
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
				if (isSale) {
					if (value.customer && value.customer.id !== issue.customer?.id)
						patch.customer_id = value.customer.id;
					if (shipAddress !== (issue.ship_address ?? ""))
						patch.ship_address = shipAddress;
				}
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

	const pickCustomer = async (customer: CustomerRef) => {
		const info = await loadShipInfo(customer);
		const { values } = form.state;
		if (values.customer?.id === customer.id && !values.sales_order)
			form.setFieldValue("ship_address", info.ship_address);
	};

	const pickSalesOrder = (order: SalesOrderOption | null) => {
		form.setFieldValue("sales_order", order);
		form.setFieldValue("drafts", {});
		if (!order) return;
		if (order.customer) form.setFieldValue("customer", order.customer);
		form.setFieldValue("ship_address", order.ship_address ?? "");
	};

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
						value: (
							<CodeName name={issue.vendor.name} code={issue.vendor.code} />
						),
					},
					issue.customer && {
						label: "Khách hàng",
						value: (
							<CodeName
								name={<CustomerLink customer={issue.customer} />}
								code={issue.customer.code}
							/>
						),
					},
					issue.sales_order && {
						label: "Đơn bán",
						value: <SoLink order={issue.sales_order} />,
					},
					!!issue.ship_address && {
						label: "Địa chỉ giao",
						value: issue.ship_address,
						wide: true,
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
					hạn trước xuất trước). Khi xuất sản xuất / bán, hệ thống chỉ tự chọn
					lô đã duyệt, còn hạn, ở vị trí lưu trữ.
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
									{type === "SALE" && (
										<>
											{issue && !issue.customer && (
												<WarningBox>
													Phiếu nháp này chưa có khách hàng trong danh mục
													{issue.counterparty
														? ` (trước đây ghi "${issue.counterparty}")`
														: ""}
													. Chọn khách hàng và lưu lại thì mới ghi sổ được.
												</WarningBox>
											)}
											<form.Subscribe
												selector={(s) =>
													[s.values.customer, s.values.sales_order] as const
												}
											>
												{([customer, salesOrder]) => (
													<>
														<div className="grid gap-4 sm:grid-cols-2">
															<form.Field name="customer">
																{(field) => (
																	<FormField
																		field={field}
																		label="Khách hàng"
																		required
																		description={
																			salesOrder
																				? "Lấy theo đơn bán."
																				: undefined
																		}
																	>
																		<CustomerCombobox
																			id={field.name}
																			value={field.state.value}
																			onChange={(next) => {
																				const changed =
																					next?.id !== field.state.value?.id;
																				field.handleChange(next);
																				if (next && changed)
																					void pickCustomer(next);
																			}}
																			disabled={!editable || !!salesOrder}
																			invalid={
																				field.state.meta.errors.length > 0
																			}
																		/>
																	</FormField>
																)}
															</form.Field>
															{issue ? (
																issue.sales_order && (
																	<Field>
																		<FieldLabel>Đơn bán</FieldLabel>
																		<div className="flex min-h-9 items-center text-sm">
																			<SoLink order={issue.sales_order} />
																		</div>
																	</Field>
																)
															) : canViewSalesOrders ? (
																<form.Field name="sales_order">
																	{(field) => (
																		<FormField
																			field={field}
																			label="Đơn bán"
																			description="Bỏ trống nếu xuất không theo đơn. Không đổi được sau khi tạo phiếu."
																		>
																			<SalesOrderCombobox
																				id={field.name}
																				customerId={customer?.id}
																				value={field.state.value}
																				onChange={pickSalesOrder}
																				clearable
																				invalid={
																					field.state.meta.errors.length > 0
																				}
																			/>
																		</FormField>
																	)}
																</form.Field>
															) : null}
														</div>
														<form.Field name="ship_address">
															{(field) => (
																<TextFormField
																	field={field}
																	label="Địa chỉ giao"
																	maxLength={500}
																	disabled={!editable}
																/>
															)}
														</form.Field>
														{!issue && salesOrder && (
															<form.Field name="drafts">
																{(field) => (
																	<SaleOrderLines
																		key={salesOrder.id}
																		orderId={salesOrder.id}
																		drafts={field.state.value}
																		onChange={(lineId, patch) =>
																			field.handleChange((prev) => ({
																				...prev,
																				[lineId]: { ...prev[lineId], ...patch },
																			}))
																		}
																	/>
																)}
															</form.Field>
														)}
													</>
												)}
											</form.Subscribe>
										</>
									)}
									{type &&
										type !== "PRODUCTION" &&
										(type !== "SALE" || !!issue?.counterparty) && (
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
