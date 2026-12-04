import { useQuery } from "@tanstack/react-query";
import { itemDetailQueryOptions } from "../queries";
import { ItemCombobox } from "./item-combobox";

/** Ô lọc theo hàng hoá cho trang danh sách: URL chỉ giữ id, nhãn lấy bằng API chi tiết */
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
			value={value && data?.id === value ? data : null}
			onChange={(item) => onChange(item?.id)}
			filter={{
				is_active: undefined,
				is_stock_tracked: stockTrackedOnly || undefined,
			}}
			placeholder={placeholder}
			clearable
			className={className}
		/>
	);
}
