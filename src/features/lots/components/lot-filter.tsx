import { useQuery } from "@tanstack/react-query";
import { lotDetailQueryOptions } from "../queries";
import { LotCombobox } from "./lot-combobox";

/** Ô lọc theo lô cho trang danh sách / báo cáo: URL chỉ giữ id, nhãn lấy bằng API chi tiết */
export function LotFilter({
	value,
	onChange,
	itemId,
	className = "w-60",
}: {
	value: string | undefined;
	onChange: (id: string | undefined) => void;
	/** Chỉ lô của hàng này */
	itemId?: string;
	className?: string;
}) {
	const { data } = useQuery({
		...lotDetailQueryOptions(value ?? ""),
		enabled: !!value,
	});
	return (
		<LotCombobox
			value={value && data?.id === value ? data : null}
			onChange={(lot) => onChange(lot?.id)}
			filter={itemId ? { item_id: itemId } : undefined}
			placeholder="Tất cả lô"
			clearable
			className={className}
		/>
	);
}
