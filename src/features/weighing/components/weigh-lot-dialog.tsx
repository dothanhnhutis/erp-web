import { useForm } from "@tanstack/react-form";
import { useQuery } from "@tanstack/react-query";
import { useRef } from "react";
import * as z from "zod";
import type { ItemUnit } from "#/api/item-api";
import type {
	WeighingMaterial,
	WeighOutcome,
} from "#/api/production-order-api";
import { CodeName, WRAP_SELECT } from "#/components/common/code-name";
import { FormDialog } from "#/components/common/form-dialog";
import { CellField, TextFormField } from "#/components/common/form-fields";
import { Button } from "#/components/ui/button";
import { Field, FieldLabel } from "#/components/ui/field";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { toast } from "#/components/ui/toast";
import { UnitSelect } from "#/features/items/components/unit-select";
import { itemDetailQueryOptions } from "#/features/items/queries";
import {
	type LotBinOption,
	LotBinSelect,
} from "#/features/lots/components/lot-combobox";
import type { ScanPrefill } from "#/features/scan/prefill";
import { binPath } from "#/features/stock-docs/components/line-cells";
import { QTY_LIMIT, QTY_MESSAGE } from "#/features/stock-docs/constants";
import { dec } from "#/lib/decimal";
import { applyServerErrors } from "#/lib/form-errors";
import { formatNumber } from "#/lib/format";
import { decimalSchema, normalizeDecimal } from "#/lib/master-data";
import { useWeighingMutations } from "../hooks";
import {
	defaultUnit,
	firstNeeded,
	fromBase,
	needOf,
	toBase,
	weighResult,
} from "../progress";

const schema = z.object({
	material_id: z.string(),
	bin: z
		.custom<LotBinOption | null>()
		.refine((b) => !!b, "Chọn vị trí đang lấy hàng"),
	qty: decimalSchema(QTY_LIMIT, QTY_MESSAGE),
	uom_id: z.string(),
});

type Props = {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	orderId: string;
	scan: ScanPrefill;
	materials: WeighingMaterial[];
	onSaved: (outcome: WeighOutcome, scanNext: boolean) => void;
};

export function WeighLotDialog(props: Props) {
	const detail = useQuery(itemDetailQueryOptions(props.scan.lot.item.id));
	if (detail.isPending) return null;
	return <WeighLotForm {...props} units={detail.data?.units ?? []} />;
}

const phaseLabel = (m: WeighingMaterial) =>
	`${m.phase_code ? `Pha ${m.phase_code} · ` : ""}dòng ${m.line_no}`;

function WeighLotForm({
	open,
	onOpenChange,
	orderId,
	scan,
	materials,
	onSaved,
	units,
}: Props & { units: ItemUnit[] }) {
	const { weigh } = useWeighingMutations(orderId);
	const scanNext = useRef(true);
	const { lot } = scan;
	const first = firstNeeded(materials);
	const unitFor = (m: WeighingMaterial | undefined) =>
		defaultUnit(m ? needOf(m) : "0", units)?.uom.id ?? "";

	const form = useForm({
		defaultValues: {
			material_id: first?.id ?? "",
			bin: scan.from,
			qty: "",
			uom_id: unitFor(first),
		},
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			try {
				const { data } = await weigh.mutateAsync({
					lot_id: lot.id,
					storage_bin_id: value.bin?.bin.id ?? "",
					material_id: value.material_id || undefined,
					uom_id: value.uom_id || undefined,
					qty: normalizeDecimal(value.qty),
				});
				toast.add({
					type: "success",
					title: `Đã lưu ${formatNumber(value.qty)} ${unitOf(value.uom_id).code} ${lot.item.name}`,
					description:
						data.dropped_lines > 0
							? `Nguyên liệu đã đủ, bỏ ${data.dropped_lines} dòng lô khác chưa cân trong phiếu.`
							: undefined,
				});
				onOpenChange(false);
				onSaved(data, scanNext.current);
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	const unitOf = (uomId: string) => {
		const unit = units.find((u) => u.uom.id === uomId);
		return {
			code: unit?.uom.code ?? lot.item.base_uom_code,
			factor: unit?.factor_to_base ?? "1",
		};
	};
	const materialOf = (id: string) => materials.find((m) => m.id === id);

	return (
		<FormDialog
			open={open}
			onOpenChange={onOpenChange}
			form={form}
			title="Nhập số cân"
			description={
				<CodeName
					name={lot.item.name}
					code={lot.item.code}
					note={`Lô ${lot.lot_code}${scan.packageCode ? ` · thùng ${scan.packageCode}` : ""}`}
				/>
			}
			submitLabel="Lưu và quét tiếp"
			footerStart={
				<form.Subscribe selector={(s) => s.isSubmitting}>
					{(submitting) => (
						<Button
							type="button"
							variant="ghost"
							disabled={submitting}
							onClick={async () => {
								scanNext.current = false;
								await form.handleSubmit();
								scanNext.current = true;
							}}
						>
							Chỉ lưu
						</Button>
					)}
				</form.Subscribe>
			}
		>
			{materials.length > 1 && (
				<form.Field name="material_id">
					{(field) => (
						<Field>
							<FieldLabel htmlFor={field.name}>Cân cho pha nào</FieldLabel>
							<Select<string | null>
								value={field.state.value || null}
								onValueChange={(id) => {
									field.handleChange(id ?? "");
									if (!form.getFieldValue("qty"))
										form.setFieldValue("uom_id", unitFor(materialOf(id ?? "")));
								}}
								items={materials.map((m) => ({
									value: m.id,
									label: phaseLabel(m),
								}))}
							>
								<SelectTrigger id={field.name} className={WRAP_SELECT}>
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									{materials.map((m) => (
										<SelectItem key={m.id} value={m.id}>
											<CodeName
												name={phaseLabel(m)}
												note={`còn cần ${formatNumber(needOf(m))} ${m.item.base_uom_code}`}
											/>
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</Field>
					)}
				</form.Field>
			)}

			<form.Subscribe
				selector={(s) => [s.values.material_id, s.values.uom_id] as const}
			>
				{([materialId, uomId]) => {
					const m = materialOf(materialId);
					if (!m) return null;
					const { code, factor } = unitOf(uomId);
					return (
						<dl className="grid grid-cols-3 gap-2 text-center">
							{(
								[
									["Định mức", m.required_qty_base],
									["Đã cân", m.taken_qty_base],
									["Còn cần", needOf(m)],
								] as const
							).map(([label, qty], i) => (
								<div
									key={label}
									className={
										i === 2
											? "rounded-xl border border-primary/40 bg-primary/5 px-1 py-2"
											: "rounded-xl border px-1 py-2"
									}
								>
									<dt className="text-xs text-muted-foreground">{label}</dt>
									<dd className="font-semibold break-words tabular-nums">
										{formatNumber(fromBase(qty, factor))}{" "}
										<span className="text-xs font-normal">{code}</span>
									</dd>
								</div>
							))}
						</dl>
					);
				}}
			</form.Subscribe>

			<form.Field name="bin">
				{(field) => (
					<Field>
						<FieldLabel htmlFor={field.name}>Lấy hàng ở</FieldLabel>
						{scan.bins.length === 1 && field.state.value ? (
							<div className="text-sm">
								<span className="font-mono">
									{binPath(field.state.value.bin)}
								</span>{" "}
								<span className="text-muted-foreground">
									· tồn {formatNumber(field.state.value.qty_base)}{" "}
									{lot.item.base_uom_code}
								</span>
							</div>
						) : (
							<CellField field={field}>
								<LotBinSelect
									id={field.name}
									lotId={lot.id}
									value={field.state.value}
									onChange={field.handleChange}
									allowedTypes={["PRESERVATION"]}
									invalid={field.state.meta.errors.length > 0}
								/>
							</CellField>
						)}
					</Field>
				)}
			</form.Field>

			<div className="grid grid-cols-[minmax(0,1fr)_7rem] items-start gap-3">
				<form.Field name="qty">
					{(field) => (
						<TextFormField
							field={field}
							label="Số cân"
							required
							inputMode="decimal"
						/>
					)}
				</form.Field>
				<form.Field name="uom_id">
					{(field) => (
						<Field>
							<FieldLabel htmlFor={field.name}>Đơn vị</FieldLabel>
							<UnitSelect
								id={field.name}
								itemId={lot.item.id}
								value={field.state.value}
								onChange={field.handleChange}
								symbolOnly
							/>
						</Field>
					)}
				</form.Field>
			</div>

			<form.Subscribe selector={(s) => s.values}>
				{({ qty, uom_id, material_id, bin }) => {
					const m = materialOf(material_id);
					const { code, factor } = unitOf(uom_id);
					const result = m && weighResult(needOf(m), qty, factor);
					if (!result) return null;
					const diff = `${formatNumber(fromBase(result.diffBase, factor))} ${code}`;
					const short =
						bin?.qty_base !== undefined &&
						dec.gt(toBase(qty, factor), bin.qty_base);
					return (
						<div className="space-y-1 text-sm">
							{result.tone === "over" ? (
								<p className="font-medium text-amber-700 dark:text-amber-400">
									Dư {diff} so với định mức, vẫn lưu được.
								</p>
							) : result.tone === "under" ? (
								<p className="text-muted-foreground">
									Sau lần này còn thiếu {diff}.
								</p>
							) : (
								<p className="text-emerald-700 dark:text-emerald-400">
									Vừa đủ định mức.
								</p>
							)}
							{short && (
								<p className="text-destructive">
									Nhiều hơn tồn của lô ở vị trí này.
								</p>
							)}
						</div>
					);
				}}
			</form.Subscribe>
		</FormDialog>
	);
}
