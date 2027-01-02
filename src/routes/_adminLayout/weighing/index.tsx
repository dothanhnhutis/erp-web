import { useQueries } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRightIcon, ScanLineIcon } from "lucide-react";
import { useState } from "react";
import { LoadError } from "#/components/common/load-error";
import { PageHeader } from "#/components/common/page-header";
import { StatusBadge } from "#/components/common/status-badge";
import { Button } from "#/components/ui/button";
import { Skeleton } from "#/components/ui/skeleton";
import { requirePermission } from "#/features/auth/guards";
import { orderStatusMap } from "#/features/production-orders/constants";
import { productionOrderListQueryOptions } from "#/features/production-orders/queries";
import { wrongKind } from "#/features/scan/scan-button";
import { ScannerDialog } from "#/features/scan/scanner-dialog";
import { useScanResolver } from "#/features/scan/use-scan-resolver";
import { orderProblem } from "#/features/weighing/open-order";
import { formatDate, formatNumber } from "#/lib/format";

const LISTS = (["IN_PROGRESS", "RELEASED"] as const).map((status) =>
	productionOrderListQueryOptions({
		status,
		production_type: "COMPOUNDING",
		page_size: 100,
		sort: "planned_start:desc",
	}),
);

export const Route = createFileRoute("/_adminLayout/weighing/")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_ISSUE_WEIGH"),
	loader: ({ context }) => {
		for (const list of LISTS) void context.queryClient.prefetchQuery(list);
	},
	component: WeighingPage,
});

function WeighingPage() {
	const navigate = Route.useNavigate();
	const resolve = useScanResolver();
	const [scanning, setScanning] = useState(false);
	const lists = useQueries({ queries: LISTS });
	const failed = lists.find((l) => l.isError);
	const orders = lists.flatMap((l) => l.data?.items ?? []);

	return (
		<div className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-6">
			<PageHeader
				title="Cân nguyên liệu"
				description="Quét mã trên phiếu cân để mở lệnh, rồi quét nhãn từng nguyên liệu và nhập số cân."
			/>
			<Button
				size="lg"
				className="h-14 w-full text-base"
				onClick={() => setScanning(true)}
			>
				<ScanLineIcon />
				Quét phiếu cân
			</Button>

			<section className="space-y-3">
				<h2 className="font-semibold">Hoặc chọn lệnh pha chế đang chạy</h2>
				{failed ? (
					<LoadError
						error={failed.error}
						fallback="Không tải được danh sách lệnh"
						onRetry={() => failed.refetch()}
					/>
				) : lists.some((l) => l.isPending) ? (
					<Skeleton className="h-40 w-full rounded-2xl" />
				) : orders.length === 0 ? (
					<p className="text-sm text-muted-foreground">
						Chưa có lệnh pha chế nào đã phát.
					</p>
				) : (
					<ul className="space-y-2">
						{orders.map((o) => (
							<li key={o.id}>
								<Link
									to="/weighing/$orderId"
									params={{ orderId: o.id }}
									className="flex items-center gap-3 rounded-2xl border bg-card p-4 hover:bg-muted/50"
								>
									<div className="min-w-0 flex-1 space-y-1">
										<div className="flex flex-wrap items-center gap-2">
											<span className="font-mono font-medium">
												{o.order_number}
											</span>
											<StatusBadge status={o.status} map={orderStatusMap} />
										</div>
										<div className="break-words">{o.item.name}</div>
										<div className="text-xs text-muted-foreground">
											Lô <span className="font-mono">{o.batch_no}</span> ·{" "}
											{formatNumber(o.planned_qty)} {o.uom_code} · bắt đầu{" "}
											{formatDate(o.planned_start)}
										</div>
									</div>
									<ChevronRightIcon className="size-5 shrink-0 text-muted-foreground" />
								</Link>
							</li>
						))}
					</ul>
				)}
			</section>

			<ScannerDialog
				open={scanning}
				onOpenChange={setScanning}
				title="Quét phiếu cân"
				description="Đưa mã QR hoặc mã vạch trên phiếu cân vào khung hình, hoặc gõ số lệnh."
				onScan={async (code) => {
					const result = await resolve(code);
					if (result.kind !== "ORDER") return wrongKind(result, ["ORDER"]);
					const problem = orderProblem(result.order);
					if (problem) return problem;
					await navigate({
						to: "/weighing/$orderId",
						params: { orderId: result.order.id },
					});
					return { tone: "ok", text: result.order.order_number };
				}}
			/>
		</div>
	);
}
