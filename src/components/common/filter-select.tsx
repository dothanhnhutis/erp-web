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

export function FilterSelect<V extends string>({
	value,
	onChange,
	options,
	allLabel,
	className = "w-auto min-w-44 max-w-full",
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
			<SelectContent className="w-auto min-w-(--anchor-width)">
				{items.map((item) => (
					<SelectItem
						key={item.value ?? "__all__"}
						value={item.value}
						className="min-h-9 py-2"
					>
						{item.label}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}
