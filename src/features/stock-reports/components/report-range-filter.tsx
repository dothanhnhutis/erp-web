import { DateRangePicker } from "#/components/common/date-pickers";
import { Button } from "#/components/ui/button";
import { type DateRange, rangePresets } from "../constants";

export function ReportRangeFilter({
	value,
	onChange,
}: {
	value: DateRange;
	onChange: (range: DateRange) => void;
}) {
	const isPreset = (range: DateRange) =>
		range.from === value.from && range.to === value.to;
	return (
		<div className="flex flex-wrap items-center gap-2">
			<DateRangePicker
				aria-label="Khoảng ngày báo cáo"
				className="w-full sm:w-64"
				from={value.from}
				to={value.to}
				requireBoth
				onChange={({ from, to }) => from && to && onChange({ from, to })}
			/>
			<div className="flex flex-wrap gap-1">
				{rangePresets.map((preset) => {
					const range = preset.range();
					return (
						<Button
							key={preset.label}
							size="sm"
							variant={isPreset(range) ? "secondary" : "ghost"}
							onClick={() => onChange(range)}
						>
							{preset.label}
						</Button>
					);
				})}
			</div>
		</div>
	);
}
