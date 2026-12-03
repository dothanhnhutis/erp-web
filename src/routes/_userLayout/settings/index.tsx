import { createFileRoute } from "@tanstack/react-router";
import { ChangePasswordCard } from "#/features/account/components/change-password-card";
import { ProfileCard } from "#/features/account/components/profile-card";

export const Route = createFileRoute("/_userLayout/settings/")({
	component: RouteComponent,
});

function RouteComponent() {
	return (
		<div className="space-y-6">
			<ProfileCard />
			<ChangePasswordCard />
		</div>
	);
}
