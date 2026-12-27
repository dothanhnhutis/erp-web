import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { ClipboardListIcon } from "lucide-react";
import type { ProductionOrderDetail } from "#/api/production-order-api";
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
import { batchRecordStatusMap } from "../constants";
import { useCreateBatchRecord } from "../hooks";
import { batchRecordListQueryOptions } from "../queries";

export function OrderBatchRecordCard({
	order,
}: {
	order: ProductionOrderDetail;
}) {
	const navigate = useNavigate();
	const canWrite = usePermission("PRODUCTION_ORDER_UPDATE");
	const create = useCreateBatchRecord();
	const { data } = useQuery(
		batchRecordListQueryOptions({ order_id: order.id, page_size: 1 }),
	);
	const record = data?.items[0];
	const open = order.status !== "DRAFT" && order.status !== "CANCELLED";
	if (!data || (!record && !open)) return null;

	const start = () =>
		runAction(async () => {
			const { data: created } = await create.mutateAsync(order.id);
			await navigate({
				to: "/batch-records/$recordId",
				params: { recordId: created.id },
			});
		}, "Đã lập hồ sơ lô");

	return (
		<Card>
			<CardHeader>
				<CardTitle>Hồ sơ lô sản xuất</CardTitle>
				<CardDescription>
					Ghi từng bước sản xuất, người làm và người kiểm.
				</CardDescription>
			</CardHeader>
			<CardContent>
				{record ? (
					<Link
						to="/batch-records/$recordId"
						params={{ recordId: record.id }}
						className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3 py-2 text-sm hover:bg-muted/50"
					>
						<span>
							<span className="font-mono">{record.record_number}</span>
							<span className="block text-xs text-muted-foreground">
								{record.steps_checked}/{record.steps_total} bước đã kiểm
							</span>
						</span>
						<StatusBadge status={record.status} map={batchRecordStatusMap} />
					</Link>
				) : canWrite ? (
					<Button
						variant="outline"
						size="sm"
						disabled={create.isPending}
						onClick={() => start().catch(() => {})}
					>
						{create.isPending ? <Spinner /> : <ClipboardListIcon />}
						Lập hồ sơ lô
					</Button>
				) : (
					<p className="text-sm text-muted-foreground">Chưa có hồ sơ.</p>
				)}
			</CardContent>
		</Card>
	);
}
