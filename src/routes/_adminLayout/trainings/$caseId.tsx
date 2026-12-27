import { createFileRoute } from "@tanstack/react-router";
import { requirePermission } from "#/features/auth/guards";
import { CasePage } from "#/features/quality/cases/case-page";
import { caseDetailQueryOptions } from "#/features/quality/cases/queries";
import { trainingKind } from "#/features/quality/cases/system-kinds";

export const Route = createFileRoute("/_adminLayout/trainings/$caseId")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_VIEW"),
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(
			caseDetailQueryOptions(trainingKind, params.caseId),
		),
	component: TrainingPage,
});

function TrainingPage() {
	return <CasePage kind={trainingKind} id={Route.useParams().caseId} />;
}
