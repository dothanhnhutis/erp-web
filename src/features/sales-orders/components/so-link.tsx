import { Link } from "@tanstack/react-router";
import type { SalesOrderRef } from "#/api/sales-order-api";
import { usePermission } from "#/features/auth/permissions";

export function SoLink({ order }: { order: SalesOrderRef }) {
	const canView = usePermission("SALES_ORDER_VIEW");
	if (!canView) return <span className="font-mono">{order.so_number}</span>;
	return (
		<Link
			to="/sales-orders/$soId"
			params={{ soId: order.id }}
			className="font-mono underline-offset-4 hover:underline"
			onClick={(e) => e.stopPropagation()}
		>
			{order.so_number}
		</Link>
	);
}
