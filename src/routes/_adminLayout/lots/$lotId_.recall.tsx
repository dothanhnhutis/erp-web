import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { PartySummary } from "#/components/common/code-name";
import { LoadError } from "#/components/common/load-error";
import { PageHeader } from "#/components/common/page-header";
import { Skeleton } from "#/components/ui/skeleton";
import { requirePermission } from "#/features/auth/guards";
import { lotDetailQueryOptions } from "#/features/lots/queries";
import { RecallView } from "#/features/recall/components/recall-view";
import { lotRecallQueryOptions } from "#/features/recall/queries";

export const Route = createFileRoute("/_adminLayout/lots/$lotId_/recall")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_VIEW"),
	loader: ({ context, params }) => {
		void context.queryClient.prefetchQuery(lotRecallQueryOptions(params.lotId));
		return context.queryClient.ensureQueryData(
			lotDetailQueryOptions(params.lotId),
		);
	},
	component: LotRecallPage,
});

function LotRecallPage() {
	const { lotId } = Route.useParams();
	const { data: lot } = useSuspenseQuery(lotDetailQueryOptions(lotId));
	const recall = useQuery(lotRecallQueryOptions(lotId));

	return (
		<div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb={`Thu hồi ${lot.lot_code}`}
				back={{
					to: "/lots/$lotId",
					params: { lotId },
					label: `Lô ${lot.lot_code}`,
				}}
				title={
					<span>
						Thu hồi lô <span className="font-mono">{lot.lot_code}</span>
					</span>
				}
				description={
					<>
						<PartySummary name={lot.item.name} code={lot.item.code} />
						<div>Khách đã nhận hàng từ lô này và từ mọi lô làm ra từ nó.</div>
					</>
				}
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
				<RecallView subject={`lô ${lot.lot_code}`} recall={recall.data} />
			)}
		</div>
	);
}
