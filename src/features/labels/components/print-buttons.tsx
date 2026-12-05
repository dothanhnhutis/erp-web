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
import { PrintOptionsDialog } from "./print-options-dialog";

type ButtonProps = {
	label?: string;
	disabled?: boolean;
	variant?: "default" | "outline";
	size?: "default" | "sm";
};

/** Nút in nhãn chung: lấy danh sách → chọn khổ in / ô bắt đầu / số bản → in. Ẩn khi thiếu LABEL_PRINT */
function PrintButton({
	kind,
	getIds,
	label,
	disabled,
	variant = "outline",
	size = "default",
	emptyMessage,
	lotIds,
}: ButtonProps & {
	kind: "PACKAGE" | "LOT_STATUS" | "BIN";
	getIds: () => string[] | Promise<string[]>;
	label: string;
	emptyMessage: string;
	/** Nhãn thùng: lô chứa các thùng (để dựng bản xem trước) */
	lotIds?: string[];
}) {
	const canPrint = usePermission("LABEL_PRINT");
	const { print, isPending, element } = usePrintLabels();
	const [loading, setLoading] = useState(false);
	const [ids, setIds] = useState<string[] | null>(null);
	if (!canPrint) return null;

	const onClick = async () => {
		setLoading(true);
		try {
			const all = await getIds();
			if (all.length === 0) {
				toast.add({ type: "info", title: emptyMessage });
				return;
			}
			// BE nhận tối đa 200 nhãn mỗi lần
			if (all.length > 200)
				toast.add({
					type: "info",
					title: `Chỉ in 200 nhãn đầu tiên (tổng ${all.length}); in phần còn lại ở lần sau.`,
				});
			setIds(all.slice(0, 200));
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
			{ids && (
				<PrintOptionsDialog
					open
					onOpenChange={(open) => !open && setIds(null)}
					kind={kind}
					preview={{ kind, ids, lotIds }}
					pending={isPending}
					onConfirm={async ({ layout, startAt, copies }) => {
						await print({ kind, ids, copies }, { layout, startAt });
						setIds(null);
					}}
				/>
			)}
			{element}
		</>
	);
}

/** In nhãn các thùng đã chọn (id thùng) */
export function PrintPackagesButton({
	packageIds,
	lotId,
	label = "In nhãn thùng",
	...props
}: ButtonProps & { packageIds: string[]; lotId: string }) {
	return (
		<PrintButton
			{...props}
			kind="PACKAGE"
			lotIds={[lotId]}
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
			lotIds={lotIds}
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

/** In nhãn lô (mã lô + hàng + HSD; không in trạng thái QC — quét mã để tra) */
export function PrintLotStatusButton({
	lotIds,
	label = "In nhãn lô",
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
