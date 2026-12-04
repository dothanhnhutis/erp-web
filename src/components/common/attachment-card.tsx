import { ExternalLinkIcon, FileIcon, UploadIcon } from "lucide-react";
import { useRef, useState } from "react";
import type { DownloadUrl, FileInfo } from "#/api/stock-types";
import { DeleteAction } from "#/components/common/delete-action";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { Spinner } from "#/components/ui/spinner";
import { toast } from "#/components/ui/toast";
import { openSignedUrl } from "#/lib/download";
import { getErrorMessage } from "#/lib/form-errors";
import { formatDateTime, formatFileSize, userName } from "#/lib/format";

/**
 * Một file đính kèm duy nhất (COA, file hoá đơn...): xem, tải lên / thay, gỡ.
 * BE nhận multipart field `file`, kiểm tra loại theo nội dung; FE chặn trước loại + dung lượng.
 */
export function AttachmentCard({
	title,
	description,
	file,
	accept,
	acceptLabel,
	maxBytes,
	canEdit,
	disabledReason,
	onUpload,
	onDownload,
	onRemove,
	removeTitle = "Gỡ file?",
}: {
	title: React.ReactNode;
	description?: React.ReactNode;
	file: FileInfo | null;
	/** MIME (hoặc đuôi `.xml` khi trình duyệt không nhận ra MIME) cho `<input accept>` */
	accept: string[];
	/** Mô tả loại file cho người dùng, vd "PDF, JPG, PNG, WebP" */
	acceptLabel: string;
	maxBytes: number;
	canEdit: boolean;
	/** Có lý do = khoá tải lên / gỡ (vd phiếu đã huỷ) */
	disabledReason?: string;
	onUpload: (file: File) => Promise<unknown>;
	onDownload: () => Promise<{ data: DownloadUrl }>;
	onRemove: () => Promise<unknown>;
	removeTitle?: string;
}) {
	const inputRef = useRef<HTMLInputElement>(null);
	const [uploading, setUploading] = useState(false);
	const editable = canEdit && !disabledReason;

	const upload = async (picked: File | undefined) => {
		if (!picked) return;
		const name = picked.name.toLowerCase();
		const allowed = accept.some((a) =>
			a.startsWith(".") ? name.endsWith(a) : picked.type === a,
		);
		if (!allowed) {
			toast.add({ type: "error", title: `Chỉ nhận file ${acceptLabel}` });
			return;
		}
		if (picked.size > maxBytes) {
			toast.add({
				type: "error",
				title: `File tối đa ${formatFileSize(maxBytes)}`,
			});
			return;
		}
		setUploading(true);
		try {
			await onUpload(picked);
			toast.add({ type: "success", title: "Đã tải file lên" });
		} catch (error) {
			toast.add({ type: "error", title: getErrorMessage(error) });
		} finally {
			setUploading(false);
		}
	};

	return (
		<Card>
			<CardHeader>
				<CardTitle>{title}</CardTitle>
				<CardDescription>
					{description ?? `${acceptLabel}, tối đa ${formatFileSize(maxBytes)}.`}
				</CardDescription>
			</CardHeader>
			<CardContent className="space-y-3">
				{file ? (
					<div className="flex items-start gap-3 rounded-2xl border p-3">
						<FileIcon className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
						<div className="min-w-0 flex-1">
							<div
								className="truncate text-sm font-medium"
								title={file.original_name}
							>
								{file.original_name}
							</div>
							<div className="text-xs text-muted-foreground">
								{formatFileSize(file.size)} · {userName(file.uploaded_by)} ·{" "}
								{formatDateTime(file.uploaded_at)}
							</div>
						</div>
						<Button
							variant="ghost"
							size="icon-sm"
							aria-label="Xem file"
							title="Xem file"
							onClick={() => openSignedUrl(onDownload)}
						>
							<ExternalLinkIcon />
						</Button>
					</div>
				) : (
					<p className="text-sm text-muted-foreground">Chưa có file.</p>
				)}

				{canEdit && (
					<div className="flex flex-wrap gap-2">
						<input
							ref={inputRef}
							type="file"
							accept={accept.join(",")}
							className="hidden"
							onChange={(e) => {
								void upload(e.target.files?.[0]);
								e.target.value = "";
							}}
						/>
						<Button
							variant="outline"
							size="sm"
							disabled={!editable || uploading}
							title={disabledReason}
							onClick={() => inputRef.current?.click()}
						>
							{uploading ? <Spinner /> : <UploadIcon />}
							{file ? "Thay file" : "Tải file lên"}
						</Button>
						{file && (
							<DeleteAction
								size="sm"
								variant="outline"
								label="Gỡ file"
								title={removeTitle}
								description="File sẽ bị xoá khỏi hệ thống."
								successMessage="Đã gỡ file"
								disabledReason={disabledReason}
								onDelete={onRemove}
							/>
						)}
					</div>
				)}
			</CardContent>
		</Card>
	);
}
