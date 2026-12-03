import { useForm } from "@tanstack/react-form";
import * as z from "zod";
import { PasswordFormField } from "#/components/common/form-fields";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { FieldGroup } from "#/components/ui/field";
import { Spinner } from "#/components/ui/spinner";
import { toast } from "#/components/ui/toast";
import { passwordSchema } from "#/features/auth/schemas";
import { applyServerErrors } from "#/lib/form-errors";
import { useChangePassword } from "../hooks";

const changePasswordSchema = z
	.object({
		current_password: z.string().min(1, "Vui lòng nhập mật khẩu hiện tại"),
		new_password: passwordSchema,
		confirm_password: z.string(),
	})
	.refine((data) => data.new_password === data.confirm_password, {
		message: "Mật khẩu nhập lại không khớp",
		path: ["confirm_password"],
	})
	.refine((data) => data.new_password !== data.current_password, {
		message: "Mật khẩu mới phải khác mật khẩu hiện tại",
		path: ["new_password"],
	});

export function ChangePasswordCard() {
	const change = useChangePassword();
	const form = useForm({
		defaultValues: {
			current_password: "",
			new_password: "",
			confirm_password: "",
		},
		validators: { onSubmit: changePasswordSchema },
		onSubmit: async ({ value }) => {
			try {
				const { data } = await change.mutateAsync({
					current_password: value.current_password,
					new_password: value.new_password,
				});
				toast.add({
					type: "success",
					title: "Đã đổi mật khẩu",
					description:
						data.revoked_sessions > 0
							? `Đã đăng xuất ${data.revoked_sessions} thiết bị khác.`
							: undefined,
				});
				form.reset();
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	return (
		<Card>
			<CardHeader>
				<CardTitle>Đổi mật khẩu</CardTitle>
				<CardDescription>
					Sau khi đổi, mọi thiết bị khác đang đăng nhập sẽ bị đăng xuất. Thiết
					bị này vẫn giữ đăng nhập.
				</CardDescription>
			</CardHeader>
			<CardContent>
				<form
					onSubmit={(e) => {
						e.preventDefault();
						e.stopPropagation();
						form.handleSubmit();
					}}
				>
					<FieldGroup>
						<form.Field name="current_password">
							{(field) => (
								<PasswordFormField
									field={field}
									label="Mật khẩu hiện tại"
									autoComplete="current-password"
								/>
							)}
						</form.Field>
						<form.Field name="new_password">
							{(field) => (
								<PasswordFormField
									field={field}
									label="Mật khẩu mới"
									description="Từ 8 đến 128 ký tự."
									autoComplete="new-password"
								/>
							)}
						</form.Field>
						<form.Field name="confirm_password">
							{(field) => (
								<PasswordFormField
									field={field}
									label="Nhập lại mật khẩu mới"
									autoComplete="new-password"
								/>
							)}
						</form.Field>
						<form.Subscribe selector={(state) => state.isSubmitting}>
							{(isSubmitting) => (
								<div className="flex justify-end">
									<Button type="submit" disabled={isSubmitting}>
										{isSubmitting && <Spinner />}
										Đổi mật khẩu
									</Button>
								</div>
							)}
						</form.Subscribe>
					</FieldGroup>
				</form>
			</CardContent>
		</Card>
	);
}
