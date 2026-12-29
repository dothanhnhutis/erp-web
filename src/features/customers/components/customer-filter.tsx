import { useQuery } from "@tanstack/react-query";
import { customerQueryOptions } from "../queries";
import { CustomerCombobox } from "./customer-combobox";

export function CustomerFilter({
	value,
	onChange,
	className = "w-60",
}: {
	value: string | undefined;
	onChange: (id: string | undefined) => void;
	className?: string;
}) {
	const { data } = useQuery({
		...customerQueryOptions(value ?? ""),
		enabled: !!value,
	});
	return (
		<CustomerCombobox
			value={value && data?.id === value ? data : null}
			onChange={(customer) => onChange(customer?.id)}
			activeOnly={false}
			placeholder="Tất cả khách hàng"
			clearable
			compact
			className={className}
		/>
	);
}
