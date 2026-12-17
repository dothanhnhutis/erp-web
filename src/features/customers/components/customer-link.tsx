import { Link } from "@tanstack/react-router";
import type { CustomerRef } from "#/api/customer-api";
import { usePermission } from "#/features/auth/permissions";

export function CustomerLink({
	customer,
	showCode = true,
}: {
	customer: CustomerRef;
	showCode?: boolean;
}) {
	const canView = usePermission("CUSTOMER_VIEW");
	const label = showCode
		? `${customer.code} — ${customer.name}`
		: customer.name;
	if (!canView) return <span>{label}</span>;
	return (
		<Link
			to="/customers/$customerId"
			params={{ customerId: customer.id }}
			className="underline-offset-4 hover:underline"
			onClick={(e) => e.stopPropagation()}
		>
			{label}
		</Link>
	);
}
