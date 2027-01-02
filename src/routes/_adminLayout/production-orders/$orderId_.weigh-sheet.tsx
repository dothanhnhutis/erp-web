import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { PrinterIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { PageHeader } from "#/components/common/page-header";
import { Button } from "#/components/ui/button";
import { Checkbox } from "#/components/ui/checkbox";
import { Label } from "#/components/ui/label";
import { requirePermission } from "#/features/auth/guards";
import { renderLabelCodes } from "#/features/labels/barcodes";
import { productionOrderDetailQueryOptions } from "#/features/production-orders/queries";
import { WeighSheet } from "#/features/weighing/components/weigh-sheet";
import { orderProblem } from "#/features/weighing/open-order";
import { getPrintRoot } from "#/lib/print-root";

export const Route = createFileRoute(
	"/_adminLayout/production-orders/$orderId_/weigh-sheet",
)({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "PRODUCTION_ORDER_VIEW"),
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(
			productionOrderDetailQueryOptions(params.orderId),
		),
	component: WeighSheetPage,
});

function WeighSheetPage() {
	const { orderId } = Route.useParams();
	const { data: order } = useSuspenseQuery(
		productionOrderDetailQueryOptions(orderId),
	);
	const [withProcess, setWithProcess] = useState(false);
	const [printing, setPrinting] = useState(false);
	const codes = useQuery({
		queryKey: ["label-codes", order.order_number],
		queryFn: () => renderLabelCodes(order.order_number),
		staleTime: Number.POSITIVE_INFINITY,
	});
	const problem = orderProblem(order);

	useEffect(() => {
		if (!printing) return;
		const done = () => setPrinting(false);
		window.addEventListener("afterprint", done, { once: true });
		const timer = window.setTimeout(() => window.print(), 50);
		return () => {
			window.clearTimeout(timer);
			window.removeEventListener("afterprint", done);
		};
	}, [printing]);

	const sheet = (
		<WeighSheet
			order={order}
			codes={codes.data ?? null}
			showProcess={withProcess}
		/>
	);

	return (
		<div className="mx-auto w-full max-w-5xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb="Phiếu cân"
				back={{
					to: "/production-orders/$orderId",
					params: { orderId },
					label: order.order_number,
				}}
				title="In phiếu cân"
				description="Nhân viên quét mã trên phiếu này ở mục Cân nguyên liệu để bắt đầu cân."
				actions={
					<Button
						disabled={!codes.data || !!problem}
						title={problem?.text}
						onClick={() => setPrinting(true)}
					>
						<PrinterIcon />
						In phiếu
					</Button>
				}
			/>

			<div className="flex items-center gap-2">
				<Checkbox
					id="weigh-sheet-process"
					checked={withProcess}
					disabled={!order.process_doc}
					onCheckedChange={(checked) => setWithProcess(checked === true)}
				/>
				<Label htmlFor="weigh-sheet-process" className="font-normal">
					In kèm quy trình sản xuất
				</Label>
				{!order.process_doc && (
					<span className="text-sm text-muted-foreground">
						Lệnh chưa có quy trình
					</span>
				)}
			</div>

			<div className="overflow-x-auto rounded-2xl border bg-muted/40 p-4">
				<div className="mx-auto w-[210mm] min-w-[210mm] bg-white px-[12mm] py-[10mm] shadow-sm">
					{sheet}
				</div>
			</div>

			{printing &&
				createPortal(
					<>
						<style>{"@page { size: A4 portrait; margin: 12mm; }"}</style>
						{sheet}
					</>,
					getPrintRoot(),
				)}
		</div>
	);
}
