import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import type { CaseListQuery } from "#/api/case-api";
import { StatusBadge } from "#/components/common/status-badge";
import { buttonVariants } from "#/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { usePermission } from "#/features/auth/permissions";
import { useOperationMode } from "#/features/operation-mode/queries";
import { type CaseKind, complaintKind, deviationKind } from "./kinds";
import { caseListQueryOptions } from "./queries";

type Scope = Pick<CaseListQuery, "lot_id" | "order_id">;

function CasesCard({
	kind,
	newTo,
	scope,
	offer,
}: {
	kind: CaseKind;
	newTo: "/deviations/new" | "/complaints/new";
	scope: Scope;
	offer: boolean;
}) {
	const canView = usePermission("STOCK_VIEW");
	const canWrite = usePermission(kind.write);
	const { data } = useQuery({
		...caseListQueryOptions(kind, { ...scope, page_size: 20 }),
		enabled: canView,
	});
	const list = data?.items ?? [];
	const canCreate = canWrite && offer;
	if (!data || (list.length === 0 && !canCreate)) return null;
	return (
		<Card>
			<CardHeader>
				<CardTitle>{kind.title}</CardTitle>
			</CardHeader>
			<CardContent className="space-y-3">
				{list.map((c) => (
					<Link
						key={c.id}
						{...kind.detail(c.id)}
						className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3 py-2 text-sm hover:bg-muted/50"
					>
						<span className="min-w-0">
							<span className="font-mono">{c.doc_number}</span>
							<span className="block text-xs text-muted-foreground">
								{c.title}
							</span>
						</span>
						<StatusBadge status={c.status} map={kind.statusMap} />
					</Link>
				))}
				{canCreate && (
					<Link
						to={newTo}
						search={scope}
						className={buttonVariants({ variant: "outline", size: "sm" })}
					>
						<PlusIcon />
						{kind.createLabel}
					</Link>
				)}
			</CardContent>
		</Card>
	);
}

export function DeviationsCard(scope: Scope) {
	const { mode } = useOperationMode();
	return (
		<CasesCard
			kind={deviationKind}
			newTo="/deviations/new"
			scope={scope}
			offer={mode === "GMP"}
		/>
	);
}

export function LotComplaintsCard({ lotId }: { lotId: string }) {
	return (
		<CasesCard
			kind={complaintKind}
			newTo="/complaints/new"
			scope={{ lot_id: lotId }}
			offer={false}
		/>
	);
}
