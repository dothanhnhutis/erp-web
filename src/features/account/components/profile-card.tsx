import { useForm } from "@tanstack/react-form";
import { useQuery } from "@tanstack/react-query";
import { ImageUpIcon, Trash2Icon } from "lucide-react";
import React from "react";
import * as z from "zod";
import { getRetryAfterSeconds } from "#/api/api";
import type { User } from "#/api/user-api";
import { ConfirmDialog } from "#/components/common/confirm-dialog";
import { TextFormField } from "#/components/common/form-fields";
import { getInitials } from "#/components/common/user-identity";
import { Avatar, AvatarFallback, AvatarImage } from "#/components/ui/avatar";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import { Spinner } from "#/components/ui/spinner";
import { toast } from "#/components/ui/toast";
import { authQueryOptions } from "#/features/auth/queries";
import { usernameSchema } from "#/features/auth/schemas";
import { applyServerErrors, getErrorMessage } from "#/lib/form-errors";
import { formatDate } from "#/lib/format";
import { useDeleteAvatar, useUpdateProfile, useUploadAvatar } from "../hooks";

export function ProfileCard() {
	const { data: user } = useQuery(authQueryOptions);
	if (!user) return null;

	return (
		<Card>
			<CardHeader>
				<CardTitle>Hồ sơ</CardTitle>
				<CardDescription>
					Ảnh đại diện và tên hiển thị trong hệ thống.
				</CardDescription>
			</CardHeader>
			<CardContent className="space-y-6">
				<AvatarSection user={user} />
				{/* key: nạp lại form khi tên trên server đổi (vd sửa ở tab khác) */}
				<ProfileForm key={user.username ?? ""} user={user} />
			</CardContent>
		</Card>
	);
}

// ----------------------------------------------------------------------------
// Ảnh đại diện
// ----------------------------------------------------------------------------

const AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];
const AVATAR_MAX_BYTES = 5 * 1024 * 1024;
const AVATAR_MIN_PX = 128;

/** Kiểm tra nhanh phía client (BE vẫn kiểm tra lại theo nội dung file) */
async function validateAvatar(file: File): Promise<string | null> {
	if (!AVATAR_TYPES.includes(file.type))
		return "Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP";
	if (file.size > AVATAR_MAX_BYTES) return "Ảnh tối đa 5 MB";
	try {
		const bitmap = await createImageBitmap(file);
		const tooSmall =
			bitmap.width < AVATAR_MIN_PX || bitmap.height < AVATAR_MIN_PX;
		bitmap.close();
		if (tooSmall)
			return `Ảnh phải có kích thước tối thiểu ${AVATAR_MIN_PX}×${AVATAR_MIN_PX} px`;
	} catch {
		return "Không đọc được file ảnh";
	}
	return null;
}

function AvatarSection({ user }: { user: User }) {
	const inputRef = React.useRef<HTMLInputElement>(null);
	const upload = useUploadAvatar();
	const remove = useDeleteAvatar();
	const [confirmDelete, setConfirmDelete] = React.useState(false);

	const onFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		e.target.value = ""; // chọn lại cùng file vẫn kích hoạt onChange
		if (!file) return;

		const problem = await validateAvatar(file);
		if (problem) {
			toast.add({ type: "error", title: problem });
			return;
		}
		try {
			await upload.mutateAsync(file);
			toast.add({ type: "success", title: "Đã cập nhật ảnh đại diện" });
		} catch (error) {
			const retryAfter = getRetryAfterSeconds(error);
			toast.add({
				type: "error",
				title: retryAfter
					? `Bạn đã đổi ảnh quá nhiều lần, thử lại sau ${Math.ceil(retryAfter / 60)} phút`
					: getErrorMessage(error, "Không tải được ảnh lên"),
			});
		}
	};

	return (
		<div className="flex items-center gap-4">
			<Avatar className="size-20">
				<AvatarImage src={user.avatar?.url} alt={user.username ?? user.email} />
				<AvatarFallback className="text-xl">{getInitials(user)}</AvatarFallback>
			</Avatar>
			<div className="space-y-2">
				<div className="flex flex-wrap gap-2">
					<Button
						variant="outline"
						size="sm"
						disabled={upload.isPending}
						onClick={() => inputRef.current?.click()}
					>
						{upload.isPending ? <Spinner /> : <ImageUpIcon />}
						{user.avatar ? "Đổi ảnh" : "Tải ảnh lên"}
					</Button>
					{user.avatar && (
						<Button
							variant="ghost"
							size="sm"
							disabled={remove.isPending}
							onClick={() => setConfirmDelete(true)}
						>
							<Trash2Icon />
							Xoá ảnh
						</Button>
					)}
				</div>
				<p className="text-xs text-muted-foreground">
					JPG, PNG hoặc WebP, tối đa 5 MB, tối thiểu 128×128 px. Ảnh sẽ được cắt
					vuông.
				</p>
			</div>
			<input
				ref={inputRef}
				type="file"
				accept={AVATAR_TYPES.join(",")}
				className="hidden"
				onChange={onFileChange}
			/>
			<ConfirmDialog
				open={confirmDelete}
				onOpenChange={setConfirmDelete}
				title="Xoá ảnh đại diện?"
				confirmLabel="Xoá ảnh"
				destructive
				onConfirm={async () => {
					try {
						await remove.mutateAsync();
						toast.add({ type: "success", title: "Đã xoá ảnh đại diện" });
					} catch (error) {
						toast.add({ type: "error", title: getErrorMessage(error) });
						throw error;
					}
				}}
			/>
		</div>
	);
}

// ----------------------------------------------------------------------------
// Tên hiển thị
// ----------------------------------------------------------------------------

const profileSchema = z.object({
	username: usernameSchema.min(1, "Vui lòng nhập tên hiển thị"),
});

function ProfileForm({ user }: { user: User }) {
	const update = useUpdateProfile();
	const form = useForm({
		defaultValues: { username: user.username ?? "" },
		validators: { onSubmit: profileSchema },
		onSubmit: async ({ value }) => {
			try {
				await update.mutateAsync({ username: value.username.trim() });
				toast.add({ type: "success", title: "Đã cập nhật hồ sơ" });
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	return (
		<form
			onSubmit={(e) => {
				e.preventDefault();
				e.stopPropagation();
				form.handleSubmit();
			}}
		>
			<FieldGroup>
				<Field>
					<FieldLabel htmlFor="email">Email đăng nhập</FieldLabel>
					<Input id="email" value={user.email} disabled readOnly />
				</Field>
				<form.Field name="username">
					{(field) => (
						<TextFormField
							field={field}
							label="Tên hiển thị"
							autoComplete="name"
							maxLength={100}
						/>
					)}
				</form.Field>
				<CardFooter className="justify-between px-0">
					<span className="text-xs text-muted-foreground">
						Tham gia từ {formatDate(user.created_at)}
					</span>
					<form.Subscribe
						selector={(state) => [state.isDirty, state.isSubmitting] as const}
					>
						{([isDirty, isSubmitting]) => (
							<Button type="submit" disabled={!isDirty || isSubmitting}>
								{isSubmitting && <Spinner />}
								Lưu thay đổi
							</Button>
						)}
					</form.Subscribe>
				</CardFooter>
			</FieldGroup>
		</form>
	);
}
