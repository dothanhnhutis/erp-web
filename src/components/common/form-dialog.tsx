import { type AnyFormApi, useStore } from "@tanstack/react-form";
import type React from "react";
import { useId } from "react";
import { Button } from "#/components/ui/button";
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "#/components/ui/dialog";
import { FieldGroup } from "#/components/ui/field";
import { Spinner } from "#/components/ui/spinner";
import { cn } from "#/lib/utils";

/**
 * Khung dialog cho form tạo / sửa bằng TanStack Form: tiêu đề, các ô nhập, nút Huỷ + Lưu.
 * Đóng dialog → reset form. `readOnly` → ẩn nút lưu (người không có quyền sửa).
 */
export function FormDialog({
	open,
	onOpenChange,
	form,
	title,
	description,
	submitLabel = "Lưu",
	readOnly,
	className,
	footerStart,
	children,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	form: AnyFormApi;
	title: React.ReactNode;
	description?: React.ReactNode;
	submitLabel?: string;
	readOnly?: boolean;
	className?: string;
	/** Nút phụ bên trái chân dialog (vd Xoá) */
	footerStart?: React.ReactNode;
	children: React.ReactNode;
}) {
	const formId = useId();
	const isSubmitting = useStore(form.store, (state) => state.isSubmitting);

	return (
		<Dialog
			open={open}
			onOpenChange={(next) => {
				if (isSubmitting) return;
				onOpenChange(next);
				if (!next) form.reset();
			}}
		>
			<DialogContent className={cn("sm:max-w-lg", className)}>
				<DialogHeader>
					<DialogTitle>{title}</DialogTitle>
					{description && <DialogDescription>{description}</DialogDescription>}
				</DialogHeader>
				<form
					id={formId}
					className="-mx-1 max-h-[65vh] overflow-y-auto px-1 py-1"
					onSubmit={(e) => {
						e.preventDefault();
						e.stopPropagation();
						form.handleSubmit();
					}}
				>
					<FieldGroup>{children}</FieldGroup>
				</form>
				<DialogFooter>
					{footerStart && (
						<div className="mr-auto flex gap-2">{footerStart}</div>
					)}
					<DialogClose render={<Button variant="outline" />}>
						{readOnly ? "Đóng" : "Huỷ"}
					</DialogClose>
					{!readOnly && (
						<Button type="submit" form={formId} disabled={isSubmitting}>
							{isSubmitting && <Spinner />}
							{submitLabel}
						</Button>
					)}
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
