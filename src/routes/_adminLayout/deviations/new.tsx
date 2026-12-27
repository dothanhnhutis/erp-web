import { createFileRoute } from "@tanstack/react-router";
import * as z from "zod";
import { requirePermission } from "#/features/auth/guards";
import { lotDetailQueryOptions } from "#/features/lots/queries";
import { productionOrderDetailQueryOptions } from "#/features/production-orders/queries";
import { NewCasePage } from "#/features/quality/cases/case-page";
import { deviationKind } from "#/features/quality/cases/kinds";
import { todayVN } from "#/lib/format";
import { idSearchSchema } from "#/lib/list-search";

export const Route = createFileRoute("/_adminLayout/deviations/new")({
	validateSearch: z.object({
		lot_id: idSearchSchema,
		order_id: idSearchSchema,
	}),
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, deviationKind.write),
	loaderDeps: ({ search }) => search,
	loader: async ({ context: { queryClient }, deps }) => {
		const [lot, order] = await Promise.all([
			deps.lot_id &&
				queryClient.ensureQueryData(lotDetailQueryOptions(deps.lot_id)),
			deps.order_id &&
				queryClient.ensureQueryData(
					productionOrderDetailQueryOptions(deps.order_id),
				),
		]);
		return {
			lots: lot ? [{ id: lot.id, lot_code: lot.lot_code }] : [],
			order: order
				? {
						id: order.id,
						order_number: order.order_number,
						batch_no: order.batch_no,
					}
				: null,
			area: order ? "PRODUCTION" : "",
			occurred_on: todayVN(),
		};
	},
	component: NewDeviationPage,
});

function NewDeviationPage() {
	return <NewCasePage kind={deviationKind} initial={Route.useLoaderData()} />;
}
