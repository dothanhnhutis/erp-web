import { DateRangePicker } from "./date-pickers";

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
		<DateRangePicker
			aria-label={label}
			className="w-full sm:w-64"
			placeholder={`${label}: mọi ngày`}
			from={from}
			to={to}
			onChange={onChange}
			clearable
		/>
	);
}
