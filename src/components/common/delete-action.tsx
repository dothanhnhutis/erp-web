import { Trash2Icon } from "lucide-react";
import type React from "react";
import { useState } from "react";
import { Button } from "#/components/ui/button";
import { toast } from "#/components/ui/toast";
import { getErrorMessage } from "#/lib/form-errors";
import { ConfirmDialog } from "./confirm-dialog";

/**
 * Nút xoá + hộp xác nhận. Lỗi (vd 409 "đã được sử dụng; hãy tắt thay vì xoá") hiện bằng toast
 * và giữ hộp xác nhận mở.
 */
export function DeleteAction({
	label = "Xoá",
	title,
	description = "Thao tác này không hoàn tác được.",
	successMessage = "Đã xoá",
	onDelete,
	onDeleted,
	disabledReason,
	size = "default",
	variant = "ghost",
	iconOnly,
}: {
	label?: string;
	title: React.ReactNode;
	description?: React.ReactNode;
	successMessage?: string;
	onDelete: () => Promise<unknown>;
	onDeleted?: () => void;
	/** Có giá trị → nút bị khoá, hiện lý do khi rê chuột */
	disabledReason?: string;
	size?: "default" | "sm";
	variant?: "ghost" | "destructive" | "outline";
	/** Chỉ hiện icon thùng rác (trong bảng) */
	iconOnly?: boolean;
}) {
	const [open, setOpen] = useState(false);
	return (
		<>
			<Button
				variant={variant}
				size={iconOnly ? (size === "sm" ? "icon-sm" : "icon") : size}
				className={variant === "ghost" ? "text-destructive" : undefined}
				disabled={!!disabledReason}
				title={disabledReason ?? (iconOnly ? label : undefined)}
				aria-label={iconOnly ? label : undefined}
				onClick={() => setOpen(true)}
			>
				<Trash2Icon />
				{!iconOnly && label}
			</Button>
			<ConfirmDialog
				open={open}
				onOpenChange={setOpen}
				title={title}
				description={description}
				confirmLabel={label}
				destructive
				onConfirm={async () => {
					try {
						await onDelete();
					} catch (error) {
						toast.add({ type: "error", title: getErrorMessage(error) });
						throw error;
					}
					toast.add({ type: "success", title: successMessage });
					onDeleted?.();
				}}
			/>
		</>
	);
}
