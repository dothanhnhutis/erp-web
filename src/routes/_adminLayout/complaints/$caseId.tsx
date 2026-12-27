import { createFileRoute } from "@tanstack/react-router";
import { requirePermission } from "#/features/auth/guards";
import { CasePage } from "#/features/quality/cases/case-page";
import { complaintKind } from "#/features/quality/cases/kinds";
import { caseDetailQueryOptions } from "#/features/quality/cases/queries";

export const Route = createFileRoute("/_adminLayout/complaints/$caseId")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_VIEW"),
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(
			caseDetailQueryOptions(complaintKind, params.caseId),
		),
	component: ComplaintPage,
});

function ComplaintPage() {
	return <CasePage kind={complaintKind} id={Route.useParams().caseId} />;
}
