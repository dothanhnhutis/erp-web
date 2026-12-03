import { useForm } from "@tanstack/react-form";
import { PencilIcon, PlusIcon } from "lucide-react";
import * as z from "zod";
import type { ItemDetail, ItemUnit } from "#/api/item-api";
import type { Uom } from "#/api/uom-api";
import { DeleteAction } from "#/components/common/delete-action";
import { FormDialog } from "#/components/common/form-dialog";
import { TextFormField } from "#/components/common/form-fields";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { Field, FieldError, FieldLabel } from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "#/components/ui/table";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { UomCombobox } from "#/features/uoms/components/uom-combobox";
import { useDialogState } from "#/hooks/use-dialog-state";
import { applyServerErrors, toFieldErrors } from "#/lib/form-errors";
import { formatNumber } from "#/lib/format";
import {
	decimalSchema,
	isValidDecimal,
	normalizeDecimal,
} from "#/lib/master-data";
import { useConversionMutations } from "../hooks";

const FACTOR_LIMIT = { scale: 6, intDigits: 12 };

const sourceLabel: Record<ItemUnit["source"], string> = {
	BASE: "Đơn vị chính",
	STANDARD: "Tự quy đổi",
	CONVERSION: "Khai báo riêng",
};

/**
 * Đơn vị nhập số lượng được cho hàng hoá:
 * - đơn vị chính + đơn vị cùng nhóm (tự quy đổi theo tỉ lệ chuẩn),
 * - đơn vị khác nhóm (thùng, chai...) khai báo hệ số riêng cho hàng này.
 */
export function ConversionsCard({ item }: { item: ItemDetail }) {
	const canEdit = usePermission("ITEM_UPDATE");
	const dialog = useDialogState<ItemUnit>();
	const { remove } = useConversionMutations(item.id);
	const base = item.base_uom;

	return (
		<Card>
			<CardHeader className="flex flex-row items-start justify-between gap-4">
				<div className="space-y-1.5">
					<CardTitle>Đơn vị & quy đổi</CardTitle>
					<CardDescription>
						Đơn vị cùng nhóm với {base.code} được tự quy đổi. Đơn vị khác nhóm
						(thùng, chai, bao...) cần khai báo hệ số cho riêng hàng này.
					</CardDescription>
				</div>
				{canEdit && (
					<Button variant="outline" onClick={dialog.openCreate}>
						<PlusIcon />
						Thêm quy đổi
					</Button>
				)}
			</CardHeader>
			<CardContent>
				<div className="overflow-hidden rounded-2xl border">
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>Đơn vị</TableHead>
								<TableHead>Quy đổi</TableHead>
								<TableHead>Nguồn</TableHead>
								<TableHead className="w-24" />
							</TableRow>
						</TableHeader>
						<TableBody>
							{item.units.map((unit) => (
								<TableRow key={unit.uom.id}>
									<TableCell>
										<span className="font-mono text-xs">{unit.uom.code}</span>{" "}
										<span className="text-muted-foreground">
											{unit.uom.name}
										</span>
										{!unit.uom.is_active && (
											<span className="ml-2 text-xs text-muted-foreground">
												(đã tắt)
											</span>
										)}
									</TableCell>
									<TableCell>
										{unit.source === "BASE"
											? "—"
											: `1 ${unit.uom.code} = ${formatNumber(unit.factor_to_base)} ${base.code}`}
									</TableCell>
									<TableCell>
										<Badge
											variant={
												unit.source === "CONVERSION" ? "secondary" : "outline"
											}
										>
											{sourceLabel[unit.source]}
										</Badge>
									</TableCell>
									<TableCell className="text-right">
										{canEdit && unit.source === "CONVERSION" && (
											<div className="flex justify-end">
												<Button
													variant="ghost"
													size="icon-sm"
													aria-label={`Sửa hệ số ${unit.uom.code}`}
													onClick={() => dialog.openEdit(unit)}
												>
													<PencilIcon />
												</Button>
												<DeleteAction
													size="sm"
													iconOnly
													title={`Xoá quy đổi ${unit.uom.code}?`}
													description={`Sau khi xoá không nhập được số lượng của ${item.code} theo ${unit.uom.code} nữa. Chứng từ cũ giữ nguyên hệ số đã ghi.`}
													successMessage="Đã xoá quy đổi"
													onDelete={() => remove.mutateAsync(unit.uom.id)}
												/>
											</div>
										)}
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				</div>
			</CardContent>

			<ConversionDialog
				key={dialog.key}
				open={dialog.open}
				onOpenChange={dialog.onOpenChange}
				item={item}
				unit={dialog.target ?? undefined}
			/>
		</Card>
	);
}

function ConversionDialog({
	open,
	onOpenChange,
	item,
	unit,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	item: ItemDetail;
	/** Có = sửa hệ số của đơn vị này */
	unit?: ItemUnit;
}) {
	const { save } = useConversionMutations(item.id);
	const base = item.base_uom;

	const form = useForm({
		defaultValues: {
			uom: null as Uom | null,
			factor: unit?.factor_to_base ?? "",
		},
		validators: {
			onSubmit: z.object({
				uom: unit
					? z.custom<Uom | null>()
					: z.custom<Uom | null>().refine((v) => !!v, "Vui lòng chọn đơn vị"),
				factor: decimalSchema(
					FACTOR_LIMIT,
					"Hệ số phải lớn hơn 0, tối đa 12 chữ số phần nguyên và 6 chữ số thập phân",
				),
			}),
		},
		onSubmit: async ({ value }) => {
			const uomId = unit?.uom.id ?? (value.uom as Uom).id;
			try {
				await save.mutateAsync({
					uomId,
					factor: normalizeDecimal(value.factor),
				});
				toast.add({ type: "success", title: "Đã lưu quy đổi" });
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
			title={unit ? `Hệ số quy đổi ${unit.uom.code}` : "Thêm quy đổi"}
			description={`Đơn vị chính của ${item.code}: ${base.code} (${base.name}).`}
		>
			{unit ? (
				<Field>
					<FieldLabel>Đơn vị</FieldLabel>
					<Input value={`${unit.uom.code} — ${unit.uom.name}`} disabled />
				</Field>
			) : (
				<form.Field name="uom">
					{(field) => (
						<Field data-invalid={field.state.meta.errors.length > 0}>
							<FieldLabel htmlFor={field.name}>
								Đơn vị<span className="text-destructive">*</span>
							</FieldLabel>
							<UomCombobox
								id={field.name}
								value={field.state.value}
								onChange={field.handleChange}
								// Cùng nhóm với đơn vị chính đã tự quy đổi (BE trả 422)
								excludeDimension={base.dimension}
								invalid={field.state.meta.errors.length > 0}
							/>
							<FieldError errors={toFieldErrors(field.state.meta.errors)} />
						</Field>
					)}
				</form.Field>
			)}
			<form.Subscribe selector={(s) => s.values.uom}>
				{(uom) => {
					const code = unit?.uom.code ?? uom?.code ?? "đơn vị";
					return (
						<form.Field name="factor">
							{(field) => (
								<TextFormField
									field={field}
									label={`1 ${code} bằng`}
									required
									inputMode="decimal"
									placeholder="VD: 25"
									suffix={base.code}
									description={
										isValidDecimal(field.state.value, FACTOR_LIMIT)
											? `1 ${code} = ${formatNumber(normalizeDecimal(field.state.value))} ${base.code}`
											: undefined
									}
								/>
							)}
						</form.Field>
					);
				}}
			</form.Subscribe>
		</FormDialog>
	);
}
