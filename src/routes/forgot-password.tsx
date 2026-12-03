import { createFileRoute } from "@tanstack/react-router";
import { AuthPage } from "#/features/auth/components/auth-layout";
import { ForgotPasswordForm } from "#/features/auth/components/forgot-password-form";
import { requireGuest } from "#/features/auth/guards";

export const Route = createFileRoute("/forgot-password")({
	beforeLoad: async ({ context }) => {
		await requireGuest(context.queryClient);
	},
	component: RouteComponent,
});

function RouteComponent() {
	return (
		<AuthPage>
			<ForgotPasswordForm />
		</AuthPage>
	);
}
