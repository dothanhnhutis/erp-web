import { CalendarIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { vi } from "react-day-picker/locale";
import { Calendar } from "#/components/ui/calendar";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput,
} from "#/components/ui/input-group";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "#/components/ui/popover";
import {
	isMonthOnly,
	maskTypedPartialDate,
	parseTypedPartialDate,
	typedPartialDate,
} from "#/lib/partial-date";
import { cn } from "#/lib/utils";
import { GridPicker, MONTHS, parseYmd, toYmd } from "./date-pickers";

const MODES = [
	{ month: false, label: "Ngày" },
	{ month: true, label: "Tháng" },
] as const;

export function PartialDateModeToggle({
	month,
	onChange,
	disabled,
}: {
	month: boolean;
	onChange: (month: boolean) => void;
	disabled?: boolean;
}) {
	return (
		<div className="flex shrink-0 items-center rounded-lg border p-0.5 text-xs">
			{MODES.map((mode) => (
				<button
					key={mode.label}
					type="button"
					disabled={disabled}
					aria-pressed={month === mode.month}
					onClick={() => onChange(mode.month)}
					className={cn(
						"rounded-md px-2 py-1 transition-colors",
						month === mode.month
							? "bg-primary text-primary-foreground"
							: "text-muted-foreground hover:text-foreground",
					)}
				>
					{mode.label}
				</button>
			))}
		</div>
	);
}

function toValue(text: string, month: boolean) {
	if (!text.trim()) return "";
	return parseTypedPartialDate(text, month) ?? text.trim();
}

export function PartialDateInput({
	id,
	value,
	month,
	onChange,
	onBlur,
	disabled,
	invalid,
	className,
}: {
	id?: string;
	value: string;
	month: boolean;
	onChange: (value: string) => void;
	onBlur?: () => void;
	disabled?: boolean;
	invalid?: boolean;
	className?: string;
}) {
	const [text, setText] = useState(() => typedPartialDate(value));
	const [open, setOpen] = useState(false);

	useEffect(() => {
		setText((current) =>
			toValue(current, month) === value ? current : typedPartialDate(value),
		);
	}, [value, month]);

	const pick = (next: string) => {
		setText(typedPartialDate(next));
		onChange(next);
		onBlur?.();
		setOpen(false);
	};

	return (
		<InputGroup className={className}>
			<InputGroupInput
				id={id}
				value={text}
				inputMode="numeric"
				placeholder={month ? "mm/yyyy" : "dd/mm/yyyy"}
				disabled={disabled}
				aria-invalid={invalid || undefined}
				onChange={(e) => {
					const next = maskTypedPartialDate(
						e.target.value,
						month,
						e.target.value.length < text.length,
					);
					setText(next);
					onChange(toValue(next, month));
				}}
				onBlur={() => {
					const parsed = parseTypedPartialDate(text, month);
					if (parsed) setText(typedPartialDate(parsed));
					onBlur?.();
				}}
			/>
			<InputGroupAddon align="inline-end">
				<Popover open={open} onOpenChange={setOpen}>
					<PopoverTrigger
						render={
							<InputGroupButton
								size="icon-xs"
								aria-label="Chọn trên lịch"
								disabled={disabled}
							/>
						}
					>
						<CalendarIcon />
					</PopoverTrigger>
					<PopoverContent className="w-auto p-2" align="end">
						{month ? (
							<MonthGrid value={value} onSelect={pick} />
						) : (
							<DayCalendar value={value} onSelect={pick} />
						)}
					</PopoverContent>
				</Popover>
			</InputGroupAddon>
		</InputGroup>
	);
}

function DayCalendar({
	value,
	onSelect,
}: {
	value: string;
	onSelect: (value: string) => void;
}) {
	const selected = isMonthOnly(value) ? undefined : parseYmd(value);
	const year = new Date().getFullYear();
	return (
		<Calendar
			mode="single"
			locale={vi}
			captionLayout="dropdown"
			selected={selected}
			defaultMonth={selected}
			startMonth={new Date(year - 30, 0)}
			endMonth={new Date(year + 20, 11)}
			onSelect={(d) => {
				if (d) onSelect(toYmd(d));
			}}
		/>
	);
}

function MonthGrid({
	value,
	onSelect,
}: {
	value: string;
	onSelect: (value: string) => void;
}) {
	const current = /^(\d{4})-(\d{2})/.exec(value);
	const [year, setYear] = useState(
		current ? Number(current[1]) : new Date().getFullYear(),
	);
	const selected = current ? `${current[1]}-${current[2]}` : "";
	return (
		<GridPicker
			title={`Năm ${year}`}
			onPrev={() => setYear((y) => y - 1)}
			onNext={() => setYear((y) => y + 1)}
			cells={MONTHS.map((label, i) => {
				const v = `${year}-${String(i + 1).padStart(2, "0")}`;
				return {
					key: v,
					label,
					selected: v === selected,
					onSelect: () => onSelect(v),
				};
			})}
		/>
	);
}
