import type { QueryClient } from "@tanstack/react-query";
import type { ProductionOrderDetail } from "#/api/production-order-api";
import type { SalesOrderDetail } from "#/api/sales-order-api";
import type { StockIssueDetail } from "#/api/stock-issue-api";
import type { LotOption } from "#/features/lots/components/lot-combobox";
import { productionOrderDetailQueryOptions } from "#/features/production-orders/queries";
import type { ScanFeedback } from "#/features/scan/scanner-dialog";

type ScannedLot = Pick<LotOption, "lot_code" | "item">;

export async function orderForScan(
	queryClient: QueryClient,
	issue: Pick<StockIssueDetail, "issue_type" | "production_order">,
	order: ProductionOrderDetail | undefined,
	canViewOrder: boolean,
): Promise<{ order?: ProductionOrderDetail; problem?: ScanFeedback }> {
	const ref = issue.production_order;
	if (order || issue.issue_type !== "PRODUCTION" || !ref || !canViewOrder)
		return { order };
	try {
		return {
			order: await queryClient.fetchQuery(
				productionOrderDetailQueryOptions(ref.id),
			),
		};
	} catch {
		return {
			problem: {
				tone: "error",
				title: "Chưa kiểm tra được định mức",
				text: `Không tải được định mức của lệnh ${ref.order_number}, hãy thử lại.`,
			},
		};
	}
}

export function notInFormula(
	order: Pick<ProductionOrderDetail, "order_number" | "materials">,
	lot: ScannedLot,
): ScanFeedback | undefined {
	if (
		order.materials.some((m) => m.is_stock_tracked && m.item.id === lot.item.id)
	)
		return undefined;
	return {
		tone: "error",
		title: "Không có trong định mức",
		text: `Lô ${lot.lot_code} không thuộc định mức của lệnh ${order.order_number}`,
	};
}

export function notInSalesOrder(
	order: Pick<SalesOrderDetail, "so_number">,
	lot: ScannedLot,
): ScanFeedback {
	return {
		tone: "error",
		title: "Không có trong đơn bán",
		text: `Lô ${lot.lot_code} không thuộc đơn bán ${order.so_number}`,
	};
}
