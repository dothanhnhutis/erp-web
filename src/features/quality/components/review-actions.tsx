import { useQuery } from "@tanstack/react-query";
import { CheckIcon, type LucideIcon, SendIcon, Undo2Icon } from "lucide-react";
import type React from "react";
import { useState } from "react";
import type { DocStatus, Signature } from "#/api/quality-api";
import type { UserRef } from "#/api/types";
import { ConfirmDialog } from "#/components/common/confirm-dialog";
import { Button } from "#/components/ui/button";
import { authQueryOptions } from "#/features/auth/queries";
import { runAction } from "#/lib/run-action";
import { isInvolved } from "../constants";

export const docStage = (status: DocStatus) =>
	status === "DRAFT" ? "draft" : status === "SUBMITTED" ? "submitted" : "done";

export function ReviewActions({
	doc,
	label,
	stage,
	canWrite,
	canApprove,
	dirty,
	submitBlocked,
	approveBlocked,
	submitNote = "Sau khi gửi, hồ sơ không sửa được cho tới khi được duyệt hoặc bị trả lại.",
	approveNote,
	onSubmit,
	onApprove,
	onReject,
}: {
	doc: { created_by: UserRef; submitted: Signature | null; revision: number };
	label: string;
	stage: "draft" | "submitted" | "done";
	canWrite: boolean;
	canApprove: boolean;
	dirty?: boolean;
	submitBlocked?: string;
	approveBlocked?: string;
	submitNote?: React.ReactNode;
	approveNote: React.ReactNode;
	onSubmit: () => Promise<unknown>;
	onApprove: (revision: number) => Promise<unknown>;
	onReject: (reason: string) => Promise<unknown>;
}) {
	const { data: me } = useQuery(authQueryOptions);
	const [dialog, setDialog] = useState<"submit" | "approve" | "reject" | null>(
		null,
	);
	const [reviewed, setReviewed] = useState(doc.revision);
	const notApprover = isInvolved(me, doc)
		? "Người duyệt phải khác người lập và người gửi duyệt"
		: approveBlocked;
	const openChange = (name: typeof dialog) => (open: boolean) =>
		setDialog(open ? name : null);
	const blocked = dirty ? "Lưu thay đổi trước khi gửi duyệt" : submitBlocked;

	return (
		<>
			{stage === "draft" && canWrite && (
				<Button
					disabled={!!blocked}
					title={blocked}
					onClick={() => setDialog("submit")}
				>
					<SendIcon />
					Gửi duyệt
				</Button>
			)}
			{stage === "submitted" && canApprove && (
				<>
					<Button variant="outline" onClick={() => setDialog("reject")}>
						<Undo2Icon />
						Trả lại
					</Button>
					<Button
						disabled={!!notApprover}
						title={notApprover}
						onClick={() => {
							setReviewed(doc.revision);
							setDialog("approve");
						}}
					>
						<CheckIcon />
						Duyệt
					</Button>
				</>
			)}
			<ConfirmDialog
				open={dialog === "submit"}
				onOpenChange={openChange("submit")}
				title={`Gửi duyệt ${label}?`}
				description={submitNote}
				confirmLabel="Gửi duyệt"
				onConfirm={() => runAction(onSubmit, "Đã gửi duyệt")}
			/>
			<ConfirmDialog
				open={dialog === "approve"}
				onOpenChange={openChange("approve")}
				title={`Duyệt ${label}?`}
				description={approveNote}
				confirmLabel="Duyệt"
				onConfirm={() => runAction(() => onApprove(reviewed), "Đã duyệt")}
			/>
			<ConfirmDialog
				open={dialog === "reject"}
				onOpenChange={openChange("reject")}
				title={`Trả lại ${label}?`}
				description="Hồ sơ về bản nháp để người lập sửa; lý do được lưu lại."
				confirmLabel="Trả lại"
				destructive
				reason="required"
				reasonLabel="Lý do trả lại"
				reasonMaxLength={1000}
				onConfirm={(reason) =>
					runAction(() => onReject(reason), "Đã trả lại hồ sơ")
				}
			/>
		</>
	);
}

export function ReasonAction({
	icon: Icon,
	label,
	title,
	description,
	success,
	reasonLabel = "Lý do",
	destructive = true,
	onConfirm,
}: {
	icon: LucideIcon;
	label: string;
	title: string;
	description: React.ReactNode;
	success: string;
	reasonLabel?: string;
	destructive?: boolean;
	onConfirm: (reason: string) => Promise<unknown>;
}) {
	const [open, setOpen] = useState(false);
	return (
		<>
			<Button variant="outline" onClick={() => setOpen(true)}>
				<Icon />
				{label}
			</Button>
			<ConfirmDialog
				open={open}
				onOpenChange={setOpen}
				title={title}
				description={description}
				confirmLabel={label}
				destructive={destructive}
				reason="required"
				reasonLabel={reasonLabel}
				reasonMaxLength={1000}
				onConfirm={(reason) => runAction(() => onConfirm(reason), success)}
			/>
		</>
	);
}
