import { useQuery } from "@tanstack/react-query";
import { lotDetailQueryOptions } from "../queries";
import { LotCombobox } from "./lot-combobox";

export function LotFilter({
	value,
	onChange,
	itemId,
	className = "w-60",
}: {
	value: string | undefined;
	onChange: (id: string | undefined) => void;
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
			compact
			className={className}
		/>
	);
}
