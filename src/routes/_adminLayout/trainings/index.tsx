import { createFileRoute } from "@tanstack/react-router";
import { requirePermission } from "#/features/auth/guards";
import {
	CaseListPage,
	caseSearchSchema,
} from "#/features/quality/cases/case-list";
import { caseListQueryOptions } from "#/features/quality/cases/queries";
import { trainingKind } from "#/features/quality/cases/system-kinds";

export const Route = createFileRoute("/_adminLayout/trainings/")({
	validateSearch: caseSearchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(
			caseListQueryOptions(trainingKind, deps),
		);
	},
	component: TrainingsPage,
});

function TrainingsPage() {
	return (
		<CaseListPage
			kind={trainingKind}
			search={Route.useSearch()}
			navigate={Route.useNavigate()}
		/>
	);
}
