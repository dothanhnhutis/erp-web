import { createFileRoute } from "@tanstack/react-router";
import { requirePermission } from "#/features/auth/guards";
import {
	CaseListPage,
	caseSearchSchema,
} from "#/features/quality/cases/case-list";
import { complaintKind } from "#/features/quality/cases/kinds";
import { caseListQueryOptions } from "#/features/quality/cases/queries";

export const Route = createFileRoute("/_adminLayout/complaints/")({
	validateSearch: caseSearchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(
			caseListQueryOptions(complaintKind, deps),
		);
	},
	component: ComplaintsPage,
});

function ComplaintsPage() {
	return (
		<CaseListPage
			kind={complaintKind}
			newTo="/complaints/new"
			search={Route.useSearch()}
			navigate={Route.useNavigate()}
		/>
	);
}
