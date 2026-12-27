import { createFileRoute } from "@tanstack/react-router";
import { requirePermission } from "#/features/auth/guards";
import { CasePage } from "#/features/quality/cases/case-page";
import { caseDetailQueryOptions } from "#/features/quality/cases/queries";
import { auditKind } from "#/features/quality/cases/system-kinds";

export const Route = createFileRoute("/_adminLayout/internal-audits/$caseId")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_VIEW"),
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(
			caseDetailQueryOptions(auditKind, params.caseId),
		),
	component: InternalAuditPage,
});

function InternalAuditPage() {
	return <CasePage kind={auditKind} id={Route.useParams().caseId} />;
}
