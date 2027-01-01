import { CheckIcon, MapPinIcon, XIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "#/components/ui/button";
import {
	type ScanHandler,
	ScannerDialog,
} from "#/features/scan/scanner-dialog";
import type { ScanBin } from "./rows";
import { focusMissingQty } from "./scan-row-views";

export function ScanBinNote({
	bin,
	label,
	onClear,
}: {
	bin: ScanBin | undefined;
	label: string;
	onClear: () => void;
}) {
	if (!bin) return null;
	return (
		<div className="flex items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-sm">
			<span className="flex min-w-0 items-center gap-2">
				<MapPinIcon className="size-4 shrink-0 text-muted-foreground" />
				<span className="min-w-0">
					{label} <b className="font-mono">{bin.code}</b>
				</span>
			</span>
			<Button type="button" variant="ghost" size="sm" onClick={onClear}>
				<XIcon />
				Bỏ vị trí
			</Button>
		</div>
	);
}

export function RowsScannerDialog({
	open,
	onOpenChange,
	title,
	description,
	toolbar,
	count,
	onScan,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	title: string;
	description: string;
	toolbar?: ReactNode;
	count: number;
	onScan: ScanHandler;
}) {
	return (
		<ScannerDialog
			open={open}
			onOpenChange={onOpenChange}
			mode="multi"
			title={title}
			description={description}
			toolbar={toolbar}
			finalFocus={focusMissingQty}
			footer={
				<div className="flex items-center justify-between gap-3">
					<span className="text-sm">
						Đã quét <b>{count}</b> dòng chờ lưu
					</span>
					<Button onClick={() => onOpenChange(false)}>
						<CheckIcon />
						Xong
					</Button>
				</div>
			}
			onScan={onScan}
		/>
	);
}
