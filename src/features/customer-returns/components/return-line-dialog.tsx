import { useForm } from "@tanstack/react-form";
import { useQuery } from "@tanstack/react-query";
import * as z from "zod";
import type {
	CustomerReturnDetail,
	CustomerReturnLine,
	ReturnableLine,
	UpdateReturnLineInput,
} from "#/api/customer-return-api";
import { CodeName } from "#/components/common/code-name";
import { FormDialog } from "#/components/common/form-dialog";
import {
	FormField,
	SelectFormField,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { LoadError } from "#/components/common/load-error";
import { Skeleton } from "#/components/ui/skeleton";
import { toast } from "#/components/ui/toast";
import { UnitSelect } from "#/features/items/components/unit-select";
import { itemDetailQueryOptions } from "#/features/items/queries";
import { QTY_LIMIT, QTY_MESSAGE } from "#/features/stock-docs/constants";
import {
	BinCombobox,
	type BinOption,
} from "#/features/warehouse/components/warehouse-comboboxes";
import { dec } from "#/lib/decimal";
import { applyServerErrors } from "#/lib/form-errors";
import { formatNumber } from "#/lib/format";
import {
	decimalSchema,
	normalizeDecimal,
	optionalTextSchema,
	sameDecimal,
} from "#/lib/master-data";
import { useReturnMutations } from "../hooks";
import { returnableQueryOptions } from "../queries";
import { remainingToReturn, returnQtyProblem } from "../return-lines";

const schema = z.object({
	issue_line_id: z.string().min(1, "Vui lòng chọn hàng khách trả"),
	uom_id: z.string().min(1, "Vui lòng chọn đơn vị"),
	qty: decimalSchema(QTY_LIMIT, QTY_MESSAGE),
	bin: z
		.custom<BinOption | null>()
		.refine((v) => !!v, "Vui lòng chọn vị trí hàng trả"),
	notes: optionalTextSchema(500, "Ghi chú dòng"),
});

export function ReturnLineDialog({
	open,
	onOpenChange,
	ret,
	line,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	ret: CustomerReturnDetail;
	line?: CustomerReturnLine;
}) {
	const { addLine, updateLine } = useReturnMutations(ret.id);
	const returnable = useQuery({
		...returnableQueryOptions(ret.issue.id),
		enabled: open,
	});
	const choices = (returnable.data ?? [])
		.map((l) => ({
			line: l,
			remaining: remainingToReturn(l, ret.lines, line?.id),
		}))
		.filter(
			(c) =>
				c.line.issue_line_id === line?.issue_line_id ||
				!dec.isZero(c.remaining),
		);

	const form = useForm({
		defaultValues: {
			issue_line_id: line?.issue_line_id ?? "",
			uom_id: line?.uom_id ?? "",
			qty: line?.qty ?? "",
			bin: (line?.bin ?? null) as BinOption | null,
			notes: line?.notes ?? "",
		},
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			const bin = value.bin as BinOption;
			const qty = normalizeDecimal(value.qty);
			const notes = value.notes.trim();
			try {
				if (!line) {
					await addLine.mutateAsync({
						issue_line_id: value.issue_line_id,
						storage_bin_id: bin.id,
						uom_id: value.uom_id,
						qty,
						notes: notes || null,
					});
					toast.add({ type: "success", title: "Đã thêm dòng" });
				} else {
					const patch: UpdateReturnLineInput = {};
					if (bin.id !== line.bin.id) patch.storage_bin_id = bin.id;
					if (value.uom_id !== line.uom_id) patch.uom_id = value.uom_id;
					if (!sameDecimal(qty, line.qty)) patch.qty = qty;
					if (notes !== (line.notes ?? "")) patch.notes = notes;
					if (Object.keys(patch).length > 0)
						await updateLine.mutateAsync({ lineId: line.id, input: patch });
					toast.add({
						type: "success",
						title: `Đã cập nhật dòng ${line.line_no}`,
					});
				}
				onOpenChange(false);
				form.reset();
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	return (
		<FormDialog
			open={open}
			onOpenChange={onOpenChange}
			form={form}
			title={line ? `Dòng ${line.line_no}` : "Thêm hàng khách trả"}
			description={`Hàng đã giao trong phiếu xuất ${ret.issue.issue_number}.`}
			submitLabel={line ? "Lưu" : "Thêm dòng"}
			className="sm:max-w-xl"
		>
			{returnable.isPending ? (
				<Skeleton className="h-16 w-full" />
			) : !returnable.data ? (
				<LoadError
					error={returnable.error}
					fallback="Không tải được các dòng của phiếu xuất"
					onRetry={() => returnable.refetch()}
				/>
			) : choices.length === 0 ? (
				<p className="text-sm text-muted-foreground">
					Phiếu đã có đủ hàng khách còn giữ, không thêm được dòng nào nữa.
				</p>
			) : (
				<form.Field
					name="issue_line_id"
					listeners={{
						onChange: ({ value }) => {
							const picked = choices.find(
								(c) => c.line.issue_line_id === value,
							);
							if (picked) form.setFieldValue("uom_id", picked.line.uom_id);
							form.setFieldValue("bin", null);
						},
					}}
				>
					{(field) => (
						<SelectFormField
							field={field}
							label="Hàng khách trả"
							required
							disabled={!!line}
							options={choices.map(({ line: l, remaining }) => ({
								value: l.issue_line_id,
								label: (
									<CodeName
										name={l.item.name}
										code={l.item.code}
										note={`lô ${l.lot.lot_code} · dòng ${l.line_no}`}
									/>
								),
								description: `Còn giữ ${formatNumber(remaining)} ${l.item.base_uom_code}`,
							}))}
						/>
					)}
				</form.Field>
			)}

			<form.Subscribe selector={(s) => s.values.issue_line_id}>
				{(issueLineId) => {
					const choice = choices.find(
						(c) => c.line.issue_line_id === issueLineId,
					);
					const source = choice?.line;
					return (
						<>
							<div className="grid gap-4 sm:grid-cols-2">
								<form.Field name="qty">
									{(field) => (
										<TextFormField
											field={field}
											label="Số lượng trả"
											required
											inputMode="decimal"
										/>
									)}
								</form.Field>
								<form.Field name="uom_id">
									{(field) => (
										<FormField field={field} label="Đơn vị" required>
											<UnitSelect
												id={field.name}
												itemId={source?.item.id ?? line?.item.id}
												value={field.state.value}
												onChange={field.handleChange}
												current={
													source
														? { id: source.uom_id, code: source.uom_code }
														: undefined
												}
												invalid={field.state.meta.errors.length > 0}
											/>
										</FormField>
									)}
								</form.Field>
							</div>
							{choice && (
								<form.Subscribe
									selector={(s) => [s.values.qty, s.values.uom_id] as const}
								>
									{([qty, uomId]) => (
										<QtyHint
											line={choice.line}
											remaining={choice.remaining}
											qty={qty}
											uomId={uomId}
										/>
									)}
								</form.Subscribe>
							)}
							<form.Field name="bin">
								{(field) => (
									<FormField field={field} label="Vị trí hàng trả" required>
										<BinCombobox
											id={field.name}
											value={field.state.value}
											onChange={field.handleChange}
											allowedTypes={["RETURNS"]}
											itemType={source?.item.item_type ?? line?.item.item_type}
											invalid={field.state.meta.errors.length > 0}
										/>
									</FormField>
								)}
							</form.Field>
						</>
					);
				}}
			</form.Subscribe>
			<form.Field name="notes">
				{(field) => (
					<TextareaFormField
						field={field}
						label="Ghi chú dòng"
						rows={2}
						maxLength={500}
					/>
				)}
			</form.Field>
		</FormDialog>
	);
}

function QtyHint({
	line,
	remaining,
	qty,
	uomId,
}: {
	line: ReturnableLine;
	remaining: string;
	qty: string;
	uomId: string;
}) {
	const item = useQuery({
		...itemDetailQueryOptions(line.item.id),
		enabled: uomId !== line.uom_id,
	});
	const factor =
		uomId === line.uom_id
			? line.conversion_factor
			: item.data?.units.find((u) => u.uom.id === uomId)?.factor_to_base;
	const problem =
		qty.trim() && factor
			? returnQtyProblem(qty, factor, remaining, line.item.base_uom_code)
			: undefined;
	return problem ? (
		<p className="text-sm text-destructive">{problem}</p>
	) : (
		<p className="text-sm text-muted-foreground">
			Khách còn giữ {formatNumber(remaining)} {line.item.base_uom_code}.
		</p>
	);
}
