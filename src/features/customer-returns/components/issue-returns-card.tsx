import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { LoadError } from "#/components/common/load-error";
import { StatusBadge } from "#/components/common/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { Skeleton } from "#/components/ui/skeleton";
import { stockDocStatusMap } from "#/features/stock-docs/constants";
import { formatDateTime } from "#/lib/format";
import { returnListQueryOptions } from "../queries";

const SHOWN = 20;

export function IssueReturnsCard({ issueId }: { issueId: string }) {
	const returns = useQuery(
		returnListQueryOptions({ issue_id: issueId, page_size: SHOWN }),
	);
	const total = returns.data?.pagination.total ?? 0;
	return (
		<Card>
			<CardHeader>
				<CardTitle>Khách trả hàng</CardTitle>
			</CardHeader>
			<CardContent className="space-y-3">
				{returns.isPending ? (
					<Skeleton className="h-10 w-full" />
				) : !returns.data ? (
					<LoadError
						error={returns.error}
						fallback="Không tải được phiếu khách trả"
						onRetry={() => returns.refetch()}
					/>
				) : total === 0 ? (
					<p className="text-sm text-muted-foreground">
						Khách chưa trả hàng của phiếu này.
					</p>
				) : (
					<ul className="divide-y">
						{returns.data.items.map((ret) => (
							<li
								key={ret.id}
								className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
							>
								<div className="min-w-0">
									<Link
										to="/customer-returns/$returnId"
										params={{ returnId: ret.id }}
										className="font-mono text-sm hover:underline"
									>
										{ret.return_number}
									</Link>
									<div className="text-xs text-muted-foreground">
										{formatDateTime(ret.returned_at)}
										{ret.qc_pending_count > 0 &&
											` · ${ret.qc_pending_count} dòng chờ QC`}
									</div>
								</div>
								<StatusBadge status={ret.status} map={stockDocStatusMap} />
							</li>
						))}
					</ul>
				)}
				{total > SHOWN && (
					<Link
						to="/customer-returns"
						search={{ issue_id: issueId }}
						className="text-sm underline-offset-4 hover:underline"
					>
						Xem cả {total} phiếu
					</Link>
				)}
			</CardContent>
		</Card>
	);
}
