import { useForm } from "@tanstack/react-form";
import { useQueries } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useMemo } from "react";
import * as z from "zod";
import type { LowStockItem } from "#/api/stock-api";
import type { VendorRef } from "#/api/vendor-api";
import { FormDialog } from "#/components/common/form-dialog";
import { FormField } from "#/components/common/form-fields";
import { Button } from "#/components/ui/button";
import { Checkbox } from "#/components/ui/checkbox";
import { FieldError } from "#/components/ui/field";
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
import { itemDetailQueryOptions } from "#/features/items/queries";
import {
	PRICE_LIMIT,
	QTY_LIMIT,
	VAT_LIMIT,
} from "#/features/purchase-orders/constants";
import { useCreatePo } from "#/features/purchase-orders/hooks";
import { VendorCombobox } from "#/features/vendors/components/vendor-combobox";
import { vendorsListQueryOptions } from "#/features/vendors/queries";
import { dec } from "#/lib/decimal";
import { applyServerErrors, toFieldErrors } from "#/lib/form-errors";
import { formatNumber } from "#/lib/format";
import {
	isValidDecimal,
	normalizeDecimal,
	toOptionalDecimal,
} from "#/lib/master-data";

/** Tối đa số hàng đưa vào một PO từ màn cảnh báo */
export const MAX_PO_ITEMS = 30;

type Line = {
	include: boolean;
	qty: string;
	unit_price: string;
	vat_rate_pct: string;
};

/** Lượng gợi ý → ô nhập (làm tròn lên 3 chữ số thập phân, giới hạn SL của PO) */
function suggestedQty(value: string) {
	if (dec.sign(value) <= 0) return "";
	const cut = dec.trunc(value, 3);
	return dec.lt(cut, value) ? dec.add(cut, "0.001") : cut;
}

/**
 * Tạo PO nháp cho các hàng dưới tồn tối thiểu: chọn NCC, SL điền sẵn lượng nên đặt (đơn vị cơ sở),
 * nhập đơn giá. Hàng không có trong danh sách hàng của NCC bị khoá (BE từ chối).
 */
export function CreatePoDialog({
	open,
	onOpenChange,
	items,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	items: LowStockItem[];
}) {
	const navigate = useNavigate();
	const create = useCreatePo();

	// NCC cung cấp từng hàng (tối đa 100 NCC / hàng; quá thì coi như không biết → để BE kiểm)
	const vendorLists = useQueries({
		queries: items.map((i) => ({
			...vendorsListQueryOptions({ item_id: i.item.id, page_size: 100 }),
			enabled: open,
		})),
	});
	// Đơn vị cơ sở (id) của từng hàng cho dòng PO
	const details = useQueries({
		queries: items.map((i) => ({
			...itemDetailQueryOptions(i.item.id),
			enabled: open,
		})),
	});

	/** `undefined` = chưa biết (đang tải / quá nhiều NCC) */
	const supplies = (index: number, vendor: VendorRef | null) => {
		const data = vendorLists[index]?.data;
		if (!vendor || !data || data.pagination.total > data.items.length)
			return undefined;
		return data.items.some((v) => v.id === vendor.id);
	};

	/** NCC cung cấp được mọi hàng đã chọn (gợi ý nhanh) */
	const vendorsForAll = useMemo(() => {
		if (vendorLists.some((q) => !q.data)) return [];
		const [first, ...rest] = vendorLists.map((q) => q.data?.items ?? []);
		return (first ?? []).filter((v) =>
			rest.every((list) => list.some((o) => o.id === v.id)),
		);
	}, [vendorLists]);

	const schema = z
		.object({
			vendor: z
				.custom<VendorRef | null>()
				.refine((v) => !!v, "Vui lòng chọn nhà cung cấp"),
			lines: z.array(z.custom<Line>()),
		})
		.superRefine((v, ctx) => {
			if (!v.lines.some((l) => l.include))
				ctx.addIssue({
					code: "custom",
					path: ["vendor"],
					message: "Chọn ít nhất một hàng để đặt",
				});
			v.lines.forEach((l, i) => {
				if (!l.include) return;
				if (supplies(i, v.vendor) === false)
					ctx.addIssue({
						code: "custom",
						path: ["lines", i, "include"],
						message: "NCC này không cung cấp hàng này",
					});
				if (!isValidDecimal(l.qty, QTY_LIMIT))
					ctx.addIssue({
						code: "custom",
						path: ["lines", i, "qty"],
						message: "SL > 0, tối đa 3 chữ số thập phân",
					});
				if (!isValidDecimal(l.unit_price, PRICE_LIMIT))
					ctx.addIssue({
						code: "custom",
						path: ["lines", i, "unit_price"],
						message: "Nhập đơn giá (≥ 0, tối đa 4 chữ số thập phân)",
					});
				if (
					l.vat_rate_pct.trim() &&
					(!isValidDecimal(l.vat_rate_pct, VAT_LIMIT) ||
						dec.gt(l.vat_rate_pct, 100))
				)
					ctx.addIssue({
						code: "custom",
						path: ["lines", i, "vat_rate_pct"],
						message: "VAT từ 0 đến 100%",
					});
			});
		});

	const form = useForm({
		defaultValues: {
			vendor: null as VendorRef | null,
			lines: items.map<Line>((i) => ({
				include: true,
				qty: suggestedQty(i.suggested_order_qty_base),
				unit_price: "",
				vat_rate_pct: "",
			})),
		},
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			const vendor = value.vendor as VendorRef;
			const lines = value.lines.flatMap((l, i) => {
				if (!l.include) return [];
				const uomId = details[i]?.data?.base_uom.id;
				if (!uomId) return [];
				return [
					{
						item_id: items[i].item.id,
						uom_id: uomId,
						ordered_qty: normalizeDecimal(l.qty),
						unit_price: normalizeDecimal(l.unit_price),
						vat_rate_pct: toOptionalDecimal(l.vat_rate_pct) ?? "0",
					},
				];
			});
			if (lines.length !== value.lines.filter((l) => l.include).length) {
				toast.add({
					type: "error",
					title: "Chưa tải xong đơn vị của hàng, thử lại sau giây lát",
				});
				return;
			}
			try {
				const { data } = await create.mutateAsync({
					vendor_id: vendor.id,
					lines,
				});
				toast.add({
					type: "success",
					title: `Đã tạo phiếu mua hàng nháp ${data.po_number}`,
					description: "Kiểm tra lại rồi xác nhận phiếu để gửi NCC.",
				});
				onOpenChange(false);
				await navigate({
					to: "/purchase-orders/$poId",
					params: { poId: data.id },
				});
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	/** Ô số trong bảng dòng (không có nhãn riêng; lỗi hiện ngay dưới ô) */
	const lineInput = (
		name:
			| `lines[${number}].qty`
			| `lines[${number}].unit_price`
			| `lines[${number}].vat_rate_pct`,
		{ suffix, placeholder }: { suffix?: string; placeholder?: string } = {},
	) => (
		<TableCell className="align-top">
			<form.Field name={name}>
				{(field) => (
					<div className="space-y-1">
						<div className="flex items-center gap-1">
							<Input
								id={field.name}
								inputMode="decimal"
								value={field.state.value}
								placeholder={placeholder}
								onBlur={field.handleBlur}
								onChange={(e) => field.handleChange(e.target.value)}
								aria-invalid={field.state.meta.errors.length > 0}
							/>
							{suffix && (
								<span className="text-xs text-muted-foreground">{suffix}</span>
							)}
						</div>
						<FieldError errors={toFieldErrors(field.state.meta.errors)} />
					</div>
				)}
			</form.Field>
		</TableCell>
	);

	return (
		<FormDialog
			open={open}
			onOpenChange={onOpenChange}
			form={form}
			title="Tạo phiếu mua hàng"
			description="Tạo PO nháp (VND, ngày đặt hôm nay) cho các hàng dưới tồn tối thiểu. Số lượng theo đơn vị cơ sở; sửa tiếp trên trang phiếu."
			submitLabel="Tạo PO nháp"
			className="sm:max-w-4xl"
		>
			<form.Field
				name="vendor"
				listeners={{
					// Bỏ chọn sẵn các hàng NCC mới không cung cấp
					onChange: ({ value }) =>
						items.forEach((_, i) => {
							if (supplies(i, value) === false)
								form.setFieldValue(`lines[${i}].include`, false);
						}),
				}}
			>
				{(field) => (
					<FormField
						field={field}
						label="Nhà cung cấp"
						required
						description={
							vendorsForAll.length > 0 ? (
								<span className="flex flex-wrap items-center gap-1">
									Cung cấp đủ các hàng:
									{vendorsForAll.slice(0, 5).map((v) => (
										<Button
											key={v.id}
											type="button"
											size="xs"
											variant="outline"
											onClick={() => field.handleChange(v)}
										>
											{v.code}
										</Button>
									))}
								</span>
							) : undefined
						}
					>
						<VendorCombobox
							id={field.name}
							value={field.state.value}
							onChange={field.handleChange}
							invalid={field.state.meta.errors.length > 0}
						/>
					</FormField>
				)}
			</form.Field>

			<form.Subscribe selector={(s) => s.values.vendor}>
				{(vendor) => (
					<div className="overflow-x-auto rounded-2xl border">
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead className="w-10" />
									<TableHead>Hàng hoá</TableHead>
									<TableHead className="text-right">Nên đặt</TableHead>
									<TableHead className="w-36">SL đặt</TableHead>
									<TableHead className="w-40">Đơn giá (VND)</TableHead>
									<TableHead className="w-24">VAT %</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{items.map((row, i) => {
									const supplied = supplies(i, vendor);
									return (
										<TableRow key={row.item.id}>
											<TableCell>
												<form.Field name={`lines[${i}].include`}>
													{(field) => (
														<Checkbox
															aria-label={`Đặt ${row.item.code}`}
															checked={field.state.value}
															disabled={supplied === false}
															onCheckedChange={(checked) =>
																field.handleChange(checked)
															}
														/>
													)}
												</form.Field>
											</TableCell>
											<TableCell>
												<div className="font-medium">{row.item.name}</div>
												<div className="font-mono text-xs text-muted-foreground">
													{row.item.code}
												</div>
												{supplied === false && (
													<div className="text-xs text-destructive">
														Không có trong danh sách hàng của NCC này
													</div>
												)}
												<form.Field name={`lines[${i}].include`}>
													{(field) => (
														<FieldError
															errors={toFieldErrors(field.state.meta.errors)}
														/>
													)}
												</form.Field>
											</TableCell>
											<TableCell className="text-right whitespace-nowrap tabular-nums">
												{formatNumber(row.suggested_order_qty_base)}{" "}
												{row.item.base_uom_code}
											</TableCell>
											{lineInput(`lines[${i}].qty`, {
												suffix: row.item.base_uom_code,
											})}
											{lineInput(`lines[${i}].unit_price`)}
											{lineInput(`lines[${i}].vat_rate_pct`, {
												placeholder: "0",
											})}
										</TableRow>
									);
								})}
							</TableBody>
						</Table>
					</div>
				)}
			</form.Subscribe>
		</FormDialog>
	);
}
