import { useForm } from "@tanstack/react-form";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import globalServices from "#/api/global";
import { PasswordFormField } from "#/components/common/form-fields";
import { Button, buttonVariants } from "#/components/ui/button";
import { Field, FieldGroup } from "#/components/ui/field";
import { Spinner } from "#/components/ui/spinner";
import { toast } from "#/components/ui/toast";
import { applyServerErrors, getErrorMessage } from "#/lib/form-errors";
import { newPasswordSchema } from "../schemas";
import {
	AuthHeader,
	AuthLinkChecking,
	AuthLinkInvalid,
	BackToLoginLink,
	isLinkError,
} from "./auth-layout";

/** Trang mở từ link email: `/reset-password?token=...` */
export function ResetPasswordForm({ token }: { token: string | undefined }) {
	const check = useQuery({
		queryKey: ["auth", "reset-password-check", token],
		queryFn: async () =>
			(await globalServices.auth.checkResetToken(token as string)).data,
		enabled: !!token,
		retry: false,
		staleTime: Number.POSITIVE_INFINITY,
		gcTime: 0,
	});

	if (!token || (check.isError && isLinkError(check.error))) {
		return (
			<AuthLinkInvalid
				title="Link không hợp lệ hoặc đã hết hạn"
				description="Link đặt lại mật khẩu chỉ dùng được một lần và có hiệu lực trong 30 phút. Hãy yêu cầu link mới."
				action={
					<Link
						to="/forgot-password"
						className={buttonVariants({ variant: "default" })}
					>
						Gửi lại link đặt lại mật khẩu
					</Link>
				}
			/>
		);
	}
	if (check.isError) {
		return (
			<AuthLinkInvalid
				title="Không kiểm tra được link"
				description={getErrorMessage(check.error)}
				action={<Button onClick={() => check.refetch()}>Thử lại</Button>}
			/>
		);
	}
	if (!check.data) return <AuthLinkChecking />;

	return <ResetPasswordFields token={token} email={check.data.email} />;
}

function ResetPasswordFields({
	token,
	email,
}: {
	token: string;
	email: string;
}) {
	const navigate = useNavigate();
	const reset = useMutation({
		mutationFn: (password: string) =>
			globalServices.auth.resetPassword({ token, password }),
	});

	const form = useForm({
		defaultValues: { password: "", confirmPassword: "" },
		validators: { onSubmit: newPasswordSchema },
		onSubmit: async ({ value }) => {
			try {
				await reset.mutateAsync(value.password);
				toast.add({
					type: "success",
					title: "Đã đặt lại mật khẩu",
					description: "Vui lòng đăng nhập bằng mật khẩu mới.",
				});
				await navigate({ to: "/", replace: true });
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
				<AuthHeader
					title="Đặt lại mật khẩu"
					description={
						<>
							Tài khoản{" "}
							<span className="font-medium text-foreground">{email}</span>. Sau
							khi đổi, mọi thiết bị đang đăng nhập sẽ bị đăng xuất.
						</>
					}
				/>

				{/* Giúp trình duyệt / trình quản lý mật khẩu lưu đúng tài khoản */}
				<input
					type="email"
					name="username"
					autoComplete="username"
					value={email}
					readOnly
					hidden
				/>

				<form.Field name="password">
					{(field) => (
						<PasswordFormField
							field={field}
							label="Mật khẩu mới"
							description="Từ 8 đến 128 ký tự."
							autoComplete="new-password"
						/>
					)}
				</form.Field>
				<form.Field name="confirmPassword">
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
						<Field>
							<Button type="submit" disabled={isSubmitting}>
								{isSubmitting && <Spinner />}
								Đặt lại mật khẩu
							</Button>
							<BackToLoginLink />
						</Field>
					)}
				</form.Subscribe>
			</FieldGroup>
		</form>
	);
}
