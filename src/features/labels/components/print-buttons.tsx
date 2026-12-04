import { PrinterIcon } from "lucide-react";
import { useState } from "react";
import globalServices from "#/api/global";
import type { GoodsReceiptDetail } from "#/api/goods-receipt-api";
import { Button } from "#/components/ui/button";
import { Spinner } from "#/components/ui/spinner";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { getErrorMessage } from "#/lib/form-errors";
import { usePrintLabels } from "../use-print-labels";

type ButtonProps = {
	label?: string;
	disabled?: boolean;
	variant?: "default" | "outline";
	size?: "default" | "sm";
};

/** Nút in nhãn chung: ẩn khi thiếu quyền LABEL_PRINT */
function PrintButton({
	kind,
	getIds,
	label,
	disabled,
	variant = "outline",
	size = "default",
	emptyMessage,
}: ButtonProps & {
	kind: "PACKAGE" | "LOT_STATUS" | "BIN";
	getIds: () => string[] | Promise<string[]>;
	label: string;
	emptyMessage: string;
}) {
	const canPrint = usePermission("LABEL_PRINT");
	const { print, isPending, element } = usePrintLabels();
	const [loading, setLoading] = useState(false);
	if (!canPrint) return null;

	const onClick = async () => {
		setLoading(true);
		try {
			const ids = await getIds();
			if (ids.length === 0) {
				toast.add({ type: "info", title: emptyMessage });
				return;
			}
			// BE nhận tối đa 200 nhãn mỗi lần
			await print({ kind, ids: ids.slice(0, 200) });
			if (ids.length > 200)
				toast.add({
					type: "info",
					title: `Chỉ in 200 nhãn đầu tiên (tổng ${ids.length}); in phần còn lại ở lần sau.`,
				});
		} catch (error) {
			toast.add({ type: "error", title: getErrorMessage(error) });
		} finally {
			setLoading(false);
		}
	};

	return (
		<>
			<Button
				variant={variant}
				size={size}
				disabled={disabled || loading || isPending}
				onClick={onClick}
			>
				{loading || isPending ? <Spinner /> : <PrinterIcon />}
				{label}
			</Button>
			{element}
		</>
	);
}

/** In nhãn các thùng đã chọn (id thùng) */
export function PrintPackagesButton({
	packageIds,
	label = "In nhãn thùng",
	...props
}: ButtonProps & { packageIds: string[] }) {
	return (
		<PrintButton
			{...props}
			kind="PACKAGE"
			label={label}
			getIds={() => packageIds}
			disabled={props.disabled || packageIds.length === 0}
			emptyMessage="Chưa chọn thùng nào"
		/>
	);
}

/** In nhãn tất cả thùng (đang dùng) của các lô (lấy danh sách thùng từng lô) */
export function PrintLotPackagesButton({
	lotIds,
	...props
}: ButtonProps & { lotIds: string[] }) {
	return (
		<PrintButton
			{...props}
			kind="PACKAGE"
			label={props.label ?? "In nhãn thùng"}
			disabled={props.disabled || lotIds.length === 0}
			getIds={async () => {
				const lists = await Promise.all(
					lotIds.map((id) => globalServices.lot.packages(id)),
				);
				return lists.flatMap(({ data }) =>
					data.filter((p) => p.status === "ACTIVE").map((p) => p.id),
				);
			}}
			emptyMessage="Lô chưa có thùng nào"
		/>
	);
}

/** In nhãn tất cả thùng của các lô sinh ra từ phiếu nhập */
export function PrintGrPackagesButton({
	gr,
	...props
}: ButtonProps & { gr: GoodsReceiptDetail }) {
	const lotIds = gr.lines
		.filter((l) => l.lot && l.package_count)
		.map((l) => l.lot?.id as string);
	return <PrintLotPackagesButton {...props} lotIds={lotIds} />;
}

/** In nhãn trạng thái QC của lô (dán lên hàng) */
export function PrintLotStatusButton({
	lotIds,
	label = "In nhãn trạng thái",
	...props
}: ButtonProps & { lotIds: string[] }) {
	return (
		<PrintButton
			{...props}
			kind="LOT_STATUS"
			label={label}
			getIds={() => lotIds}
			disabled={props.disabled || lotIds.length === 0}
			emptyMessage="Chưa chọn lô nào"
		/>
	);
}

/** In nhãn vị trí kho (dán lên kệ) */
export function PrintBinsButton({
	binIds,
	label = "In nhãn vị trí",
	...props
}: ButtonProps & { binIds: string[] }) {
	return (
		<PrintButton
			{...props}
			kind="BIN"
			label={label}
			getIds={() => binIds}
			disabled={props.disabled || binIds.length === 0}
			emptyMessage="Chưa chọn vị trí nào"
		/>
	);
}
