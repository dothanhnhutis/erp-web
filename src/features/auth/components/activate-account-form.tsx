import { useForm } from "@tanstack/react-form";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import * as z from "zod";
import type { ActivationInfo } from "#/api/auth-api";
import globalServices from "#/api/global";
import {
	PasswordFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { Button } from "#/components/ui/button";
import { Field, FieldGroup } from "#/components/ui/field";
import { Spinner } from "#/components/ui/spinner";
import { toast } from "#/components/ui/toast";
import { applyServerErrors, getErrorMessage } from "#/lib/form-errors";
import { passwordSchema, usernameSchema } from "../schemas";
import {
	AuthHeader,
	AuthLinkChecking,
	AuthLinkInvalid,
	isLinkError,
} from "./auth-layout";

/** Trang mở từ email mời: `/activate?token=...` */
export function ActivateAccountForm({ token }: { token: string | undefined }) {
	const check = useQuery({
		queryKey: ["auth", "activate-check", token],
		queryFn: async () =>
			(await globalServices.auth.checkActivationToken(token as string)).data,
		enabled: !!token,
		retry: false,
		staleTime: Number.POSITIVE_INFINITY,
		gcTime: 0,
	});

	if (!token || (check.isError && isLinkError(check.error))) {
		return (
			<AuthLinkInvalid
				title="Link kích hoạt không hợp lệ hoặc đã hết hạn"
				description="Link kích hoạt có hiệu lực trong 72 giờ và chỉ dùng được một lần. Hãy liên hệ quản trị viên để được gửi lại email mời."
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

	return <ActivateFields token={token} info={check.data} />;
}

function ActivateFields({
	token,
	info,
}: {
	token: string;
	info: ActivationInfo;
}) {
	const navigate = useNavigate();
	const activate = useMutation({
		mutationFn: globalServices.auth.activate.bind(globalServices.auth),
	});

	// Admin chưa đặt tên hiển thị → bắt buộc người dùng nhập
	const usernameRequired = !info.username;
	const schema = z
		.object({
			username: usernameRequired
				? usernameSchema.min(1, "Vui lòng nhập tên hiển thị")
				: usernameSchema,
			password: passwordSchema,
			confirmPassword: z.string(),
		})
		.refine((data) => data.password === data.confirmPassword, {
			message: "Mật khẩu nhập lại không khớp",
			path: ["confirmPassword"],
		});

	const form = useForm({
		defaultValues: {
			username: info.username ?? "",
			password: "",
			confirmPassword: "",
		},
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			try {
				await activate.mutateAsync({
					token,
					password: value.password,
					// Bỏ trống = giữ tên admin đã nhập
					username: value.username.trim() || undefined,
				});
				toast.add({
					type: "success",
					title: "Kích hoạt tài khoản thành công",
					description: "Vui lòng đăng nhập để bắt đầu sử dụng.",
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
					title="Kích hoạt tài khoản"
					description={
						<>
							Chào mừng{" "}
							<span className="font-medium text-foreground">{info.email}</span>.
							Đặt mật khẩu để bắt đầu sử dụng hệ thống.
						</>
					}
				/>

				<input
					type="email"
					name="email"
					autoComplete="username"
					value={info.email}
					readOnly
					hidden
				/>

				<form.Field name="username">
					{(field) => (
						<TextFormField
							field={field}
							label="Tên hiển thị"
							required={usernameRequired}
							autoComplete="name"
							maxLength={100}
						/>
					)}
				</form.Field>
				<form.Field name="password">
					{(field) => (
						<PasswordFormField
							field={field}
							label="Mật khẩu"
							description="Từ 8 đến 128 ký tự."
							autoComplete="new-password"
							required
						/>
					)}
				</form.Field>
				<form.Field name="confirmPassword">
					{(field) => (
						<PasswordFormField
							field={field}
							label="Nhập lại mật khẩu"
							autoComplete="new-password"
							required
						/>
					)}
				</form.Field>

				<form.Subscribe selector={(state) => state.isSubmitting}>
					{(isSubmitting) => (
						<Field>
							<Button type="submit" disabled={isSubmitting}>
								{isSubmitting && <Spinner />}
								Kích hoạt tài khoản
							</Button>
						</Field>
					)}
				</form.Subscribe>
			</FieldGroup>
		</form>
	);
}
