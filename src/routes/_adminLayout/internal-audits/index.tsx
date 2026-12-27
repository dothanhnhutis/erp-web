import { createFileRoute } from "@tanstack/react-router";
import { requirePermission } from "#/features/auth/guards";
import {
	CaseListPage,
	caseSearchSchema,
} from "#/features/quality/cases/case-list";
import { caseListQueryOptions } from "#/features/quality/cases/queries";
import { auditKind } from "#/features/quality/cases/system-kinds";

export const Route = createFileRoute("/_adminLayout/internal-audits/")({
	validateSearch: caseSearchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(
			caseListQueryOptions(auditKind, deps),
		);
	},
	component: InternalAuditsPage,
});

function InternalAuditsPage() {
	return (
		<CaseListPage
			kind={auditKind}
			search={Route.useSearch()}
			navigate={Route.useNavigate()}
		/>
	);
}
