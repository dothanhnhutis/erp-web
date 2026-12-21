import { Link } from "@tanstack/react-router";
import type { CustomerInvoiceKind } from "#/api/customer-invoice-api";
import { usePermission } from "#/features/auth/permissions";
import { formatDate } from "#/lib/format";
import { invoiceNo, kindLabels } from "../constants";

export function CiLink({
	invoice,
}: {
	invoice: { id: string; invoice_number: string };
}) {
	const canView = usePermission("CUSTOMER_INVOICE_VIEW");
	return canView ? (
		<Link
			to="/customer-invoices/$invoiceId"
			params={{ invoiceId: invoice.id }}
			className="font-mono underline-offset-4 hover:underline"
			onClick={(e) => e.stopPropagation()}
		>
			{invoice.invoice_number}
		</Link>
	) : (
		<span className="font-mono">{invoice.invoice_number}</span>
	);
}

export function DocNoText({
	doc,
}: {
	doc: {
		kind: CustomerInvoiceKind;
		series: string | null;
		number: string | null;
		invoice_date: string;
	};
}) {
	const no = invoiceNo(doc);
	return (
		<span className="text-xs text-muted-foreground">
			{doc.kind === "INVOICE" ? "HĐ" : kindLabels[doc.kind]}
			{no && (
				<>
					{" "}
					<span className="font-mono">{no}</span>
				</>
			)}{" "}
			ngày {formatDate(doc.invoice_date)}
		</span>
	);
}
