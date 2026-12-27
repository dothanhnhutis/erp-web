import { createFileRoute } from "@tanstack/react-router";
import * as z from "zod";
import { requirePermission } from "#/features/auth/guards";
import { NewCasePage } from "#/features/quality/cases/case-page";
import { caseDetailQueryOptions } from "#/features/quality/cases/queries";
import {
	documentKind,
	trainingKind,
} from "#/features/quality/cases/system-kinds";
import { todayVN } from "#/lib/format";
import { idSearchSchema } from "#/lib/list-search";

export const Route = createFileRoute("/_adminLayout/trainings/new")({
	validateSearch: z.object({ document_id: idSearchSchema }),
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, trainingKind.write),
	loaderDeps: ({ search }) => search,
	loader: async ({ context: { queryClient }, deps }) => {
		const document =
			deps.document_id &&
			(await queryClient.ensureQueryData(
				caseDetailQueryOptions(documentKind, deps.document_id),
			));
		return {
			held_on: todayVN(),
			document: document || null,
			title: document ? document.title : "",
			attendees: [{}],
		};
	},
	component: NewTrainingPage,
});

function NewTrainingPage() {
	return <NewCasePage kind={trainingKind} initial={Route.useLoaderData()} />;
}
