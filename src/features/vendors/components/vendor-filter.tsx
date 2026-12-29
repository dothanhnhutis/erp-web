import { useQuery } from "@tanstack/react-query";
import { vendorQueryOptions } from "../queries";
import { VendorCombobox } from "./vendor-combobox";

export function VendorFilter({
	value,
	onChange,
	className = "w-60",
}: {
	value: string | undefined;
	onChange: (id: string | undefined) => void;
	className?: string;
}) {
	const { data } = useQuery({
		...vendorQueryOptions(value ?? ""),
		enabled: !!value,
	});
	return (
		<VendorCombobox
			value={value && data?.id === value ? data : null}
			onChange={(vendor) => onChange(vendor?.id)}
			activeOnly={false}
			placeholder="Tất cả NCC"
			clearable
			compact
			className={className}
		/>
	);
}
