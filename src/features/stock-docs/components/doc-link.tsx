import { Link } from "@tanstack/react-router";
import type { StockDocRef } from "#/api/stock-types";
import { stockDocKindLabels } from "../constants";

export function DocLink({
	doc,
	showKind = true,
}: {
	doc: StockDocRef;
	showKind?: boolean;
}) {
	const label = (
		<>
			{showKind && (
				<span className="text-muted-foreground">
					{stockDocKindLabels[doc.kind]}{" "}
				</span>
			)}
			<span className="font-mono">{doc.number}</span>
		</>
	);
	const stop = (e: React.MouseEvent) => e.stopPropagation();
	switch (doc.kind) {
		case "GOODS_RECEIPT":
			return (
				<Link
					to="/goods-receipts/$grId"
					params={{ grId: doc.id }}
					className="hover:underline"
					onClick={stop}
				>
					{label}
				</Link>
			);
		case "OPENING":
			return (
				<Link
					to="/stock-openings/$openingId"
					params={{ openingId: doc.id }}
					className="hover:underline"
					onClick={stop}
				>
					{label}
				</Link>
			);
		case "VENDOR_INVOICE":
			return (
				<Link
					to="/vendor-invoices/$invoiceId"
					params={{ invoiceId: doc.id }}
					className="hover:underline"
					onClick={stop}
				>
					{label}
				</Link>
			);
		case "TRANSFER":
			return (
				<Link
					to="/stock-transfers/$transferId"
					params={{ transferId: doc.id }}
					className="hover:underline"
					onClick={stop}
				>
					{label}
				</Link>
			);
		case "ISSUE":
			return (
				<Link
					to="/stock-issues/$issueId"
					params={{ issueId: doc.id }}
					className="hover:underline"
					onClick={stop}
				>
					{label}
				</Link>
			);
		case "ADJUSTMENT":
			return (
				<Link
					to="/stock-adjustments/$adjustmentId"
					params={{ adjustmentId: doc.id }}
					className="hover:underline"
					onClick={stop}
				>
					{label}
				</Link>
			);
		case "COUNT":
			return (
				<Link
					to="/stock-counts/$countId"
					params={{ countId: doc.id }}
					className="hover:underline"
					onClick={stop}
				>
					{label}
				</Link>
			);
		case "CUSTOMER_RETURN":
			return (
				<Link
					to="/customer-returns/$returnId"
					params={{ returnId: doc.id }}
					className="hover:underline"
					onClick={stop}
				>
					{label}
				</Link>
			);
		case "PRODUCTION_RECEIPT":
		case "PRODUCTION_RETURN":
			return doc.production_order_id ? (
				<Link
					to="/production-orders/$orderId"
					params={{ orderId: doc.production_order_id }}
					className="hover:underline"
					onClick={stop}
				>
					{label}
				</Link>
			) : (
				<span>{label}</span>
			);
		default:
			return <span>{label}</span>;
	}
}
