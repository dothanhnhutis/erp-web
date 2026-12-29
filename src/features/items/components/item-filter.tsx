import { useQuery } from "@tanstack/react-query";
import { itemName } from "../item-name";
import { itemDetailQueryOptions } from "../queries";
import { ItemCombobox } from "./item-combobox";

export function ItemFilter({
	value,
	onChange,
	className = "w-64",
	stockTrackedOnly = true,
	placeholder = "Tất cả hàng hoá",
}: {
	value: string | undefined;
	onChange: (id: string | undefined) => void;
	className?: string;
	stockTrackedOnly?: boolean;
	placeholder?: string;
}) {
	const { data } = useQuery({
		...itemDetailQueryOptions(value ?? ""),
		enabled: !!value,
	});
	return (
		<ItemCombobox
			value={
				value && data?.id === value ? { ...data, name: itemName(data) } : null
			}
			onChange={(item) => onChange(item?.id)}
			filter={{
				is_active: undefined,
				is_stock_tracked: stockTrackedOnly || undefined,
			}}
			placeholder={placeholder}
			clearable
			compact
			className={className}
		/>
	);
}
