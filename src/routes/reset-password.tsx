import { createFileRoute } from "@tanstack/react-router";
import * as z from "zod";
import { AuthPage } from "#/features/auth/components/auth-layout";
import { ResetPasswordForm } from "#/features/auth/components/reset-password-form";

// Link trong email: {WEB_APP_URL}/reset-password?token=...
// Không chặn người đã đăng nhập: link có thể được mở trên trình duyệt đang đăng nhập tài khoản khác.
export const Route = createFileRoute("/reset-password")({
	validateSearch: z.object({
		token: z.string().max(128).optional().catch(undefined),
	}),
	component: RouteComponent,
});

function RouteComponent() {
	const { token } = Route.useSearch();
	return (
		<AuthPage>
			<ResetPasswordForm token={token} />
		</AuthPage>
	);
}
