import { useForm } from "@tanstack/react-form";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import * as z from "zod";
import { CardForm } from "#/components/common/card-form";
import {
	FormField,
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
import { docTimeNotFuture } from "#/features/stock-docs/constants";
import {
	SaleIssueCombobox,
	type SaleIssueOption,
} from "#/features/stock-issues/components/sale-issue-combobox";
import type { BinOption } from "#/features/warehouse/components/warehouse-comboboxes";
import { applyServerErrors } from "#/lib/form-errors";
import { formatDateTime, fromDateTimeLocal } from "#/lib/format";
import { optionalTextSchema } from "#/lib/master-data";
import { useCreateReturn } from "../hooks";
import { returnableQueryOptions } from "../queries";
import {
	pickReturnBin,
	type ReturnDrafts,
	returnLineInputs,
	returnRows,
	rowsToReturn,
} from "../return-lines";
import { ReturnRows } from "./return-rows";

const reasonSchema = z
	.string()
	.trim()
	.min(1, "Vui lòng ghi lý do khách trả")
	.max(500, "Lý do trả tối đa 500 ký tự");

const schema = z
	.object({
		issue: z
			.custom<SaleIssueOption | null>()
			.refine((v) => !!v, "Vui lòng chọn phiếu xuất bán"),
		returned_at: z
			.string()
			.refine(docTimeNotFuture, "Thời điểm trả không được sau hiện tại"),
		reason: reasonSchema,
		notes: optionalTextSchema(2000, "Ghi chú"),
		drafts: z.custom<ReturnDrafts<BinOption>>(),
	})
	.superRefine((v, ctx) => {
		const issuedAt = v.issue?.issued_at;
		const at = fromDateTimeLocal(v.returned_at);
		if (at && issuedAt && new Date(at) < new Date(issuedAt))
			ctx.addIssue({
				code: "custom",
				path: ["returned_at"],
				message: `Thời điểm trả không được trước lúc xuất (${formatDateTime(issuedAt)})`,
			});
	});

export function NewReturnForm({ issue }: { issue?: SaleIssueOption }) {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const create = useCreateReturn();

	const form = useForm({
		defaultValues: {
			issue: (issue ?? null) as SaleIssueOption | null,
			returned_at: "",
			reason: "",
			notes: "",
			drafts: {} as ReturnDrafts<BinOption>,
		},
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			const picked = value.issue as SaleIssueOption;
			try {
				const lines = await queryClient.ensureQueryData(
					returnableQueryOptions(picked.id),
				);
				const rows = rowsToReturn(returnRows(lines, value.drafts));
				const problem = rows.some((r) => r.qtyProblem || r.binProblem)
					? "Kiểm tra lại số lượng và vị trí của các dòng trả"
					: rows.length === 0
						? "Nhập số lượng trả cho ít nhất một dòng"
						: undefined;
				if (problem) {
					toast.add({ type: "error", title: problem });
					return;
				}
				const { data } = await create.mutateAsync({
					issue_id: picked.id,
					returned_at: fromDateTimeLocal(value.returned_at),
					reason: value.reason.trim(),
					notes: value.notes.trim() || null,
					lines: returnLineInputs(rows),
				});
				toast.add({
					type: "success",
					title: `Đã tạo phiếu ${data.return_number}`,
					description: "Kiểm tra lại rồi ghi sổ để nhập hàng trả vào kho.",
				});
				await navigate({
					to: "/customer-returns/$returnId",
					params: { returnId: data.id },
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
				<CardTitle>Thông tin phiếu</CardTitle>
				<CardDescription>
					Hàng trả nhập lại đúng lô đã xuất, vào vị trí hàng trả và giữ ở đó tới
					khi QC quyết định.
				</CardDescription>
			</CardHeader>
			<CardForm onSubmit={() => form.handleSubmit()}>
				<CardContent>
					<FieldGroup>
						<div className="grid gap-4 sm:grid-cols-2">
							<form.Field
								name="issue"
								listeners={{
									onChange: () => form.setFieldValue("drafts", {}),
								}}
							>
								{(field) => (
									<FormField
										field={field}
										label="Phiếu xuất bán"
										required
										description={
											field.state.value?.customer
												? `Khách hàng: ${field.state.value.customer.name}`
												: "Khách chỉ trả được hàng đã giao trong phiếu này."
										}
									>
										<SaleIssueCombobox
											id={field.name}
											value={field.state.value}
											onChange={field.handleChange}
											invalid={field.state.meta.errors.length > 0}
										/>
									</FormField>
								)}
							</form.Field>
							<form.Field name="returned_at">
								{(field) => (
									<TextFormField
										field={field}
										label="Thời điểm trả"
										type="datetime-local"
										description="Bỏ trống = lúc tạo phiếu."
									/>
								)}
							</form.Field>
						</div>
						<form.Field name="reason">
							{(field) => (
								<TextFormField
									field={field}
									label="Lý do khách trả"
									required
									maxLength={500}
								/>
							)}
						</form.Field>
						<form.Field name="notes">
							{(field) => (
								<TextareaFormField
									field={field}
									label="Ghi chú"
									maxLength={2000}
								/>
							)}
						</form.Field>
						<form.Subscribe selector={(s) => s.values.issue?.id}>
							{(issueId) =>
								issueId && (
									<form.Field name="drafts">
										{(field) => (
											<ReturnableLines
												issueId={issueId}
												drafts={field.state.value}
												onChange={field.handleChange}
											/>
										)}
									</form.Field>
								)
							}
						</form.Subscribe>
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

function ReturnableLines({
	issueId,
	drafts,
	onChange,
}: {
	issueId: string;
	drafts: ReturnDrafts<BinOption>;
	onChange: (
		update: (prev: ReturnDrafts<BinOption>) => ReturnDrafts<BinOption>,
	) => void;
}) {
	const lines = useQuery(returnableQueryOptions(issueId));
	if (lines.isPending) return <Skeleton className="h-28 w-full rounded-2xl" />;
	if (!lines.data)
		return (
			<LoadError
				error={lines.error}
				fallback="Không tải được các dòng của phiếu xuất"
				onRetry={() => lines.refetch()}
			/>
		);
	const rows = returnRows(lines.data, drafts);
	return (
		<div className="space-y-3">
			<div>
				<p className="text-sm font-medium">Hàng khách trả</p>
				<p className="text-sm text-muted-foreground">
					Nhập số lượng ở những dòng khách trả, bỏ trống dòng không trả. Muốn
					nhập theo đơn vị khác thì sửa dòng sau khi tạo phiếu.
				</p>
			</div>
			{rows.length > 0 ? (
				<ReturnRows
					rows={rows}
					onQtyChange={(id, qty) =>
						onChange((prev) => ({ ...prev, [id]: { ...prev[id], qty } }))
					}
					onBinChange={(id, bin) =>
						onChange((prev) => pickReturnBin(lines.data, prev, id, bin))
					}
				/>
			) : (
				<p className="text-sm text-muted-foreground">
					Khách đã trả hết hàng của phiếu xuất này.
				</p>
			)}
		</div>
	);
}
