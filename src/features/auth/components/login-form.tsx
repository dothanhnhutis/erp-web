import { useForm } from "@tanstack/react-form";
import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { EyeIcon, EyeOffIcon } from "lucide-react";
import React from "react";
import { getApiErrorMessage, isFetchAPIError } from "#/api/api";
import { loginSchema } from "#/api/auth-api";
import logo from "#/assests/images/logo.png";
import { Button } from "@/components/ui/button";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldGroup,
	FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
} from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { useLogin } from "../hooks";

export function LoginForm({
	className,
	redirect,
	...props
}: React.ComponentProps<"div"> & { redirect?: string }) {
	const login = useLogin({ redirect });

	const [showPassword, setShowPassword] = React.useState<boolean>(false);
	const form = useForm({
		defaultValues: {
			email: "",
			password: "",
		},
		validators: {
			onSubmit: loginSchema,
		},
		onSubmit: async ({ value }) => {
			try {
				await login.mutateAsync(value);
				toast.add({ type: "success", title: "Chào mừng bạn quay trở lại!" });
			} catch (error) {
				const status = isFetchAPIError(error) ? error.status : undefined;

				if (status !== undefined && status >= 400 && status < 500) {
					form.setFieldMeta("password", (prev) => ({
						...prev,
						errorMap: {
							...prev.errorMap,
							onSubmit: getApiErrorMessage(
								error,
								"Email hoặc mật khẩu không hợp lệ",
							),
						},
					}));
					return;
				}

				toast.add({
					type: "error",
					title: status
						? getApiErrorMessage(error, "Máy chủ đang gặp sự cố, thử lại sau")
						: "Không thể kết nối đến máy chủ",
				});
			}
		},
	});

	return (
		<div className={cn("flex flex-col gap-6", className)} {...props}>
			<form
				onSubmit={(e) => {
					e.preventDefault();
					e.stopPropagation();
					form.handleSubmit();
				}}
			>
				<FieldGroup>
					<div className="flex flex-col items-center gap-2 text-center">
						<img src={logo} alt="logo" className="aspect-square w-40" />
						<h1 className="text-xl font-bold">Chào mừng bạn đã trở lại</h1>
					</div>

					<form.Field name="email">
						{(field) => (
							<Field>
								<FieldLabel htmlFor={field.name}>Email</FieldLabel>
								<Input
									id={field.name}
									name={field.name}
									value={field.state.value}
									onBlur={field.handleBlur}
									onChange={(e) => field.handleChange(e.target.value)}
									type="email"
									placeholder="m@example.com"
									required
								/>
							</Field>
						)}
					</form.Field>

					<form.Field name="password">
						{(field) => {
							return (
								<Field>
									<div className="flex items-center justify-between">
										<FieldLabel htmlFor={field.name}>Mật khẩu</FieldLabel>
										<Link to="/forgot-password" className="text-sm">
											Quên mật khẩu?
										</Link>
									</div>
									<InputGroup>
										<InputGroupInput
											id={field.name}
											name={field.name}
											value={field.state.value}
											onBlur={field.handleBlur}
											onChange={(e) => field.handleChange(e.target.value)}
											type={showPassword ? "text" : "password"}
											placeholder="*************"
											required
										/>
										<InputGroupAddon align="inline-end">
											<Button
												variant="ghost"
												onClick={() => setShowPassword(!showPassword)}
											>
												{showPassword ? <EyeIcon /> : <EyeOffIcon />}
											</Button>
										</InputGroupAddon>
									</InputGroup>

									{field.state.meta.errors.length > 0 && (
										<FieldError>
											{field.state.meta.errors
												.map((e) => (typeof e === "string" ? e : e?.message))
												.join(", ")}
										</FieldError>
									)}
								</Field>
							);
						}}
					</form.Field>

					<form.Subscribe
						selector={(state) => [state.canSubmit, state.isSubmitting]}
					>
						{([canSubmit, isSubmitting]) => (
							<Field>
								<Button type="submit" disabled={!canSubmit}>
									{isSubmitting && <Spinner />}
									Đăng nhập
								</Button>
							</Field>
						)}
					</form.Subscribe>
				</FieldGroup>
			</form>
			<FieldDescription className="px-6 text-center">
				Bằng cách nhấp vào đăng nhập, bạn đồng ý với{" "}
				<Link to="/">Điều khoản Dịch vụ</Link> và{" "}
				<Link to="/">Chính sách Bảo mật</Link> của chúng tôi.
			</FieldDescription>
		</div>
	);
}
