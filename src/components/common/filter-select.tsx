import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";

export type FilterOption<V extends string = string> = {
	value: V;
	label: string;
};

/**
 * Ô lọc dạng chọn một giá trị cho trang danh sách, có lựa chọn "Tất cả" (= bỏ lọc).
 * `value` undefined = đang không lọc.
 */
export function FilterSelect<V extends string>({
	value,
	onChange,
	options,
	allLabel,
	className = "w-44",
	disabled,
}: {
	value: V | undefined;
	onChange: (value: V | undefined) => void;
	options: readonly FilterOption<V>[];
	allLabel: string;
	className?: string;
	disabled?: boolean;
}) {
	const items = [{ value: null, label: allLabel }, ...options];
	return (
		<Select<V | null>
			value={value ?? null}
			onValueChange={(next) => onChange(next ?? undefined)}
			items={items}
			disabled={disabled}
		>
			<SelectTrigger className={className}>
				<SelectValue />
			</SelectTrigger>
			<SelectContent>
				{items.map((item) => (
					<SelectItem key={item.value ?? "__all__"} value={item.value}>
						{item.label}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}
