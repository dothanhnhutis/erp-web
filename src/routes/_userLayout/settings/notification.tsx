import { createFileRoute } from "@tanstack/react-router";
import { NotificationPreferencesCard } from "#/features/notifications/components/notification-preferences-card";
import { preferencesQueryOptions } from "#/features/notifications/queries";

export const Route = createFileRoute("/_userLayout/settings/notification")({
	loader: ({ context }) =>
		context.queryClient.prefetchQuery(preferencesQueryOptions),
	component: NotificationPreferencesCard,
});
