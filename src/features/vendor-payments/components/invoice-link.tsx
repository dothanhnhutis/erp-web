import { Link } from "@tanstack/react-router";
import { usePermission } from "#/features/auth/permissions";

export function InvoiceLink({
	invoice,
}: {
	invoice: { id: string; invoice_number: string };
}) {
	const canView = usePermission("VENDOR_INVOICE_VIEW");
	return canView ? (
		<Link
			to="/vendor-invoices/$invoiceId"
			params={{ invoiceId: invoice.id }}
			className="font-mono underline-offset-4 hover:underline"
		>
			{invoice.invoice_number}
		</Link>
	) : (
		<span className="font-mono">{invoice.invoice_number}</span>
	);
}
