import { createFileRoute } from "@tanstack/react-router";
import { requirePermission } from "#/features/auth/guards";
import {
	CaseListPage,
	caseSearchSchema,
} from "#/features/quality/cases/case-list";
import { deviationKind } from "#/features/quality/cases/kinds";
import { caseListQueryOptions } from "#/features/quality/cases/queries";

export const Route = createFileRoute("/_adminLayout/deviations/")({
	validateSearch: caseSearchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(
			caseListQueryOptions(deviationKind, deps),
		);
	},
	component: DeviationsPage,
});

function DeviationsPage() {
	return (
		<CaseListPage
			kind={deviationKind}
			newTo="/deviations/new"
			search={Route.useSearch()}
			navigate={Route.useNavigate()}
		/>
	);
}
