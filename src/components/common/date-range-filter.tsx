import { DateRangePicker } from "./date-pickers";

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
