import { useForm } from "@tanstack/react-form";
import { useNavigate } from "@tanstack/react-router";
import * as z from "zod";
import { TextFormField } from "#/components/common/form-fields";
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
import {
	Field,
	FieldDescription,
	FieldError,
	FieldGroup,
	FieldLabel,
} from "#/components/ui/field";
import { Spinner } from "#/components/ui/spinner";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { usernameSchema } from "#/features/auth/schemas";
import { RoleCheckboxList } from "#/features/roles/components/role-checkbox-list";
import { applyServerErrors, toFieldErrors } from "#/lib/form-errors";
import { useCreateUser } from "../hooks";

const createUserSchema = z.object({
	email: z.email("Email không hợp lệ").max(255, "Email không hợp lệ"),
	username: usernameSchema,
	role_ids: z.array(z.string()),
});

/** Tạo người dùng: BE gửi email mời, người dùng tự đặt mật khẩu qua link kích hoạt */
export function CreateUserDialog({
	open,
	onOpenChange,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	const navigate = useNavigate();
	const create = useCreateUser();
	const canViewRoles = usePermission("ROLE_VIEW");

	const form = useForm({
		defaultValues: { email: "", username: "", role_ids: [] as string[] },
		validators: { onSubmit: createUserSchema },
		onSubmit: async ({ value }) => {
			try {
				const { data } = await create.mutateAsync({
					email: value.email.trim(),
					username: value.username.trim() || undefined,
					role_ids: value.role_ids,
				});
				toast.add({
					type: "success",
					title: "Đã tạo người dùng",
					description: `Email mời kích hoạt đã được gửi tới ${data.email}.`,
				});
				onOpenChange(false);
				form.reset();
				await navigate({
					to: "/users/$userId",
					params: { userId: data.id },
				});
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	return (
		<Dialog
			open={open}
			onOpenChange={(next) => {
				onOpenChange(next);
				if (!next) form.reset();
			}}
		>
			<DialogContent className="sm:max-w-lg">
				<DialogHeader>
					<DialogTitle>Thêm người dùng</DialogTitle>
					<DialogDescription>
						Hệ thống sẽ gửi email mời. Người dùng tự đặt mật khẩu qua link trong
						email (hiệu lực 72 giờ).
					</DialogDescription>
				</DialogHeader>
				<form
					id="create-user-form"
					onSubmit={(e) => {
						e.preventDefault();
						e.stopPropagation();
						form.handleSubmit();
					}}
				>
					<FieldGroup>
						<form.Field name="email">
							{(field) => (
								<TextFormField
									field={field}
									label="Email"
									type="email"
									required
									autoComplete="off"
									maxLength={255}
								/>
							)}
						</form.Field>
						<form.Field name="username">
							{(field) => (
								<TextFormField
									field={field}
									label="Tên hiển thị"
									description="Không bắt buộc. Người dùng có thể sửa khi kích hoạt."
									maxLength={100}
								/>
							)}
						</form.Field>
						{canViewRoles && (
							<form.Field name="role_ids">
								{(field) => (
									<Field>
										<FieldLabel>Vai trò</FieldLabel>
										<RoleCheckboxList
											value={field.state.value}
											onChange={field.handleChange}
										/>
										<FieldDescription>
											Có thể gán sau. Không gán được vai trò có quyền mà bạn
											không có.
										</FieldDescription>
										<FieldError
											errors={toFieldErrors(field.state.meta.errors)}
										/>
									</Field>
								)}
							</form.Field>
						)}
					</FieldGroup>
				</form>
				<DialogFooter>
					<DialogClose render={<Button variant="outline" />}>Huỷ</DialogClose>
					<form.Subscribe selector={(state) => state.isSubmitting}>
						{(isSubmitting) => (
							<Button
								type="submit"
								form="create-user-form"
								disabled={isSubmitting}
							>
								{isSubmitting && <Spinner />}
								Tạo và gửi email mời
							</Button>
						)}
					</form.Subscribe>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
