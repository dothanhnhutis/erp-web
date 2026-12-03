import { createFileRoute } from "@tanstack/react-router";
import * as z from "zod";
import { ActivateAccountForm } from "#/features/auth/components/activate-account-form";
import { AuthPage } from "#/features/auth/components/auth-layout";

// Link trong email mời: {WEB_APP_URL}/activate?token=...
export const Route = createFileRoute("/activate")({
	validateSearch: z.object({
		token: z.string().max(128).optional().catch(undefined),
	}),
	component: RouteComponent,
});

function RouteComponent() {
	const { token } = Route.useSearch();
	return (
		<AuthPage>
			<ActivateAccountForm token={token} />
		</AuthPage>
	);
}
