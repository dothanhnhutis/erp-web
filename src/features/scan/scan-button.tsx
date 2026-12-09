import { ScanLineIcon } from "lucide-react";
import { useState } from "react";
import type { ScanResult } from "#/api/lot-api";
import { Button } from "#/components/ui/button";
import { Label } from "#/components/ui/label";
import { Switch } from "#/components/ui/switch";
import { describeScan } from "./prefill";
import { type ScanFeedback, ScannerDialog } from "./scanner-dialog";
import { useScanResolver } from "./use-scan-resolver";

const kindLabels: Record<ScanResult["kind"], string> = {
	PACKAGE: "nhãn thùng",
	LOT: "nhãn lô",
	BIN: "nhãn vị trí",
	ITEM: "mã hàng",
};

/** Mã không đúng loại cần quét → thông báo lỗi (giữ camera mở) */
export function wrongKind(
	result: ScanResult,
	accept: readonly ScanResult["kind"][],
): ScanFeedback | undefined {
	if (accept.includes(result.kind)) return undefined;
	return {
		tone: "error",
		text: `${describeScan(result)}: cần quét ${accept.map((k) => kindLabels[k]).join(" / ")}`,
	};
}

/** Nút "Quét mã" trên thanh công cụ thẻ dòng của phiếu */
export function ScanButton({
	onClick,
	disabled,
}: {
	onClick: () => void;
	disabled?: boolean;
}) {
	return (
		<Button variant="outline" onClick={onClick} disabled={disabled}>
			<ScanLineIcon />
			Quét mã
		</Button>
	);
}

/** Công tắc "Quét liên tục": lưu xong một dòng → mở lại camera ngay */
export function ContinuousScanSwitch({
	checked,
	onCheckedChange,
	label = "Quét liên tục",
	id,
}: {
	checked: boolean;
	onCheckedChange: (checked: boolean) => void;
	label?: string;
	id: string;
}) {
	return (
		<div className="flex items-center gap-2">
			<Switch id={id} checked={checked} onCheckedChange={onCheckedChange} />
			<Label htmlFor={id} className="text-sm font-normal">
				{label}
			</Label>
		</div>
	);
}

/**
 * Nút quét nhỏ cạnh ô chọn lô / vị trí trong dialog dòng: quét → tra mã → `onResult` (chỉ nhận
 * loại mã trong `accept`). `onResult` trả thông báo lỗi để giữ camera mở.
 */
export function ScanFieldButton({
	accept,
	onResult,
	title = "Quét mã",
	disabled,
}: {
	accept: readonly ScanResult["kind"][];
	onResult: (
		result: ScanResult,
	) => Promise<ScanFeedback | undefined> | ScanFeedback | undefined;
	title?: string;
	disabled?: boolean;
}) {
	const [open, setOpen] = useState(false);
	const resolve = useScanResolver();
	return (
		<>
			<Button
				type="button"
				variant="outline"
				size="icon"
				className="shrink-0"
				aria-label={title}
				title={title}
				disabled={disabled}
				onClick={() => setOpen(true)}
			>
				<ScanLineIcon />
			</Button>
			<ScannerDialog
				open={open}
				onOpenChange={setOpen}
				title={title}
				description={`Quét ${accept.map((k) => kindLabels[k]).join(" / ")}.`}
				onScan={async (code) => {
					const result = await resolve(code);
					return (
						wrongKind(result, accept) ??
						(await onResult(result)) ?? {
							tone: "ok",
							text: describeScan(result),
						}
					);
				}}
			/>
		</>
	);
}
