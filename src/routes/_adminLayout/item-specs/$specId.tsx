import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import type { ItemSpecDetail } from "#/api/quality-api";
import { PageHeader } from "#/components/common/page-header";
import { StatusBadge } from "#/components/common/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { requirePermission } from "#/features/auth/guards";
import { usePermission } from "#/features/auth/permissions";
import { QualityAuditCard } from "#/features/quality/components/quality-audit-card";
import { QualityFilesCard } from "#/features/quality/components/quality-files-card";
import { SpecActions } from "#/features/quality/components/spec-actions";
import { SpecEditor } from "#/features/quality/components/spec-editor";
import { SpecView } from "#/features/quality/components/spec-view";
import { specDisplayStatus, specStatusMap } from "#/features/quality/constants";
import {
	specDetailQueryOptions,
	specListQueryOptions,
} from "#/features/quality/queries";

export const Route = createFileRoute("/_adminLayout/item-specs/$specId")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "ITEM_VIEW"),
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(specDetailQueryOptions(params.specId)),
	component: SpecDetailPage,
});

function SpecDetailPage() {
	const { specId } = Route.useParams();
	const { data: spec } = useSuspenseQuery(specDetailQueryOptions(specId));
	const canQc = usePermission("LOT_QC");
	const canViewFiles = usePermission("STOCK_VIEW");
	const [dirty, setDirty] = useState(false);
	const editable = canQc && spec.status === "DRAFT" && !spec.submitted;

	return (
		<div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb={`${spec.item.code} v${spec.version}`}
				back={{ to: "/item-specs", label: "Tiêu chuẩn chất lượng" }}
				title={
					<span className="flex flex-wrap items-center gap-3">
						{spec.item.name}
						<span className="font-mono text-muted-foreground">
							v{spec.version}
						</span>
						<StatusBadge status={specDisplayStatus(spec)} map={specStatusMap} />
					</span>
				}
				description={<span className="font-mono">{spec.item.code}</span>}
				actions={<SpecActions spec={spec} dirty={dirty} />}
			/>
			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
				<div className="min-w-0">
					{editable ? (
						<SpecEditor key={spec.id} spec={spec} onDirtyChange={setDirty} />
					) : (
						<SpecView spec={spec} />
					)}
				</div>
				<div className="space-y-6">
					<QualityAuditCard
						doc={spec}
						returned={spec.status === "DRAFT"}
						created="Lập tiêu chuẩn"
					/>
					<SpecVersionsCard spec={spec} />
					{canViewFiles && (
						<QualityFilesCard doc="ITEM_SPEC" id={spec.id} canAttach={canQc} />
					)}
				</div>
			</div>
		</div>
	);
}

function SpecVersionsCard({ spec }: { spec: ItemSpecDetail }) {
	const { data } = useQuery(
		specListQueryOptions({ item_id: spec.item.id, page_size: 50 }),
	);
	const others = data?.items.filter((s) => s.id !== spec.id) ?? [];
	if (others.length === 0) return null;
	return (
		<Card>
			<CardHeader>
				<CardTitle>Các phiên bản khác</CardTitle>
			</CardHeader>
			<CardContent className="space-y-2">
				{others.map((s) => (
					<Link
						key={s.id}
						to="/item-specs/$specId"
						params={{ specId: s.id }}
						className="flex items-center justify-between gap-2 text-sm hover:underline"
					>
						<span className="font-mono">v{s.version}</span>
						<StatusBadge status={specDisplayStatus(s)} map={specStatusMap} />
					</Link>
				))}
			</CardContent>
		</Card>
	);
}
