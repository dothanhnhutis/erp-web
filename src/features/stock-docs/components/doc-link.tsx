import { Link } from "@tanstack/react-router";
import type { StockDocRef } from "#/api/stock-types";
import { stockDocKindLabels } from "../constants";

/**
 * Link sang chứng từ gốc của lô / biến động. Loại phiếu chưa có trang (nhập thành phẩm,
 * trả vật tư — làm ở Phase 8) chỉ hiện số phiếu.
 */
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
		default:
			return <span>{label}</span>;
	}
}
