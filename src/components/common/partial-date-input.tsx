import { useState } from "react";
import { isMonthOnly } from "#/lib/partial-date";
import { cn } from "#/lib/utils";
import { DatePicker, MonthPicker } from "./date-pickers";

const MODES = [
	{ month: false, label: "Ngày" },
	{ month: true, label: "Tháng" },
] as const;

/**
 * Ô nhập ngày cho phép chọn "theo ngày" (`YYYY-MM-DD`) hoặc "chỉ tháng" (`YYYY-MM`),
 * vd hạn dùng in trên bao bì chỉ có tháng. Giá trị rỗng = không nhập.
 */
export function PartialDateInput({
	id,
	value,
	onChange,
	onBlur,
	disabled,
	invalid,
	className,
}: {
	id?: string;
	value: string;
	onChange: (value: string) => void;
	onBlur?: () => void;
	disabled?: boolean;
	invalid?: boolean;
	className?: string;
}) {
	// Kiểu ô khi chưa có giá trị (có giá trị thì suy ra từ định dạng)
	const [emptyMonthMode, setEmptyMonthMode] = useState(false);
	const monthMode = value ? isMonthOnly(value) : emptyMonthMode;

	const switchMode = (toMonth: boolean) => {
		setEmptyMonthMode(toMonth);
		if (!value || toMonth === monthMode) return;
		// Giữ năm / tháng đã nhập khi đổi kiểu
		onChange(toMonth ? value.slice(0, 7) : `${value}-01`);
	};

	return (
		<div className={cn("flex gap-2", className)}>
			{monthMode ? (
				<MonthPicker
					id={id}
					value={value}
					onChange={(v) => {
						onChange(v);
						onBlur?.();
					}}
					disabled={disabled}
					invalid={invalid}
					clearable
					className="min-w-0 flex-1"
				/>
			) : (
				<DatePicker
					id={id}
					value={value}
					onChange={(v) => {
						onChange(v);
						onBlur?.();
					}}
					disabled={disabled}
					invalid={invalid}
					clearable
					className="min-w-0 flex-1"
				/>
			)}
			<div className="flex shrink-0 items-center rounded-lg border p-0.5 text-xs">
				{MODES.map((mode) => (
					<button
						key={mode.label}
						type="button"
						disabled={disabled}
						aria-pressed={monthMode === mode.month}
						onClick={() => switchMode(mode.month)}
						className={cn(
							"rounded-md px-2 py-1 transition-colors",
							monthMode === mode.month
								? "bg-primary text-primary-foreground"
								: "text-muted-foreground hover:text-foreground",
						)}
					>
						{mode.label}
					</button>
				))}
			</div>
		</div>
	);
}
