import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { ClipboardCheckIcon } from "lucide-react";
import type { LotDetail } from "#/api/lot-api";
import { StatusBadge } from "#/components/common/status-badge";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { Spinner } from "#/components/ui/spinner";
import { usePermission } from "#/features/auth/permissions";
import { runAction } from "#/lib/run-action";
import {
	releaseCheckLabels,
	releaseCheckStateMap,
	reportStatusMap,
	testResultMap,
} from "../constants";
import { useCreateReport } from "../hooks";
import {
	releaseCheckQueryOptions,
	reportListQueryOptions,
	specListQueryOptions,
} from "../queries";

export function ReleaseCheckCard({ lot }: { lot: LotDetail }) {
	const { data } = useQuery(releaseCheckQueryOptions(lot.id));
	if (data?.mode !== "GMP" || lot.status === "REJECTED") return null;
	return (
		<Card>
			<CardHeader>
				<CardTitle>Điều kiện duyệt lô</CardTitle>
				<CardDescription>
					{data.blocked
						? "Còn thiếu thì chưa duyệt được lô."
						: "Lô đủ hồ sơ để duyệt."}
				</CardDescription>
			</CardHeader>
			<CardContent>
				<ul className="space-y-2 text-sm">
					{data.items.map((item) => (
						<li
							key={item.kind}
							className="flex items-center justify-between gap-3"
						>
							<span>{releaseCheckLabels[item.kind]}</span>
							<StatusBadge status={item.state} map={releaseCheckStateMap} />
						</li>
					))}
				</ul>
			</CardContent>
		</Card>
	);
}

export function LotReportsCard({ lot }: { lot: LotDetail }) {
	const navigate = useNavigate();
	const canQc = usePermission("LOT_QC");
	const canViewItem = usePermission("ITEM_VIEW");
	const reports = useQuery(
		reportListQueryOptions({ lot_id: lot.id, page_size: 20 }),
	);
	const specs = useQuery({
		...specListQueryOptions({
			item_id: lot.item.id,
			status: "ACTIVE",
			page_size: 1,
		}),
		enabled: canViewItem,
	});
	const create = useCreateReport();
	const list = reports.data?.items ?? [];
	const hasSpec = (specs.data?.items.length ?? 0) > 0;
	const open = list.some(
		(r) => r.status === "DRAFT" || r.status === "SUBMITTED",
	);
	if (list.length === 0 && !hasSpec) return null;

	const start = () =>
		runAction(async () => {
			const { data } = await create.mutateAsync(lot.id);
			await navigate({
				to: "/test-reports/$reportId",
				params: { reportId: data.id },
			});
		}, "Đã lập phiếu kiểm nghiệm");

	return (
		<Card>
			<CardHeader>
				<CardTitle>Phiếu kiểm nghiệm</CardTitle>
				<CardDescription>
					Nhập kết quả theo tiêu chuẩn chất lượng của hàng.
				</CardDescription>
			</CardHeader>
			<CardContent className="space-y-3">
				{list.length === 0 && (
					<p className="text-sm text-muted-foreground">Chưa có phiếu.</p>
				)}
				{list.map((r) => (
					<Link
						key={r.id}
						to="/test-reports/$reportId"
						params={{ reportId: r.id }}
						className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3 py-2 text-sm hover:bg-muted/50"
					>
						<span className="font-mono">{r.report_number}</span>
						<span className="flex gap-1.5">
							{r.result && r.status !== "CANCELLED" && (
								<StatusBadge status={r.result} map={testResultMap} />
							)}
							<StatusBadge status={r.status} map={reportStatusMap} />
						</span>
					</Link>
				))}
				{canQc && hasSpec && !open && lot.status !== "REJECTED" && (
					<Button
						variant="outline"
						size="sm"
						disabled={create.isPending}
						onClick={() => start().catch(() => {})}
					>
						{create.isPending ? <Spinner /> : <ClipboardCheckIcon />}
						Lập phiếu kiểm nghiệm
					</Button>
				)}
			</CardContent>
		</Card>
	);
}
