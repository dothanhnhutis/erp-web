import { createFileRoute } from "@tanstack/react-router";

import { requirePermission } from "#/features/auth/guards";
import { NewCasePage } from "#/features/quality/cases/case-page";
import { auditKind } from "#/features/quality/cases/system-kinds";
import { todayVN } from "#/lib/format";

export const Route = createFileRoute("/_adminLayout/internal-audits/new")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, auditKind.write),
	loader: () => ({ planned_on: todayVN() }),
	component: NewInternalAuditPage,
});

function NewInternalAuditPage() {
	return <NewCasePage kind={auditKind} initial={Route.useLoaderData()} />;
}
