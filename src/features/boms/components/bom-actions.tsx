import { useForm } from "@tanstack/react-form";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import {
	BanIcon,
	CheckIcon,
	CopyIcon,
	FactoryIcon,
	SendIcon,
	Undo2Icon,
} from "lucide-react";
import { useState } from "react";
import * as z from "zod";
import type { Bom, BomDetail } from "#/api/bom-api";
import { ConfirmDialog } from "#/components/common/confirm-dialog";
import { DeleteAction } from "#/components/common/delete-action";
import { FormDialog } from "#/components/common/form-dialog";
import { TextFormField } from "#/components/common/form-fields";
import { Button, buttonVariants } from "#/components/ui/button";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { authQueryOptions } from "#/features/auth/queries";
import { applyServerErrors } from "#/lib/form-errors";
import { formatDate, todayVN } from "#/lib/format";
import { runAction } from "#/lib/run-action";
import { useBomMutations, useCreateBom } from "../hooks";
import { bomListQueryOptions } from "../queries";
import { bomPeriodLabel } from "./bom-versions-card";

type Dialog = "submit" | "approve" | "reject" | "obsolete" | "copy" | null;

export function BomActions({
	bom,
	dirty,
}: {
	bom: BomDetail;
	dirty?: boolean;
}) {
	const navigate = useNavigate();
	const { data: me } = useQuery(authQueryOptions);
	const canUpdate = usePermission("BOM_UPDATE");
	const canApprove = usePermission("BOM_APPROVE");
	const canCreate = usePermission("BOM_CREATE");
	const canDelete = usePermission("BOM_DELETE");
	const canCreateOrder = usePermission("PRODUCTION_ORDER_CREATE");
	const { submit, approve, reject, obsolete, remove } = useBomMutations(bom.id);
	const [dialog, setDialog] = useState<Dialog>(null);
	const [reviewed, setReviewed] = useState(bom.revision);
	const openChange = (name: Dialog) => (open: boolean) =>
		setDialog(open ? name : null);

	const label = `${bom.item.code} v${bom.version}`;
	const isDraft = bom.status === "DRAFT";
	const selfInvolved =
		!!me && (me.id === bom.created_by.id || me.id === bom.submitted_by?.id);

	return (
		<>
			{isDraft && !bom.submitted && canDelete && (
				<DeleteAction
					variant="outline"
					label="Xoá"
					title={`Xoá công thức nháp ${label}?`}
					successMessage="Đã xoá công thức"
					onDelete={() => remove.mutateAsync()}
					onDeleted={() => navigate({ to: "/boms", replace: true })}
				/>
			)}
			{canCreate && (
				<Button variant="outline" onClick={() => setDialog("copy")}>
					<CopyIcon />
					Tạo phiên bản mới
				</Button>
			)}
			{bom.status === "ACTIVE" && canApprove && (
				<Button variant="outline" onClick={() => setDialog("obsolete")}>
					<BanIcon />
					Ngưng dùng
				</Button>
			)}
			{bom.status === "ACTIVE" && canCreateOrder && (
				<Link
					to="/production-orders/new"
					search={{ bom_id: bom.id }}
					className={buttonVariants()}
				>
					<FactoryIcon />
					Tạo lệnh SX
				</Link>
			)}
			{isDraft && !bom.submitted && canUpdate && (
				<Button
					disabled={dirty}
					title={dirty ? "Lưu công thức trước khi gửi duyệt" : undefined}
					onClick={() => setDialog("submit")}
				>
					<SendIcon />
					Gửi duyệt
				</Button>
			)}
			{isDraft && bom.submitted && canApprove && (
				<>
					<Button variant="outline" onClick={() => setDialog("reject")}>
						<Undo2Icon />
						Trả lại
					</Button>
					<Button
						disabled={selfInvolved}
						title={
							selfInvolved
								? "Người duyệt công thức phải khác người lập và người gửi duyệt"
								: undefined
						}
						onClick={() => {
							setReviewed(bom.revision);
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
				title={`Gửi duyệt công thức ${label}?`}
				description={
					<>
						Sau khi gửi, công thức không sửa được cho tới khi được duyệt hoặc bị
						trả lại.
						<SupersedeNote bom={bom} />
					</>
				}
				confirmLabel="Gửi duyệt"
				onConfirm={() => runAction(() => submit.mutateAsync(), "Đã gửi duyệt")}
			/>
			<ConfirmDialog
				open={dialog === "approve"}
				onOpenChange={openChange("approve")}
				title={`Duyệt công thức ${label}?`}
				description={
					<>
						Công thức chuyển sang đang dùng, hiệu lực {bomPeriodLabel(bom)}.
						Lệnh sản xuất mới của hàng sẽ dùng công thức này trong khoảng hiệu
						lực.
						<SupersedeNote bom={bom} />
					</>
				}
				confirmLabel="Duyệt"
				onConfirm={() =>
					runAction(() => approve.mutateAsync(reviewed), "Đã duyệt công thức")
				}
			/>
			<ConfirmDialog
				open={dialog === "reject"}
				onOpenChange={openChange("reject")}
				title={`Trả lại công thức ${label}?`}
				description="Công thức về nháp để người lập sửa; lý do được lưu kèm công thức."
				confirmLabel="Trả lại"
				destructive
				reason="required"
				reasonLabel="Lý do trả lại"
				reasonMaxLength={1000}
				onConfirm={(reason) =>
					runAction(() => reject.mutateAsync(reason), "Đã trả lại công thức")
				}
			/>
			<ConfirmDialog
				open={dialog === "obsolete"}
				onOpenChange={openChange("obsolete")}
				title={`Ngưng dùng công thức ${label}?`}
				description="Lệnh sản xuất mới không dùng được công thức này nữa; lệnh đã lập vẫn giữ nguyên định mức."
				confirmLabel="Ngưng dùng"
				destructive
				onConfirm={() =>
					runAction(() => obsolete.mutateAsync(), "Đã ngưng dùng công thức")
				}
			/>
			<CopyBomDialog
				open={dialog === "copy"}
				onOpenChange={openChange("copy")}
				bom={bom}
			/>
		</>
	);
}

function SupersedeNote({ bom }: { bom: BomDetail }) {
	if (bom.supersedes.length === 0) return null;
	return (
		<span className="mt-2 block font-medium text-amber-700 dark:text-amber-300">
			{bom.supersedes
				.map(
					(p) =>
						`Bản v${p.version} (${bomPeriodLabel(p)}) sẽ kết thúc trước ngày ${formatDate(p.ends_before)}.`,
				)
				.join(" ")}
		</span>
	);
}

function nextDay(date: string) {
	const d = new Date(`${date}T00:00:00Z`);
	d.setUTCDate(d.getUTCDate() + 1);
	return d.toISOString().slice(0, 10);
}

export function defaultCopyDate(
	versions: readonly Pick<Bom, "status" | "effective_from">[],
	today: string,
) {
	const latest = versions
		.filter((b) => b.status === "ACTIVE")
		.map((b) => b.effective_from)
		.sort()
		.at(-1);
	return latest && latest >= today ? nextDay(latest) : today;
}

const copySchema = z.object({
	effective_from: z.iso.date("Vui lòng chọn ngày bắt đầu hiệu lực"),
});

function CopyBomDialog({
	open,
	onOpenChange,
	bom,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	bom: BomDetail;
}) {
	const navigate = useNavigate();
	const { copy } = useCreateBom();
	const versions = useQuery({
		...bomListQueryOptions({
			item_id: bom.item.id,
			status: "ACTIVE",
			page_size: 100,
		}),
		enabled: open,
	});
	const suggested = defaultCopyDate(versions.data?.items ?? [], todayVN());
	const form = useForm({
		defaultValues: { effective_from: suggested },
		validators: { onSubmit: copySchema },
		onSubmit: async ({ value }) => {
			try {
				const { data } = await copy.mutateAsync({
					id: bom.id,
					effectiveFrom: value.effective_from,
				});
				toast.add({
					type: "success",
					title: `Đã tạo ${data.item.code} v${data.version} (nháp)`,
				});
				onOpenChange(false);
				await navigate({ to: "/boms/$bomId", params: { bomId: data.id } });
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});
	return (
		<FormDialog
			open={open}
			onOpenChange={onOpenChange}
			form={form}
			title={`Tạo phiên bản mới từ ${bom.item.code} v${bom.version}`}
			description="Chép đầu công thức, pha và dòng sang một bản nháp mới để sửa rồi gửi duyệt. Ngày bắt đầu phải sau ngày bắt đầu của bản đang dùng; khi bản mới được duyệt, bản đang dùng tự kết thúc trước ngày đó."
			submitLabel="Tạo bản nháp"
		>
			<form.Field name="effective_from">
				{(field) => (
					<TextFormField
						field={field}
						label="Hiệu lực từ"
						type="date"
						required
					/>
				)}
			</form.Field>
		</FormDialog>
	);
}
