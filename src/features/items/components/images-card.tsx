import { ImagePlusIcon, StarIcon } from "lucide-react";
import { useRef } from "react";
import type { ItemDetail } from "#/api/item-api";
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
import { Spinner } from "#/components/ui/spinner";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { getErrorMessage } from "#/lib/form-errors";
import { formatFileSize } from "#/lib/format";
import { useImageMutations } from "../hooks";

const MAX_IMAGES = 10;
const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPT = ["image/jpeg", "image/png", "image/webp"];

/** Ảnh hàng hoá: JPG / PNG / WebP ≤ 10MB, tối đa 10 ảnh; ảnh đầu tiên tự thành ảnh chính */
export function ImagesCard({ item }: { item: ItemDetail }) {
	const canEdit = usePermission("ITEM_UPDATE");
	const inputRef = useRef<HTMLInputElement>(null);
	const { upload, setPrimary, remove } = useImageMutations(item.id);
	const full = item.images.length >= MAX_IMAGES;

	const uploadFiles = async (files: FileList | null) => {
		if (!files) return;
		const room = MAX_IMAGES - item.images.length;
		const list = Array.from(files);
		if (list.length > room) {
			toast.add({
				type: "warning",
				title: `Chỉ thêm được ${room} ảnh nữa (tối đa ${MAX_IMAGES} ảnh)`,
			});
		}
		// Upload lần lượt: BE giới hạn số lượt upload và thứ tự quyết định ảnh chính
		for (const file of list.slice(0, room)) {
			if (!ACCEPT.includes(file.type)) {
				toast.add({
					type: "error",
					title: `${file.name}: chỉ nhận JPG, PNG, WebP`,
				});
				continue;
			}
			if (file.size > MAX_BYTES) {
				toast.add({ type: "error", title: `${file.name}: ảnh tối đa 10 MB` });
				continue;
			}
			try {
				await upload.mutateAsync(file);
			} catch (error) {
				toast.add({
					type: "error",
					title: `${file.name}: ${getErrorMessage(error)}`,
				});
				break;
			}
		}
	};

	return (
		<Card>
			<CardHeader className="flex flex-row items-start justify-between gap-4">
				<div className="space-y-1.5">
					<CardTitle>Ảnh</CardTitle>
					<CardDescription>
						JPG, PNG, WebP tối đa 10 MB; tối đa {MAX_IMAGES} ảnh. Ảnh chính hiện
						trong danh sách hàng hoá.
					</CardDescription>
				</div>
				{canEdit && (
					<>
						<input
							ref={inputRef}
							type="file"
							accept={ACCEPT.join(",")}
							multiple
							hidden
							onChange={(e) => {
								void uploadFiles(e.target.files);
								e.target.value = "";
							}}
						/>
						<Button
							variant="outline"
							disabled={full || upload.isPending}
							title={full ? `Đã đủ ${MAX_IMAGES} ảnh` : undefined}
							onClick={() => inputRef.current?.click()}
						>
							{upload.isPending ? <Spinner /> : <ImagePlusIcon />}
							Thêm ảnh
						</Button>
					</>
				)}
			</CardHeader>
			<CardContent>
				{item.images.length === 0 ? (
					<p className="py-8 text-center text-sm text-muted-foreground">
						Chưa có ảnh nào.
					</p>
				) : (
					<div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
						{item.images.map((image) => (
							<figure
								key={image.id}
								className="group relative overflow-hidden rounded-2xl border bg-muted"
							>
								<a href={image.url} target="_blank" rel="noreferrer">
									<img
										src={image.thumbnail_url}
										alt={image.original_name}
										loading="lazy"
										className="aspect-square w-full object-cover"
									/>
								</a>
								{image.is_primary && (
									<Badge className="absolute top-2 left-2">
										<StarIcon className="fill-current" />
										Ảnh chính
									</Badge>
								)}
								<figcaption className="flex items-center gap-1 border-t bg-background p-1.5">
									<span
										className="min-w-0 flex-1 truncate px-1 text-xs text-muted-foreground"
										title={image.original_name}
									>
										{image.width}×{image.height} · {formatFileSize(image.size)}
									</span>
									{canEdit && !image.is_primary && (
										<Button
											variant="ghost"
											size="icon-sm"
											title="Đặt làm ảnh chính"
											aria-label="Đặt làm ảnh chính"
											disabled={setPrimary.isPending}
											onClick={() =>
												setPrimary.mutate(image.id, {
													onError: (error) =>
														toast.add({
															type: "error",
															title: getErrorMessage(error),
														}),
												})
											}
										>
											<StarIcon />
										</Button>
									)}
									{canEdit && (
										<DeleteAction
											size="sm"
											iconOnly
											label="Xoá ảnh"
											title="Xoá ảnh này?"
											description={
												image.is_primary
													? "Đây là ảnh chính; ảnh cũ nhất còn lại sẽ thành ảnh chính."
													: undefined
											}
											successMessage="Đã xoá ảnh"
											onDelete={() => remove.mutateAsync(image.id)}
										/>
									)}
								</figcaption>
							</figure>
						))}
					</div>
				)}
			</CardContent>
		</Card>
	);
}
