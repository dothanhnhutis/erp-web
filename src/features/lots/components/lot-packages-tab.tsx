import { useForm, useStore } from "@tanstack/react-form";
import { useQuery } from "@tanstack/react-query";
import type { RowSelectionState } from "@tanstack/react-table";
import { SplitIcon } from "lucide-react";
import { useState } from "react";
import * as z from "zod";
import type { LotDetail, Package } from "#/api/lot-api";
import {
	createDataTableColumns,
	DataTable,
	selectionColumn,
} from "#/components/common/data-table";
import { FormDialog } from "#/components/common/form-dialog";
import {
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { PrintPackagesButton } from "#/features/labels/components/print-buttons";
import { useDialogState } from "#/hooks/use-dialog-state";
import { dec } from "#/lib/decimal";
import { applyServerErrors } from "#/lib/form-errors";
import { formatDateTime, formatNumber } from "#/lib/format";
import { isValidDecimal, normalizeDecimal } from "#/lib/master-data";
import { useLotMutations } from "../hooks";
import { lotPackagesQueryOptions } from "../queries";

const col = createDataTableColumns<Package>();
const columns = [
	selectionColumn<Package>(),
	...col.columns([
		col.accessor("package_code", {
			header: "Mã thùng",
			meta: { className: "font-mono text-sm" },
		}),
		col.accessor("qty_base", {
			header: "Lượng",
			meta: {
				className: "text-right whitespace-nowrap",
				headerClassName: "text-right",
			},
			cell: ({ getValue }) => formatNumber(getValue()),
		}),
		col.accessor("status", {
			header: "Trạng thái",
			cell: ({ row: { original: p } }) =>
				p.status === "ACTIVE" ? (
					<Badge variant="outline">Đang dùng</Badge>
				) : (
					<Badge variant="destructive" title={p.void_reason ?? undefined}>
						Đã huỷ
					</Badge>
				),
		}),
		col.accessor("print_count", {
			header: "Đã in",
			meta: { className: "whitespace-nowrap text-muted-foreground" },
			cell: ({ row: { original: p } }) =>
				p.print_count > 0
					? `${p.print_count} lần · ${formatDateTime(p.last_printed_at)}`
					: "Chưa in",
		}),
	]),
];

/** Thùng của lô: chọn để in nhãn; chia lại thùng khi chưa in nhãn lần nào */
export function LotPackagesTab({ lot }: { lot: LotDetail }) {
	const canSplit = usePermission("LOT_UPDATE");
	const packages = useQuery(lotPackagesQueryOptions(lot.id));
	const [selection, setSelection] = useState<RowSelectionState>({});
	const dialog = useDialogState<never>();

	const active = (packages.data ?? []).filter((p) => p.status === "ACTIVE");
	const printed = active.some((p) => p.print_count > 0);
	const selectedIds = Object.keys(selection).filter((id) => selection[id]);

	return (
		<Card>
			<CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
				<div className="space-y-1.5">
					<CardTitle>Thùng</CardTitle>
					<CardDescription>
						{active.length} thùng đang dùng · Lượng mỗi thùng là danh nghĩa (đơn
						vị {lot.item.base_uom_code}); tồn kho vẫn tính theo lô + vị trí.
					</CardDescription>
				</div>
				<div className="flex flex-wrap gap-2">
					{canSplit && (
						<Button
							variant="outline"
							disabled={printed}
							title={
								printed
									? "Đã in nhãn thùng của lô; không chia lại được nữa"
									: undefined
							}
							onClick={dialog.openCreate}
						>
							<SplitIcon />
							Chia lại thùng
						</Button>
					)}
					<PrintPackagesButton
						packageIds={selectedIds}
						lotId={lot.id}
						label={
							selectedIds.length > 0
								? `In nhãn (${selectedIds.length})`
								: "In nhãn"
						}
					/>
				</div>
			</CardHeader>
			<CardContent>
				<DataTable
					columns={columns}
					data={packages.data}
					getRowId={(p) => p.id}
					isLoading={packages.isPending}
					error={packages.error}
					onRetry={() => packages.refetch()}
					rowSelection={selection}
					onRowSelectionChange={setSelection}
					enableRowSelection={(p) => p.status === "ACTIVE"}
					emptyMessage="Lô chưa chia thùng. Bấm “Chia lại thùng” để tạo mã thùng in nhãn."
				/>
			</CardContent>

			<SplitPackagesDialog
				key={dialog.key}
				open={dialog.open}
				onOpenChange={dialog.onOpenChange}
				lot={lot}
				onDone={() => setSelection({})}
			/>
		</Card>
	);
}

const MAX = 1000;

const splitSchema = z
	.object({
		mode: z.string(),
		count: z.string(),
		quantities: z.string(),
	})
	.superRefine((v, ctx) => {
		if (v.mode === "count") {
			const n = Number(v.count.trim());
			if (!/^\d+$/.test(v.count.trim()) || n < 1 || n > MAX)
				ctx.addIssue({
					code: "custom",
					path: ["count"],
					message: `Số thùng phải từ 1 đến ${MAX}`,
				});
		} else {
			const parts = parseQuantities(v.quantities);
			const limit = { scale: 6, intDigits: 12 };
			if (parts.length < 1 || parts.length > MAX)
				ctx.addIssue({
					code: "custom",
					path: ["quantities"],
					message: `Nhập từ 1 đến ${MAX} lượng`,
				});
			else if (parts.some((p) => !isValidDecimal(p, limit)))
				ctx.addIssue({
					code: "custom",
					path: ["quantities"],
					message:
						"Mỗi lượng phải lớn hơn 0, tối đa 12 chữ số phần nguyên và 6 chữ số thập phân",
				});
		}
	});

/** Lượng từng thùng: phân tách bởi xuống dòng / dấu chấm phẩy / khoảng trắng */
function parseQuantities(text: string) {
	return text
		.split(/[\n;\s]+/)
		.map((p) => normalizeDecimal(p))
		.filter(Boolean);
}

function SplitPackagesDialog({
	open,
	onOpenChange,
	lot,
	onDone,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	lot: LotDetail;
	onDone: () => void;
}) {
	const { replacePackages } = useLotMutations(lot.id);
	const form = useForm({
		defaultValues: { mode: "count", count: "", quantities: "" },
		validators: { onSubmit: splitSchema },
		onSubmit: async ({ value }) => {
			try {
				const { data } = await replacePackages.mutateAsync(
					value.mode === "count"
						? { count: Number(value.count.trim()) }
						: { quantities: parseQuantities(value.quantities) },
				);
				toast.add({
					type: "success",
					title: `Đã chia thành ${data.filter((p) => p.status === "ACTIVE").length} thùng`,
				});
				onDone();
				onOpenChange(false);
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});
	const mode = useStore(form.store, (s) => s.values.mode);
	const quantities = useStore(form.store, (s) => s.values.quantities);
	const parts = parseQuantities(quantities);
	const sum = dec.sum(parts);

	return (
		<FormDialog
			open={open}
			onOpenChange={onOpenChange}
			form={form}
			title={`Chia thùng lô ${lot.lot_code}`}
			description="Thay toàn bộ thùng chưa in của lô. Tổng lượng các thùng bằng lượng đã nhận của lô. Sau khi in nhãn thùng lần đầu sẽ không chia lại được."
			submitLabel="Chia thùng"
		>
			<form.Field name="mode">
				{(field) => (
					<Tabs
						value={field.state.value}
						onValueChange={(v) => field.handleChange(String(v))}
					>
						<TabsList>
							<TabsTrigger value="count">Chia đều theo số thùng</TabsTrigger>
							<TabsTrigger value="quantities">
								Nhập lượng từng thùng
							</TabsTrigger>
						</TabsList>
					</Tabs>
				)}
			</form.Field>
			{mode === "count" ? (
				<form.Field name="count">
					{(field) => (
						<TextFormField
							field={field}
							label="Số thùng"
							required
							inputMode="numeric"
							description="Thùng cuối nhận phần lẻ."
						/>
					)}
				</form.Field>
			) : (
				<form.Field name="quantities">
					{(field) => (
						<TextareaFormField
							field={field}
							label={`Lượng từng thùng (${lot.item.base_uom_code})`}
							required
							rows={5}
							description={
								parts.length > 0
									? `${parts.length} thùng · tổng ${formatNumber(sum)} ${lot.item.base_uom_code}`
									: "Mỗi dòng một lượng, vd 25 ↵ 25 ↵ 12.5"
							}
						/>
					)}
				</form.Field>
			)}
		</FormDialog>
	);
}
