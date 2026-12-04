import { Input } from "#/components/ui/input";

/** Lọc khoảng ngày `YYYY-MM-DD` (tính cả 2 đầu). Rỗng = không lọc đầu đó */
export function DateRangeFilter({
	from,
	to,
	onChange,
	label = "Ngày",
}: {
	from: string | undefined;
	to: string | undefined;
	onChange: (range: {
		from: string | undefined;
		to: string | undefined;
	}) => void;
	label?: string;
}) {
	return (
		<div className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
			<span className="whitespace-nowrap">{label}</span>
			<Input
				type="date"
				aria-label={`${label} từ`}
				className="w-38"
				value={from ?? ""}
				max={to}
				onChange={(e) => onChange({ from: e.target.value || undefined, to })}
			/>
			<span>→</span>
			<Input
				type="date"
				aria-label={`${label} đến`}
				className="w-38"
				value={to ?? ""}
				min={from}
				onChange={(e) => onChange({ from, to: e.target.value || undefined })}
			/>
		</div>
	);
}
