import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { type DateRange, rangePresets } from "../constants";

/**
 * Khoảng ngày bắt buộc của báo cáo (thẻ kho, NXT): hai ô ngày + nút nhanh. Ô bị xoá trắng thì
 * giữ nguyên giá trị cũ (BE bắt buộc cả hai đầu); đầu kia tự dời để luôn có từ ≤ đến.
 */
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
			<div className="flex items-center gap-1.5 text-sm text-muted-foreground">
				<span className="whitespace-nowrap">Từ</span>
				<Input
					type="date"
					aria-label="Từ ngày"
					className="w-38"
					value={value.from}
					max={value.to}
					required
					onChange={(e) =>
						e.target.value &&
						onChange({
							from: e.target.value,
							// biome-ignore lint/complexity/useMathMinMax: so sánh chuỗi ngày ISO
							to: e.target.value > value.to ? e.target.value : value.to,
						})
					}
				/>
				<span>đến</span>
				<Input
					type="date"
					aria-label="Đến ngày"
					className="w-38"
					value={value.to}
					min={value.from}
					required
					onChange={(e) =>
						e.target.value &&
						onChange({
							// biome-ignore lint/complexity/useMathMinMax: so sánh chuỗi ngày ISO
							from: e.target.value < value.from ? e.target.value : value.from,
							to: e.target.value,
						})
					}
				/>
			</div>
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
