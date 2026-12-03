import { useForm } from "@tanstack/react-form";
import { Link, useNavigate } from "@tanstack/react-router";
import { cn } from "cn";
import { EyeIcon, EyeOffIcon } from "lucide-react";
import React from "react";
import { FetchAPIError } from "#/api/api";
import { loginSchema } from "#/api/auth-api";
import globalServices from "#/api/global";
import type { User } from "#/api/user-api";
import { queryClient } from "#/router";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import logo from "../assests/images/logo.png";
import { authQueryOptions } from "./feature/auth/queries";
import { useAuthStore } from "./feature/auth/store";
import { InputGroup, InputGroupAddon, InputGroupInput } from "./ui/input-group";
import { Spinner } from "./ui/spinner";
import { toast } from "./ui/toast";

export function LoginForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const navigate = useNavigate();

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
      const loginPromise = globalServices.auth.login(value);

      // 2. Hiển thị toast theo trạng thái của promise
      toast.promise(loginPromise, {
        loading: "Đang đăng nhập...",
        success: () => `Chào mừng bạn quay trở lại!`,
        error: (error) => {
          if (error instanceof FetchAPIError) {
            return (
              error.response?.data.error || "Email hoặc mật khẩu không hợp lệ"
            );
          }
          return "Không thể kết nối đến máy chủ";
        },
      });

      // 3. Xử lý logic sau khi API chạy xong (chuyển trang hoặc gán lỗi vào form)
      try {
        const u: User = {
          id: "123",
          avatar: null,
          email: "admin@erp.local",
          status: "ACTIVE",
          username: null,
          created_at: "",
          updated_at: "",
        };
        await loginPromise;
        form.reset();
        queryClient.setQueryData(authQueryOptions.queryKey, u);

        useAuthStore.getState().setAuthenticated(true);
        // await navigate({ to: "/users", replace: true });
      } catch (error) {
        if (error instanceof FetchAPIError) {
          // Gán lỗi trực tiếp xuống dưới ô input password
          form.setFieldMeta("password", (prev) => ({
            ...prev,
            errorMap: {
              ...prev.errorMap,
              onSubmit:
                error.response?.data.error ||
                "Email hoặc mật khẩu không hợp lệ",
            },
          }));
        }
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
                      {field.state.meta.errors.join(", ")}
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

          {/* <FieldSeparator>Or</FieldSeparator>
					<Field className="grid gap-4 sm:grid-cols-2">
						<Button variant="outline" type="button">
							<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
								<path
									d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"
									fill="currentColor"
								/>
							</svg>
							Continue with Apple
						</Button>
						<Button variant="outline" type="button">
							<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
								<path
									d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z"
									fill="currentColor"
								/>
							</svg>
							Continue with Google
						</Button>
					</Field> */}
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
