import { useForm } from "@tanstack/react-form";
import { useMutation } from "@tanstack/react-query";
import { MailCheckIcon } from "lucide-react";
import React from "react";
import * as z from "zod";
import { getRetryAfterSeconds } from "#/api/api";
import globalServices from "#/api/global";
import { Button } from "#/components/ui/button";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldGroup,
	FieldLabel,
} from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import { Spinner } from "#/components/ui/spinner";
import { toast } from "#/components/ui/toast";
import { useCountdown } from "#/hooks/use-countdown";
import { applyServerErrors, toFieldErrors } from "#/lib/form-errors";
import { AuthHeader, BackToLoginLink } from "./auth-layout";

const forgotPasswordSchema = z.object({
	email: z.email("Email không hợp lệ").max(255, "Email không hợp lệ"),
});

/** Chờ giữa hai lần gửi để tránh spam (BE giới hạn 5 lần / 15 phút / IP) */
const RESEND_COOLDOWN_SECONDS = 60;

export function ForgotPasswordForm() {
	const [sentTo, setSentTo] = React.useState<string | null>(null);
	const cooldown = useCountdown();

	const send = useMutation({
		mutationFn: (email: string) => globalServices.auth.forgotPassword(email),
	});

	const form = useForm({
		defaultValues: { email: "" },
		validators: { onSubmit: forgotPasswordSchema },
		onSubmit: async ({ value }) => {
			try {
				await send.mutateAsync(value.email);
				setSentTo(value.email);
				cooldown.start(RESEND_COOLDOWN_SECONDS);
			} catch (error) {
				const retryAfter = getRetryAfterSeconds(error);
				if (retryAfter) {
					cooldown.start(retryAfter);
					toast.add({
						type: "error",
						title: "Bạn đã yêu cầu quá nhiều lần",
						description: `Vui lòng thử lại sau ${formatWait(retryAfter)}.`,
					});
					return;
				}
				applyServerErrors(form, error);
			}
		},
	});

	// BE luôn trả 202 dù email có tồn tại hay không → thông báo trung tính
	if (sentTo) {
		return (
			<div className="flex flex-col items-center gap-4 text-center">
				<MailCheckIcon className="size-12 text-primary" />
				<div className="space-y-1">
					<h1 className="text-xl font-bold">Kiểm tra hộp thư của bạn</h1>
					<p className="text-sm text-balance text-muted-foreground">
						Nếu <span className="font-medium text-foreground">{sentTo}</span> có
						tài khoản, chúng tôi đã gửi link đặt lại mật khẩu. Link có hiệu lực
						trong 30 phút.
					</p>
				</div>
				<div className="flex w-full flex-col gap-2">
					<Button
						disabled={cooldown.running || send.isPending}
						onClick={() => form.handleSubmit()}
					>
						{send.isPending && <Spinner />}
						{cooldown.running
							? `Gửi lại sau ${cooldown.remaining}s`
							: "Gửi lại email"}
					</Button>
					<Button variant="ghost" onClick={() => setSentTo(null)}>
						Dùng email khác
					</Button>
					<BackToLoginLink />
				</div>
			</div>
		);
	}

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
					title="Quên mật khẩu"
					description="Nhập email đăng nhập, chúng tôi sẽ gửi link để bạn đặt lại mật khẩu."
				/>

				<form.Field name="email">
					{(field) => {
						const invalid = field.state.meta.errors.length > 0;
						return (
							<Field data-invalid={invalid}>
								<FieldLabel htmlFor={field.name}>Email</FieldLabel>
								<Input
									id={field.name}
									name={field.name}
									type="email"
									autoComplete="email"
									placeholder="m@example.com"
									value={field.state.value}
									onBlur={field.handleBlur}
									onChange={(e) => field.handleChange(e.target.value)}
									aria-invalid={invalid}
								/>
								<FieldError errors={toFieldErrors(field.state.meta.errors)} />
							</Field>
						);
					}}
				</form.Field>

				<form.Subscribe selector={(state) => state.isSubmitting}>
					{(isSubmitting) => (
						<Field>
							<Button type="submit" disabled={isSubmitting || cooldown.running}>
								{isSubmitting && <Spinner />}
								{cooldown.running
									? `Thử lại sau ${cooldown.remaining}s`
									: "Gửi link đặt lại mật khẩu"}
							</Button>
							<BackToLoginLink />
						</Field>
					)}
				</form.Subscribe>

				<FieldDescription className="text-center">
					Không nhận được email? Kiểm tra thư mục Spam hoặc liên hệ quản trị
					viên.
				</FieldDescription>
			</FieldGroup>
		</form>
	);
}

function formatWait(seconds: number) {
	if (seconds < 60) return `${seconds} giây`;
	return `${Math.ceil(seconds / 60)} phút`;
}
