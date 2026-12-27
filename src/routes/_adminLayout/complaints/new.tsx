import { createFileRoute } from "@tanstack/react-router";
import * as z from "zod";
import { requirePermission } from "#/features/auth/guards";
import { lotDetailQueryOptions } from "#/features/lots/queries";
import { NewCasePage } from "#/features/quality/cases/case-page";
import { complaintKind } from "#/features/quality/cases/kinds";
import { todayVN } from "#/lib/format";
import { idSearchSchema } from "#/lib/list-search";

export const Route = createFileRoute("/_adminLayout/complaints/new")({
	validateSearch: z.object({ lot_id: idSearchSchema }),
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, complaintKind.write),
	loaderDeps: ({ search }) => search,
	loader: async ({ context: { queryClient }, deps }) => {
		const lot =
			deps.lot_id &&
			(await queryClient.ensureQueryData(lotDetailQueryOptions(deps.lot_id)));
		return {
			lot: lot || null,
			item: lot ? lot.item : null,
			received_on: todayVN(),
		};
	},
	component: NewComplaintPage,
});

function NewComplaintPage() {
	return <NewCasePage kind={complaintKind} initial={Route.useLoaderData()} />;
}
