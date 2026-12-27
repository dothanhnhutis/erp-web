import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CopyPlusIcon } from "lucide-react";
import { buttonVariants } from "#/components/ui/button";
import { requirePermission } from "#/features/auth/guards";
import { usePermission } from "#/features/auth/permissions";
import { CasesCard } from "#/features/quality/cases/case-cards";
import { CasePage } from "#/features/quality/cases/case-page";
import { caseDetailQueryOptions } from "#/features/quality/cases/queries";
import {
	documentKind,
	inUse,
	trainingKind,
} from "#/features/quality/cases/system-kinds";

export const Route = createFileRoute("/_adminLayout/documents/$caseId")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_VIEW"),
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(
			caseDetailQueryOptions(documentKind, params.caseId),
		),
	component: DocumentPage,
});

function DocumentPage() {
	const { caseId } = Route.useParams();
	const { data: doc } = useSuspenseQuery(
		caseDetailQueryOptions(documentKind, caseId),
	);
	const canWrite = usePermission(documentKind.write);
	return (
		<CasePage
			kind={documentKind}
			id={caseId}
			actions={
				canWrite &&
				inUse(doc) && (
					<Link
						to="/documents/new"
						search={{ from: caseId }}
						className={buttonVariants({ variant: "outline" })}
					>
						<CopyPlusIcon />
						Lập bản mới
					</Link>
				)
			}
			aside={
				<CasesCard
					kind={trainingKind}
					scope={{ document_id: caseId }}
					offer={!doc.superseded_at && doc.status !== "CANCELLED"}
				/>
			}
		/>
	);
}
