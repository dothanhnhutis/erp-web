import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { LotDetail } from "#/api/lot-api";
import { DataTable } from "#/components/common/data-table";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import {
	StockTotalsRow,
	stockCardColumns,
} from "#/features/stock-reports/components/stock-card-table";
import { formatDate } from "#/lib/format";
import { lotMovementsQueryOptions } from "../queries";

const columns = stockCardColumns({ showLot: false });

/** Thẻ kho của lô: mọi biến động từ lúc tạo lô, kèm tồn luỹ kế */
export function LotMovementsTab({ lot }: { lot: LotDetail }) {
	const [page, setPage] = useState(1);
	const [pageSize, setPageSize] = useState(20);
	const card = useQuery(lotMovementsQueryOptions(lot.id, page, pageSize));
	const base = lot.item.base_uom_code;

	return (
		<div className="space-y-6">
			{card.data && <StockTotalsRow totals={card.data.totals} base={base} />}
			<Card>
				<CardHeader>
					<CardTitle>Thẻ kho của lô</CardTitle>
					<CardDescription>
						Số lượng theo {base}; giá trị VND. Từ{" "}
						{card.data ? formatDate(card.data.from) : "…"} đến nay.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<DataTable
						columns={columns}
						data={card.data?.entries.items}
						getRowId={(e) => e.id}
						isLoading={card.isPending}
						isFetching={card.isFetching}
						error={card.error}
						onRetry={() => card.refetch()}
						pagination={card.data?.entries.pagination}
						onPageChange={setPage}
						onPageSizeChange={(size) => {
							setPageSize(size);
							setPage(1);
						}}
						emptyMessage="Lô chưa có biến động nào."
					/>
				</CardContent>
			</Card>
		</div>
	);
}
