import { useQuery } from "@tanstack/react-query";
import {
	DownloadIcon,
	FileTextIcon,
	PencilIcon,
	UploadIcon,
} from "lucide-react";
import { useState } from "react";
import globalServices from "#/api/global";
import type { ItemDocument } from "#/api/item-api";
import { DeleteAction } from "#/components/common/delete-action";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { Checkbox } from "#/components/ui/checkbox";
import { Label } from "#/components/ui/label";
import { Skeleton } from "#/components/ui/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "#/components/ui/table";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { useDialogState } from "#/hooks/use-dialog-state";
import { getErrorMessage } from "#/lib/form-errors";
import { formatDate, formatDateTime, formatFileSize } from "#/lib/format";
import { cn } from "#/lib/utils";
import { docTypeLabels } from "../constants";
import { useDocumentMutations } from "../hooks";
import { itemDocumentsQueryOptions } from "../queries";
import { DocumentDialog } from "./document-dialog";

/** Mở link tải (URL ký sống 5 phút). Mở tab trước khi gọi API để không bị chặn popup */
async function openDocument(itemId: string, document: ItemDocument) {
	const tab = window.open("", "_blank");
	try {
		const { data } = await globalServices.item.downloadDocument(
			itemId,
			document.id,
		);
		if (tab) tab.location.href = data.url;
		else window.location.href = data.url;
	} catch (error) {
		tab?.close();
		toast.add({ type: "error", title: getErrorMessage(error) });
	}
}

/** Tài liệu hàng hoá (MSDS, TDS, chứng nhận...) có lịch sử phiên bản */
export function DocumentsCard({ itemId }: { itemId: string }) {
	const canEdit = usePermission("ITEM_UPDATE");
	const [currentOnly, setCurrentOnly] = useState(false);
	const dialog = useDialogState<ItemDocument>();
	const { remove } = useDocumentMutations(itemId);
	const docs = useQuery(itemDocumentsQueryOptions(itemId));
	const rows = (docs.data ?? []).filter((d) => !currentOnly || d.is_current);

	return (
		<Card>
			<CardHeader className="flex flex-row items-start justify-between gap-4">
				<div className="space-y-1.5">
					<CardTitle>Tài liệu</CardTitle>
					<CardDescription>
						PDF, DOC, DOCX tối đa 20 MB. Tải bản mới không xoá bản cũ.
					</CardDescription>
				</div>
				{canEdit && (
					<Button variant="outline" onClick={dialog.openCreate}>
						<UploadIcon />
						Tải lên
					</Button>
				)}
			</CardHeader>
			<CardContent className="space-y-3">
				<div className="flex items-center gap-2">
					<Checkbox
						id="docs-current-only"
						checked={currentOnly}
						onCheckedChange={setCurrentOnly}
					/>
					<Label htmlFor="docs-current-only" className="font-normal">
						Chỉ hiện bản hiện hành
					</Label>
				</div>
				<div className="overflow-x-auto rounded-2xl border">
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>Tài liệu</TableHead>
								<TableHead>Loại</TableHead>
								<TableHead>NCC</TableHead>
								<TableHead>Hiệu lực</TableHead>
								<TableHead>Tải lên</TableHead>
								<TableHead className="w-28" />
							</TableRow>
						</TableHeader>
						<TableBody>
							{docs.isPending ? (
								<TableRow>
									<TableCell colSpan={6}>
										<Skeleton className="h-8 w-full" />
									</TableCell>
								</TableRow>
							) : docs.isError ? (
								<TableRow>
									<TableCell
										colSpan={6}
										className="h-20 text-center text-destructive"
									>
										{getErrorMessage(docs.error, "Không tải được tài liệu")}
									</TableCell>
								</TableRow>
							) : rows.length === 0 ? (
								<TableRow>
									<TableCell
										colSpan={6}
										className="h-20 text-center text-muted-foreground"
									>
										Chưa có tài liệu nào.
									</TableCell>
								</TableRow>
							) : (
								rows.map((doc) => (
									<TableRow
										key={doc.id}
										className={cn(!doc.is_current && "text-muted-foreground")}
									>
										<TableCell className="max-w-72">
											<div className="flex items-start gap-2">
												<FileTextIcon className="mt-0.5 size-4 shrink-0" />
												<div className="min-w-0">
													<div
														className="truncate font-medium"
														title={doc.title}
													>
														{doc.title}
														{doc.version && (
															<span className="ml-1 font-normal text-muted-foreground">
																({doc.version})
															</span>
														)}
													</div>
													<div
														className="truncate text-xs text-muted-foreground"
														title={doc.original_name}
													>
														{doc.original_name} · {formatFileSize(doc.size)}
													</div>
													<div className="mt-1 flex gap-1">
														{doc.is_current ? (
															<Badge variant="secondary">Hiện hành</Badge>
														) : (
															<Badge variant="outline">Bản cũ</Badge>
														)}
														{doc.is_expired && (
															<Badge variant="destructive">Hết hạn</Badge>
														)}
													</div>
												</div>
											</div>
										</TableCell>
										<TableCell>{docTypeLabels[doc.doc_type]}</TableCell>
										<TableCell className="text-xs">
											{doc.vendor ? (
												<span title={doc.vendor.name}>{doc.vendor.code}</span>
											) : (
												"—"
											)}
										</TableCell>
										<TableCell className="text-xs whitespace-nowrap">
											{doc.issued_on || doc.expires_on ? (
												<>
													{formatDate(doc.issued_on)} →{" "}
													{formatDate(doc.expires_on)}
												</>
											) : (
												"—"
											)}
										</TableCell>
										<TableCell className="text-xs">
											<div>
												{doc.uploaded_by.username ?? doc.uploaded_by.email}
											</div>
											<div className="text-muted-foreground">
												{formatDateTime(doc.created_at)}
											</div>
										</TableCell>
										<TableCell>
											<div className="flex justify-end">
												<Button
													variant="ghost"
													size="icon-sm"
													title="Mở / tải về"
													aria-label="Mở / tải về"
													onClick={() => openDocument(itemId, doc)}
												>
													<DownloadIcon />
												</Button>
												{canEdit && (
													<>
														<Button
															variant="ghost"
															size="icon-sm"
															title="Sửa thông tin"
															aria-label="Sửa thông tin"
															onClick={() => dialog.openEdit(doc)}
														>
															<PencilIcon />
														</Button>
														<DeleteAction
															size="sm"
															iconOnly
															label="Xoá tài liệu"
															title={`Xoá tài liệu "${doc.title}"?`}
															description="Chỉ dùng khi tải lên nhầm. Muốn thay bản mới hãy tải lên bản mới (bản cũ giữ trong lịch sử)."
															successMessage="Đã xoá tài liệu"
															onDelete={() => remove.mutateAsync(doc.id)}
														/>
													</>
												)}
											</div>
										</TableCell>
									</TableRow>
								))
							)}
						</TableBody>
					</Table>
				</div>
			</CardContent>

			<DocumentDialog
				key={dialog.key}
				open={dialog.open}
				onOpenChange={dialog.onOpenChange}
				itemId={itemId}
				document={dialog.target ?? undefined}
			/>
		</Card>
	);
}
