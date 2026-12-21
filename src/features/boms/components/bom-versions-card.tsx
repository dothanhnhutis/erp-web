import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import type { Bom } from "#/api/bom-api";
import { LoadError } from "#/components/common/load-error";
import { StatusBadge } from "#/components/common/status-badge";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { Skeleton } from "#/components/ui/skeleton";
import { formatDate, todayVN } from "#/lib/format";
import { cn } from "#/lib/utils";
import { bomDisplayMap, bomDisplayStatus } from "../constants";
import { bomListQueryOptions } from "../queries";

export function bomPeriodLabel(
	bom: Pick<Bom, "effective_from" | "effective_to">,
) {
	return `từ ${formatDate(bom.effective_from)}${bom.effective_to ? ` đến trước ${formatDate(bom.effective_to)}` : ""}`;
}

export function inEffect(
	bom: Pick<Bom, "status" | "effective_from" | "effective_to">,
	on: string,
) {
	return (
		bom.status === "ACTIVE" &&
		bom.effective_from <= on &&
		(!bom.effective_to || on < bom.effective_to)
	);
}

export function BomVersionsCard({ bom }: { bom: Bom }) {
	const query = useQuery(
		bomListQueryOptions({
			item_id: bom.item.id,
			page_size: 100,
			sort: "version:desc",
		}),
	);
	const today = todayVN();

	return (
		<Card>
			<CardHeader>
				<CardTitle>Các phiên bản</CardTitle>
				<CardDescription>
					Mỗi thời điểm chỉ một bản đang dùng; duyệt bản mới thì bản cũ tự kết
					thúc trước ngày bản mới bắt đầu.
				</CardDescription>
			</CardHeader>
			<CardContent className="space-y-2">
				{query.isPending ? (
					<Skeleton className="h-16 w-full" />
				) : query.isError ? (
					<LoadError error={query.error} onRetry={() => query.refetch()} />
				) : (
					query.data.items.map((b) => (
						<Link
							key={b.id}
							to="/boms/$bomId"
							params={{ bomId: b.id }}
							className={cn(
								"block rounded-xl border px-3 py-2 text-sm hover:bg-muted/50",
								b.id === bom.id && "border-primary bg-muted/40",
							)}
						>
							<div className="flex items-center justify-between gap-2">
								<span className="font-mono font-medium">v{b.version}</span>
								<StatusBadge status={bomDisplayStatus(b)} map={bomDisplayMap} />
							</div>
							<div className="text-xs text-muted-foreground">
								{bomPeriodLabel(b)}
								{inEffect(b, today) && " · đang hiệu lực hôm nay"}
							</div>
						</Link>
					))
				)}
			</CardContent>
		</Card>
	);
}
