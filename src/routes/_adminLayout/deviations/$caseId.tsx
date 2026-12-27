import { createFileRoute } from "@tanstack/react-router";
import { requirePermission } from "#/features/auth/guards";
import { CasePage } from "#/features/quality/cases/case-page";
import { deviationKind } from "#/features/quality/cases/kinds";
import { caseDetailQueryOptions } from "#/features/quality/cases/queries";

export const Route = createFileRoute("/_adminLayout/deviations/$caseId")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_VIEW"),
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(
			caseDetailQueryOptions(deviationKind, params.caseId),
		),
	component: DeviationPage,
});

function DeviationPage() {
	return <CasePage kind={deviationKind} id={Route.useParams().caseId} />;
}
