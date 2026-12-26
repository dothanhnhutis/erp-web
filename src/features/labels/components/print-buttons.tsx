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
					onConfirm={async ({ copies, ...placement }) => {
						await print({ kind, ids, copies }, placement);
						setIds(null);
					}}
				/>
			)}
			{element}
		</>
	);
}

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
				const active = lists.map(({ data }) =>
					data.filter((p) => p.status === "ACTIVE").map((p) => p.id),
				);
				const ids = active.flat();
				const missing = lotIds.filter((_, i) => active[i].length === 0);
				if (ids.length > 0 && missing.length > 0) {
					const lots = await Promise.all(
						missing.map((id) => globalServices.lot.get(id)),
					);
					toast.add({
						type: "info",
						title: `${missing.length} lô chưa chia thùng nên không có nhãn để in`,
						description: lots.map(({ data }) => data.lot_code).join(", "),
					});
				}
				return ids;
			}}
			emptyMessage={
				lotIds.length > 1
					? "Các lô đã chọn chưa chia thùng nào"
					: "Lô chưa có thùng nào"
			}
		/>
	);
}

export function PrintGrPackagesButton({
	gr,
	...props
}: ButtonProps & { gr: GoodsReceiptDetail }) {
	const lotIds = gr.lines
		.filter((l) => l.lot && l.package_count)
		.map((l) => l.lot?.id as string);
	return <PrintLotPackagesButton {...props} lotIds={lotIds} />;
}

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
