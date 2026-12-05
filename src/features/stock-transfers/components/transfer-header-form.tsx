import { useForm } from "@tanstack/react-form";
import { useNavigate } from "@tanstack/react-router";
import { useMemo } from "react";
import * as z from "zod";
import type { LotDetail } from "#/api/lot-api";
import type {
	StockTransferDetail,
	UpdateStockTransferInput,
} from "#/api/stock-transfer-api";
import type { StockBin } from "#/api/stock-types";
import { CardForm } from "#/components/common/card-form";
import {
	FormField,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { InfoCard } from "#/components/common/info-list";
import { StatusBadge } from "#/components/common/status-badge";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { Checkbox } from "#/components/ui/checkbox";
import { FieldGroup } from "#/components/ui/field";
import { Spinner } from "#/components/ui/spinner";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { binPath } from "#/features/stock-docs/components/line-cells";
import {
	docTimeNotFuture,
	lotStatusMap,
	transferBinTypesForLotStatus,
} from "#/features/stock-docs/constants";
import {
	BinCombobox,
	type BinOption,
} from "#/features/warehouse/components/warehouse-comboboxes";
import { binTypeMap } from "#/features/warehouse/constants";
import { applyServerErrors } from "#/lib/form-errors";
import {
	formatDateTime,
	formatNumber,
	fromDateTimeLocal,
	toDateTimeLocal,
} from "#/lib/format";
import { optionalTextSchema } from "#/lib/master-data";
import { useCreateTransfer, useTransferMutations } from "../hooks";

/** Một chỗ tồn (lô × vị trí) có thể chuyển, dùng để điền sẵn dòng khi tạo phiếu */
export type TransferPrefillRow = {
	key: string;
	lot: LotDetail;
	bin: StockBin;
	qty_base: string;
};

/** Các chỗ tồn của những lô đã chọn (vd từ danh sách lô "Chờ cất hàng") */
export function toPrefillRows(lots: LotDetail[]): TransferPrefillRow[] {
	return lots.flatMap((lot) =>
		lot.balances.map((b) => ({
			key: `${lot.id}:${b.bin.id}`,
			lot,
			bin: b.bin,
			qty_base: b.qty_base,
		})),
	);
}

/** Chỗ tồn cần chuyển: lô đang nằm ở loại vị trí không hợp trạng thái QC (vd đã duyệt còn ở tạm trữ) */
const misplaced = (row: TransferPrefillRow) =>
	!transferBinTypesForLotStatus[row.lot.status].includes(row.bin.bin_type);

/** Loại vị trí đến hợp với mọi lô đã chọn (giao các luật theo trạng thái QC) */
function commonBinTypes(rows: TransferPrefillRow[]) {
	const statuses = [...new Set(rows.map((r) => r.lot.status))];
	if (statuses.length === 0) return undefined;
	return transferBinTypesForLotStatus[statuses[0]].filter((t) =>
		statuses.every((s) => transferBinTypesForLotStatus[s].includes(t)),
	);
}

/**
 * Phần đầu phiếu chuyển kho. Không có `transfer` = tạo phiếu nháp; `prefill` = các chỗ tồn của lô
 * đã chọn → tick để thêm dòng chuyển hết lượng đó về một vị trí đến.
 */
export function TransferHeaderForm({
	transfer,
	prefill = [],
}: {
	transfer?: StockTransferDetail;
	prefill?: TransferPrefillRow[];
}) {
	const navigate = useNavigate();
	const canSave = usePermission(
		transfer ? "STOCK_TRANSFER_UPDATE" : "STOCK_TRANSFER_CREATE",
	);
	const create = useCreateTransfer();
	const { update } = useTransferMutations(transfer?.id ?? "");
	const editable = canSave && (!transfer || transfer.status === "DRAFT");

	const schema = useMemo(
		() =>
			z
				.object({
					transferred_at: z
						.string()
						.refine((v) => !transfer || !!v, "Vui lòng chọn thời điểm chuyển")
						.refine(
							docTimeNotFuture,
							"Thời điểm chuyển không được sau hiện tại",
						),
					reason: optionalTextSchema(255, "Lý do chuyển"),
					notes: optionalTextSchema(2000, "Ghi chú"),
					picked: z.array(z.string()),
					to_bin: z.custom<BinOption | null>(),
				})
				.superRefine((v, ctx) => {
					const rows = prefill.filter((r) => v.picked.includes(r.key));
					if (rows.length === 0) return;
					if (!v.to_bin) {
						ctx.addIssue({
							code: "custom",
							path: ["to_bin"],
							message: "Vui lòng chọn vị trí đến",
						});
						return;
					}
					const toBin = v.to_bin;
					if (
						rows.some(
							(r) =>
								!transferBinTypesForLotStatus[r.lot.status].includes(
									toBin.bin_type,
								),
						)
					)
						ctx.addIssue({
							code: "custom",
							path: ["to_bin"],
							message:
								"Loại vị trí đến không hợp trạng thái QC của một số lô đã chọn",
						});
					if (rows.some((r) => r.bin.id === toBin.id))
						ctx.addIssue({
							code: "custom",
							path: ["to_bin"],
							message: "Vị trí đến trùng vị trí đang chứa hàng",
						});
				}),
		[transfer, prefill],
	);

	const defaultPicked = useMemo(() => {
		const needMove = prefill.filter(misplaced);
		return (needMove.length > 0 ? needMove : prefill).map((r) => r.key);
	}, [prefill]);

	const form = useForm({
		defaultValues: {
			transferred_at: toDateTimeLocal(transfer?.transferred_at),
			reason: transfer?.reason ?? "",
			notes: transfer?.notes ?? "",
			picked: defaultPicked,
			to_bin: null as BinOption | null,
		},
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			const reason = value.reason.trim();
			const notes = value.notes.trim();
			try {
				if (!transfer) {
					const toBin = value.to_bin;
					const lines = toBin
						? prefill
								.filter((r) => value.picked.includes(r.key))
								.map((r) => ({
									lot_id: r.lot.id,
									from_bin_id: r.bin.id,
									to_bin_id: toBin.id,
									qty: r.qty_base,
								}))
						: [];
					const { data } = await create.mutateAsync({
						transferred_at: fromDateTimeLocal(value.transferred_at),
						reason: reason || null,
						notes: notes || null,
						lines,
					});
					toast.add({
						type: "success",
						title: `Đã tạo phiếu ${data.transfer_number}`,
						description:
							lines.length > 0
								? `Đã thêm ${data.lines.length} dòng. Kiểm tra rồi ghi sổ phiếu.`
								: "Thêm các dòng chuyển rồi ghi sổ phiếu.",
					});
					await navigate({
						to: "/stock-transfers/$transferId",
						params: { transferId: data.id },
						replace: true,
					});
					return;
				}
				const patch: UpdateStockTransferInput = {};
				if (value.transferred_at !== toDateTimeLocal(transfer.transferred_at))
					patch.transferred_at = fromDateTimeLocal(value.transferred_at);
				if (reason !== (transfer.reason ?? "")) patch.reason = reason;
				if (notes !== (transfer.notes ?? "")) patch.notes = notes;
				if (Object.keys(patch).length === 0) return;
				await update.mutateAsync(patch);
				toast.add({ type: "success", title: "Đã cập nhật phiếu" });
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	// Không sửa được (đã ghi sổ / đã huỷ / không có quyền): xem gọn, không hiện form khoá
	if (transfer && !editable)
		return (
			<InfoCard
				title="Thông tin phiếu"
				items={[
					{
						label: "Thời điểm chuyển",
						value: formatDateTime(transfer.transferred_at),
					},
					{ label: "Lý do chuyển", value: transfer.reason, wide: true },
					{ label: "Ghi chú", value: transfer.notes, wide: true },
				]}
			/>
		);

	return (
		<Card>
			<CardHeader>
				<CardTitle>Thông tin phiếu</CardTitle>
				<CardDescription>
					Chuyển hàng giữa các vị trí / kho. Vị trí đến phải hợp trạng thái QC
					của lô: chờ QC → tạm trữ; đã duyệt → lưu trữ; không đạt → trả hàng /
					huỷ.
				</CardDescription>
			</CardHeader>
			<CardForm onSubmit={() => form.handleSubmit()}>
				<CardContent>
					<FieldGroup>
						<div className="grid gap-4 sm:grid-cols-2">
							<form.Field name="transferred_at">
								{(field) => (
									<TextFormField
										field={field}
										label="Thời điểm chuyển"
										type="datetime-local"
										required={!!transfer}
										disabled={!editable}
										description={
											transfer ? undefined : "Bỏ trống = lúc tạo phiếu."
										}
									/>
								)}
							</form.Field>
							<form.Field name="reason">
								{(field) => (
									<TextFormField
										field={field}
										label="Lý do chuyển"
										maxLength={255}
										disabled={!editable}
										placeholder="vd Cất hàng đã duyệt QC"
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
									disabled={!editable}
								/>
							)}
						</form.Field>

						{!transfer && prefill.length > 0 && (
							<form.Subscribe selector={(s) => s.values.picked}>
								{(picked) => {
									const rows = prefill.filter((r) => picked.includes(r.key));
									const allowed = commonBinTypes(rows);
									// Vị trí đến chung: khoá khu vực sai loại khi các lô cùng loại hàng
									const itemTypes = new Set(
										rows.map((r) => r.lot.item.item_type),
									);
									const itemType =
										itemTypes.size === 1 ? [...itemTypes][0] : undefined;
									const toggle = (key: string, checked: boolean) =>
										form.setFieldValue(
											"picked",
											checked
												? [...picked, key]
												: picked.filter((k) => k !== key),
										);
									return (
										<div className="space-y-4 rounded-2xl border p-4">
											<div>
												<div className="font-medium">Hàng chuyển</div>
												<p className="text-sm text-muted-foreground">
													Tick các chỗ tồn cần chuyển — mỗi dòng chuyển hết
													lượng đang có về vị trí đến bên dưới. Sửa số lượng /
													vị trí từng dòng sau khi tạo phiếu.
												</p>
											</div>
											<ul className="max-h-80 divide-y overflow-y-auto rounded-xl border">
												{prefill.map((row) => (
													<li key={row.key}>
														<label
															htmlFor={`prefill-${row.key}`}
															className="flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-muted/50"
														>
															<Checkbox
																id={`prefill-${row.key}`}
																checked={picked.includes(row.key)}
																onCheckedChange={(next) =>
																	toggle(row.key, next)
																}
															/>
															<span className="min-w-0 flex-1">
																<span className="flex flex-wrap items-center gap-2">
																	<span className="font-mono text-sm">
																		{row.lot.lot_code}
																	</span>
																	<StatusBadge
																		status={row.lot.status}
																		map={lotStatusMap}
																	/>
																</span>
																<span className="block truncate text-xs text-muted-foreground">
																	{row.lot.item.code} — {row.lot.item.name}
																</span>
															</span>
															<span className="flex shrink-0 flex-col items-end gap-1 text-xs">
																<span className="font-mono">
																	{binPath(row.bin)}
																</span>
																<StatusBadge
																	status={row.bin.bin_type}
																	map={binTypeMap}
																/>
															</span>
															<span className="w-28 shrink-0 text-right text-sm tabular-nums">
																{formatNumber(row.qty_base)}{" "}
																{row.lot.item.base_uom_code}
															</span>
														</label>
													</li>
												))}
											</ul>
											{rows.length > 0 && allowed?.length === 0 ? (
												<p className="text-sm text-destructive">
													Các lô đã chọn khác trạng thái QC nên không có loại vị
													trí đến chung — chỉ tick các lô cùng trạng thái.
												</p>
											) : (
												<form.Field name="to_bin">
													{(field) => (
														<FormField
															field={field}
															label="Vị trí đến"
															required={rows.length > 0}
														>
															<BinCombobox
																id={field.name}
																value={field.state.value}
																onChange={field.handleChange}
																allowedTypes={allowed}
																itemType={itemType}
																isBinDisabled={(b) =>
																	rows.some((r) => r.bin.id === b.id)
																}
																disabled={rows.length === 0}
																invalid={field.state.meta.errors.length > 0}
															/>
														</FormField>
													)}
												</form.Field>
											)}
										</div>
									);
								}}
							</form.Subscribe>
						)}
					</FieldGroup>
				</CardContent>
				{editable && (
					<CardFooter className="justify-end gap-2">
						<form.Subscribe
							selector={(s) => [s.isDirty, s.isSubmitting] as const}
						>
							{([isDirty, isSubmitting]) => (
								<>
									{transfer && (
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
										disabled={(!!transfer && !isDirty) || isSubmitting}
									>
										{isSubmitting && <Spinner />}
										{transfer ? "Lưu thay đổi" : "Tạo phiếu nháp"}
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
