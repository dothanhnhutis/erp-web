import { Link } from "@tanstack/react-router";
import type { CustomerRef } from "#/api/customer-api";
import { usePermission } from "#/features/auth/permissions";

export function CustomerLink({ customer }: { customer: CustomerRef }) {
	const canView = usePermission("CUSTOMER_VIEW");
	if (!canView) return <span>{customer.name}</span>;
	return (
		<Link
			to="/customers/$customerId"
			params={{ customerId: customer.id }}
			className="underline-offset-4 hover:underline"
			onClick={(e) => e.stopPropagation()}
		>
			{customer.name}
		</Link>
	);
}
