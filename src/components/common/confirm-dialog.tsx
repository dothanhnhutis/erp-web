import React from "react";
import {
	AlertDialog,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "#/components/ui/alert-dialog";
import { Button } from "#/components/ui/button";
import { Field, FieldLabel } from "#/components/ui/field";
import { Spinner } from "#/components/ui/spinner";
import { Textarea } from "#/components/ui/textarea";

type ConfirmDialogProps = {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	title: React.ReactNode;
	description?: React.ReactNode;
	confirmLabel?: string;
	cancelLabel?: string;
	/** Nút xác nhận màu đỏ (xoá, huỷ phiếu...) */
	destructive?: boolean;
	/**
	 * Bắt nhập lý do (huỷ phiếu, trả lại công thức...). Lý do được truyền vào `onConfirm`.
	 * `"optional"` = có ô nhập nhưng không bắt buộc.
	 */
	reason?: "required" | "optional";
	reasonLabel?: string;
	reasonMaxLength?: number;
	/**
	 * Thực hiện hành động. Thành công → dialog tự đóng.
	 * Ném lỗi → dialog giữ nguyên (bên gọi tự hiển thị lỗi, vd toast).
	 */
	onConfirm: (reason: string) => Promise<unknown> | undefined;
};

/** Hộp thoại xác nhận cho các thao tác khó hoàn tác: xoá, ghi sổ, huỷ phiếu... */
export function ConfirmDialog({
	open,
	onOpenChange,
	title,
	description,
	confirmLabel = "Xác nhận",
	cancelLabel = "Không",
	destructive,
	reason,
	reasonLabel = "Lý do",
	reasonMaxLength = 500,
	onConfirm,
}: ConfirmDialogProps) {
	const [pending, setPending] = React.useState(false);
	const [text, setText] = React.useState("");

	// Mở lại dialog thì xoá lý do cũ
	React.useEffect(() => {
		if (open) setText("");
	}, [open]);

	const missingReason = reason === "required" && !text.trim();

	const confirm = async () => {
		setPending(true);
		try {
			await onConfirm(text.trim());
			onOpenChange(false);
		} catch {
			// Bên gọi đã xử lý lỗi; giữ dialog mở để người dùng thử lại
		} finally {
			setPending(false);
		}
	};

	return (
		<AlertDialog
			open={open}
			onOpenChange={(next) => {
				if (!pending) onOpenChange(next);
			}}
		>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{title}</AlertDialogTitle>
					{description && (
						<AlertDialogDescription>{description}</AlertDialogDescription>
					)}
				</AlertDialogHeader>

				{reason && (
					<Field>
						<FieldLabel htmlFor="confirm-reason">
							{reasonLabel}
							{reason === "required" && " *"}
						</FieldLabel>
						<Textarea
							id="confirm-reason"
							value={text}
							onChange={(e) => setText(e.target.value)}
							maxLength={reasonMaxLength}
							rows={3}
						/>
					</Field>
				)}

				<AlertDialogFooter>
					<AlertDialogCancel disabled={pending}>
						{cancelLabel}
					</AlertDialogCancel>
					<Button
						variant={destructive ? "destructive" : "default"}
						disabled={pending || missingReason}
						onClick={confirm}
					>
						{pending && <Spinner />}
						{confirmLabel}
					</Button>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
