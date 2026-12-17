import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import * as z from "zod";
import { LoadError } from "#/components/common/load-error";
import { PageHeader } from "#/components/common/page-header";
import { Skeleton } from "#/components/ui/skeleton";
import { requirePermission } from "#/features/auth/guards";
import { RecallView } from "#/features/recall/components/recall-view";
import { marketLotRecallQueryOptions } from "#/features/recall/queries";
import { idSearchSchema } from "#/lib/list-search";

export const Route = createFileRoute("/_adminLayout/market-lots/$code_/recall")(
	{
		validateSearch: z.object({ item_id: idSearchSchema }),
		beforeLoad: ({ context, location }) =>
			requirePermission(context.queryClient, location, "STOCK_VIEW"),
		component: MarketLotRecallPage,
	},
);

function MarketLotRecallPage() {
	const { code } = Route.useParams();
	const { item_id } = Route.useSearch();
	const recall = useQuery(marketLotRecallQueryOptions(code, item_id));

	return (
		<div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb={`Thu hồi ${code}`}
				back={{
					to: "/market-lots/$code",
					params: { code },
					search: { item_id },
					label: `Lô thị trường ${code}`,
				}}
				title={
					<span>
						Thu hồi lô thị trường <span className="font-mono">{code}</span>
					</span>
				}
				description="Khách đã nhận hàng từ mọi mẻ dùng số lô này và từ các lô làm ra từ đó."
			/>
			{recall.isPending ? (
				<Skeleton className="h-40 w-full rounded-2xl" />
			) : !recall.data ? (
				<LoadError
					error={recall.error}
					fallback="Không tải được danh sách thu hồi"
					onRetry={() => recall.refetch()}
				/>
			) : (
				<RecallView subject={`lô thị trường ${code}`} recall={recall.data} />
			)}
		</div>
	);
}
