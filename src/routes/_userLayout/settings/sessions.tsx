import { createFileRoute } from "@tanstack/react-router";
import { SessionsCard } from "#/features/account/components/sessions-card";
import { mySessionsQueryOptions } from "#/features/account/queries";

export const Route = createFileRoute("/_userLayout/settings/sessions")({
	loader: ({ context }) =>
		context.queryClient.prefetchQuery(mySessionsQueryOptions),
	component: SessionsCard,
});
