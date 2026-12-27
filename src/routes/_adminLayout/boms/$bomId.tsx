import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ListIcon } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "#/components/common/page-header";
import { StatusBadge } from "#/components/common/status-badge";
import { buttonVariants } from "#/components/ui/button";
import { requirePermission } from "#/features/auth/guards";
import { usePermission } from "#/features/auth/permissions";
import { BomActions } from "#/features/boms/components/bom-actions";
import { BomEditor } from "#/features/boms/components/bom-editor";
import { BomVersionsCard } from "#/features/boms/components/bom-versions-card";
import { BomAuditCard, BomView } from "#/features/boms/components/bom-view";
import {
	bomDisplayMap,
	bomDisplayStatus,
	productionTypeLabels,
} from "#/features/boms/constants";
import { bomDetailQueryOptions } from "#/features/boms/queries";
import { BomStepsCard } from "#/features/quality/components/bom-steps-card";

export const Route = createFileRoute("/_adminLayout/boms/$bomId")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "BOM_VIEW"),
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(bomDetailQueryOptions(params.bomId)),
	component: BomDetailPage,
});

function BomDetailPage() {
	const { bomId } = Route.useParams();
	const { data: bom } = useSuspenseQuery(bomDetailQueryOptions(bomId));
	const canUpdate = usePermission("BOM_UPDATE");
	const canViewOrders = usePermission("PRODUCTION_ORDER_VIEW");
	const [dirty, setDirty] = useState(false);
	const editable = canUpdate && bom.status === "DRAFT" && !bom.submitted;

	return (
		<div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb={`${bom.item.code} v${bom.version}`}
				back={{ to: "/boms", label: "Công thức" }}
				title={
					<span className="flex flex-wrap items-center gap-3">
						{bom.item.name}
						<span className="font-mono text-muted-foreground">
							v{bom.version}
						</span>
						<StatusBadge status={bomDisplayStatus(bom)} map={bomDisplayMap} />
					</span>
				}
				description={
					<span>
						<span className="font-mono">{bom.item.code}</span> ·{" "}
						{productionTypeLabels[bom.production_type]}
						{bom.submitted && " · đã gửi duyệt, chờ người duyệt"}
					</span>
				}
				actions={<BomActions bom={bom} dirty={dirty} />}
			/>

			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
				<div className="min-w-0 space-y-6">
					{editable ? (
						<BomEditor key={bom.id} bom={bom} onDirtyChange={setDirty} />
					) : (
						<BomView bom={bom} />
					)}
					<BomStepsCard bom={bom} editable={editable} />
				</div>
				<div className="space-y-6">
					<BomAuditCard bom={bom} />
					<BomVersionsCard bom={bom} />
					{canViewOrders && (
						<Link
							to="/production-orders"
							search={{ bom_id: bom.id }}
							className={buttonVariants({
								variant: "outline",
								className: "w-full",
							})}
						>
							<ListIcon />
							Lệnh sản xuất dùng bản này
						</Link>
					)}
				</div>
			</div>
		</div>
	);
}
