import { createFileRoute } from "@tanstack/react-router";
import * as z from "zod";
import { requirePermission } from "#/features/auth/guards";
import { NewCasePage } from "#/features/quality/cases/case-page";
import { caseDetailQueryOptions } from "#/features/quality/cases/queries";
import {
	documentKind,
	nextVersion,
} from "#/features/quality/cases/system-kinds";
import { idSearchSchema } from "#/lib/list-search";

export const Route = createFileRoute("/_adminLayout/documents/new")({
	validateSearch: z.object({ from: idSearchSchema }),
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, documentKind.write),
	loaderDeps: ({ search }) => search,
	loader: async ({ context: { queryClient }, deps }) =>
		deps.from
			? nextVersion(
					await queryClient.ensureQueryData(
						caseDetailQueryOptions(documentKind, deps.from),
					),
				)
			: { category: "SOP", training_required: true },
	component: NewDocumentPage,
});

function NewDocumentPage() {
	return <NewCasePage kind={documentKind} initial={Route.useLoaderData()} />;
}
