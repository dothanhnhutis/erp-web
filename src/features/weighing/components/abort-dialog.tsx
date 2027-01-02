import { useForm } from "@tanstack/react-form";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import * as z from "zod";
import { isFetchAPIError } from "#/api/api";
import globalServices from "#/api/global";
import type {
	ProductionOrderDetail,
	WeighingLine,
} from "#/api/production-order-api";
import { CodeName } from "#/components/common/code-name";
import { FormDialog } from "#/components/common/form-dialog";
import {
	CellField,
	CellInput,
	TextareaFormField,
} from "#/components/common/form-fields";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { useOrderMutations } from "#/features/production-orders/hooks";
import { productionOrderKeys } from "#/features/production-orders/queries";
import { binPath } from "#/features/stock-docs/components/line-cells";
import { transferBinTypesForLotStatus } from "#/features/stock-docs/constants";
import {
	BinCombobox,
	type BinOption,
} from "#/features/warehouse/components/warehouse-comboboxes";
import { dec } from "#/lib/decimal";
import { applyServerErrors, getErrorMessage } from "#/lib/form-errors";
import { formatDateTime, formatNumber, userName } from "#/lib/format";
import { isValidDecimal, normalizeDecimal } from "#/lib/master-data";

const RETURN_LIMIT = { scale: 3, intDigits: 12, allowZero: true };

type Row = { line: WeighingLine; qty: string; bin: BinOption | null };

export const abortRows = (lines: readonly WeighingLine[]): Row[] =>
	lines
		.filter((l) => dec.sign(l.left_qty_base) > 0)
		.map((line) => ({ line, qty: line.left_qty, bin: line.bin }));

const schema = z.object({
	reason: z
		.string()
		.trim()
		.min(1, "Nhập lý do huỷ mẻ")
		.max(500, "Lý do tối đa 500 ký tự"),
	rows: z.array(z.custom<Row>()).superRefine((rows, ctx) => {
		rows.forEach((r, i) => {
			if (!isValidDecimal(r.qty, RETURN_LIMIT))
				ctx.addIssue({
					code: "custom",
					path: [i, "qty"],
					message: "Nhập số từ 0 trở lên, tối đa 3 chữ số thập phân",
				});
			else if (dec.gt(r.qty, r.line.left_qty))
				ctx.addIssue({
					code: "custom",
					path: [i, "qty"],
					message: `Tối đa ${formatNumber(r.line.left_qty)}`,
				});
			if (!r.bin && dec.sign(r.qty) > 0)
				ctx.addIssue({
					code: "custom",
					path: [i, "bin"],
					message: "Chọn vị trí trả về",
				});
		});
	}),
});

type Props = {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	order: ProductionOrderDetail;
};

export function AbortDialog(props: Props) {
	const weighing = useQuery({
		queryKey: [...productionOrderKeys.all, "abort", props.order.id],
		queryFn: async () =>
			(await globalServices.productionOrder.weighing(props.order.id)).data,
		enabled: props.open,
		staleTime: 0,
		gcTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
	});
	if (!weighing.data || weighing.isFetching) return null;
	return (
		<AbortForm
			key={weighing.dataUpdatedAt}
			{...props}
			rows={abortRows(weighing.data.lines)}
			onChanged={() => void weighing.refetch()}
		/>
	);
}

function AbortForm({
	open,
	onOpenChange,
	order,
	rows,
	onChanged,
}: Props & { rows: Row[]; onChanged: () => void }) {
	const navigate = useNavigate();
	const { abort } = useOrderMutations(order.id);
	const canPickBin = usePermission("WAREHOUSE_VIEW");
	const form = useForm({
		defaultValues: { reason: "", rows },
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			try {
				await abort.mutateAsync({
					reason: value.reason.trim(),
					lines: value.rows.map((r) => ({
						issue_line_id: r.line.id,
						return_qty: normalizeDecimal(r.qty),
						storage_bin_id: r.bin?.id,
					})),
				});
				toast.add({
					type: "success",
					title: `Đã huỷ mẻ ${order.order_number}`,
					description: "Lịch sử cân vẫn xem được ở tab Cân.",
				});
				onOpenChange(false);
				await navigate({
					to: "/production-orders/$orderId",
					params: { orderId: order.id },
					search: { tab: "weighing" },
					replace: true,
				});
			} catch (error) {
				if (isFetchAPIError(error) && error.status === 409) {
					toast.add({ type: "error", title: getErrorMessage(error) });
					onChanged();
				} else applyServerErrors(form, error);
			}
		},
	});

	return (
		<FormDialog
			open={open}
			onOpenChange={onOpenChange}
			form={form}
			title={`Huỷ mẻ đang cân ${order.order_number}?`}
			description="Nguyên liệu trả lại kho được cộng về tồn, phần còn lại ghi là hỏng bỏ. Hàng đang giữ được nhả ra và lệnh chuyển sang đã huỷ, không mở lại được."
			submitLabel="Huỷ mẻ"
			cancelLabel="Đóng"
			className="sm:max-w-3xl"
		>
			<form.Field name="reason">
				{(field) => (
					<TextareaFormField
						field={field}
						label="Lý do huỷ"
						required
						rows={2}
						maxLength={500}
					/>
				)}
			</form.Field>
			{rows.length === 0 ? (
				<p className="text-sm text-muted-foreground">
					Chưa có nguyên liệu nào đã cân cần trả lại kho.
				</p>
			) : (
				<div className="space-y-3">
					<p className="text-sm">
						<b>{rows.length}</b> lần cân. Mặc định trả lại kho toàn bộ; cái nào
						đổ, hỏng thì giảm số trả lại.
					</p>
					{rows.map(({ line }, i) => (
						<div key={line.id} className="space-y-2 rounded-xl border p-3">
							<div className="flex flex-wrap items-start justify-between gap-2">
								<CodeName
									name={line.item.name}
									code={line.item.code}
									note={`Lô ${line.lot.lot_code} · ${line.issue_number}`}
								/>
								<div className="text-sm max-sm:w-full sm:text-right">
									<b className="tabular-nums">
										{formatNumber(line.left_qty)} {line.uom_code}
									</b>
									<div className="text-xs text-muted-foreground">
										{line.weighed_by
											? `${userName(line.weighed_by)} · ${formatDateTime(line.weighed_at)}`
											: "Xuất không qua cân"}
									</div>
								</div>
							</div>
							<div className="grid items-start gap-2 sm:grid-cols-[10rem_minmax(0,1fr)]">
								<form.Field name={`rows[${i}].qty`}>
									{(field) => (
										<div className="space-y-1">
											<div className="text-xs text-muted-foreground">
												Trả lại kho ({line.uom_code})
											</div>
											<CellInput
												field={field}
												inputMode="decimal"
												aria-label={`Trả lại kho ${line.item.code} lô ${line.lot.lot_code}`}
											/>
											<Lost line={line} qty={field.state.value} />
										</div>
									)}
								</form.Field>
								<form.Field name={`rows[${i}].bin`}>
									{(field) => (
										<div className="space-y-1">
											<div className="text-xs text-muted-foreground">
												Trả về vị trí
											</div>
											{canPickBin ? (
												<CellField field={field}>
													<BinCombobox
														id={field.name}
														value={field.state.value}
														onChange={field.handleChange}
														allowedTypes={
															transferBinTypesForLotStatus[line.lot.status]
														}
														itemType={line.item.item_type}
														invalid={field.state.meta.errors.length > 0}
													/>
												</CellField>
											) : (
												<div className="py-2 font-mono text-sm">
													{binPath(line.bin)}
												</div>
											)}
										</div>
									)}
								</form.Field>
							</div>
						</div>
					))}
				</div>
			)}
		</FormDialog>
	);
}

function Lost({ line, qty }: { line: WeighingLine; qty: string }) {
	if (!isValidDecimal(qty, RETURN_LIMIT)) return null;
	const lost = dec.sub(line.left_qty, qty);
	if (dec.sign(lost) <= 0) return null;
	return (
		<p className="text-xs font-medium text-destructive">
			Hỏng bỏ {formatNumber(lost)} {line.uom_code}
		</p>
	);
}
