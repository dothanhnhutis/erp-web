import {
	CalendarIcon,
	ChevronLeftIcon,
	ChevronRightIcon,
	XIcon,
} from "lucide-react";
import { useState } from "react";
import type { DateRange as DayRange } from "react-day-picker";
import { vi } from "react-day-picker/locale";
import { Button } from "#/components/ui/button";
import { Calendar } from "#/components/ui/calendar";
import { Input } from "#/components/ui/input";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "#/components/ui/popover";
import { todayVN } from "#/lib/format";
import { cn } from "#/lib/utils";

// Bộ chọn ngày / giờ / tháng / năm theo giao diện shadcn (Calendar + Popover), thay cho
// `<input type="date|datetime-local|month">` của trình duyệt. Giá trị vẫn là chuỗi như cũ:
// ngày `YYYY-MM-DD`, ngày giờ `YYYY-MM-DDTHH:mm` (giờ máy), tháng `YYYY-MM`, năm `YYYY`.

const pad = (n: number) => String(n).padStart(2, "0");

/** `YYYY-MM-DD` (hoặc phần đầu của `YYYY-MM-DDTHH:mm`) → Date giờ máy; sai → undefined */
export function parseYmd(value: string | undefined | null) {
	const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? "");
	return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : undefined;
}

export const toYmd = (d: Date) =>
	`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const showDate = (value: string) => {
	const d = parseYmd(value);
	return d
		? `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
		: "";
};

const MONTHS = Array.from({ length: 12 }, (_, i) => `Th${i + 1}`);

type BaseProps = {
	id?: string;
	disabled?: boolean;
	invalid?: boolean;
	placeholder?: string;
	className?: string;
	/** Hiện nút xoá giá trị (ô không bắt buộc) */
	clearable?: boolean;
};

/** Nút mở popover, trông như ô nhập */
function Trigger({
	id,
	disabled,
	invalid,
	placeholder,
	className,
	text,
	onClear,
	clearable: _clearable,
	...props
}: BaseProps & {
	text: string;
	onClear?: () => void;
} & React.ComponentProps<"button">) {
	return (
		<span className={cn("relative flex w-full min-w-0", className)}>
			<button
				type="button"
				id={id}
				disabled={disabled}
				aria-invalid={invalid || undefined}
				className={cn(
					"flex h-8 w-full min-w-0 items-center gap-2 rounded-2xl border border-transparent bg-input/50 px-2.5 py-1 text-left text-base whitespace-nowrap transition-[color,box-shadow] duration-200 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
					onClear && text && "pr-8",
				)}
				{...props}
			>
				<CalendarIcon className="size-4 shrink-0 text-muted-foreground" />
				<span
					className={cn(
						"min-w-0 flex-1 truncate",
						!text && "text-muted-foreground",
					)}
				>
					{text || placeholder}
				</span>
			</button>
			{onClear && text && !disabled && (
				<button
					type="button"
					aria-label="Xoá"
					className="absolute top-1/2 right-1.5 flex size-5 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
					onClick={onClear}
				>
					<XIcon className="size-3.5" />
				</button>
			)}
		</span>
	);
}

/** Giới hạn chọn ngày + khoảng năm cho ô chọn tháng / năm trong lịch */
function bounds(min?: string, max?: string) {
	const minDate = parseYmd(min);
	const maxDate = parseYmd(max);
	const year = new Date().getFullYear();
	return {
		disabled: [
			...(minDate ? [{ before: minDate }] : []),
			...(maxDate ? [{ after: maxDate }] : []),
		],
		startMonth: minDate ?? new Date(year - 30, 0),
		endMonth: maxDate ?? new Date(year + 20, 11),
	};
}

// ----------------------------------------------------------------------------
// Ngày
// ----------------------------------------------------------------------------

export function DatePicker({
	value,
	onChange,
	min,
	max,
	placeholder = "dd/mm/yyyy",
	...props
}: BaseProps & {
	value: string;
	onChange: (value: string) => void;
	/** `YYYY-MM-DD` */
	min?: string;
	max?: string;
}) {
	const [open, setOpen] = useState(false);
	const selected = parseYmd(value);
	const today = todayVN();
	const todayAllowed = (!min || today >= min) && (!max || today <= max);
	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger
				render={
					<Trigger
						{...props}
						placeholder={placeholder}
						text={showDate(value)}
						onClear={props.clearable ? () => onChange("") : undefined}
					/>
				}
			/>
			<PopoverContent className="w-auto gap-2 p-2" align="start">
				<Calendar
					mode="single"
					locale={vi}
					captionLayout="dropdown"
					selected={selected}
					defaultMonth={selected}
					onSelect={(d) => {
						if (d) onChange(toYmd(d));
						setOpen(false);
					}}
					{...bounds(min, max)}
				/>
				{todayAllowed && (
					<Button
						variant="ghost"
						size="sm"
						onClick={() => {
							onChange(today);
							setOpen(false);
						}}
					>
						Hôm nay
					</Button>
				)}
			</PopoverContent>
		</Popover>
	);
}

// ----------------------------------------------------------------------------
// Ngày giờ (`YYYY-MM-DDTHH:mm`, giờ máy — giống `datetime-local`)
// ----------------------------------------------------------------------------

export function DateTimePicker({
	value,
	onChange,
	min,
	max,
	placeholder = "dd/mm/yyyy hh:mm",
	...props
}: BaseProps & {
	value: string;
	onChange: (value: string) => void;
	min?: string;
	max?: string;
}) {
	const [open, setOpen] = useState(false);
	const date = value.slice(0, 10);
	const time = value.slice(11, 16) || "00:00";
	const selected = parseYmd(date);
	const text = selected ? `${showDate(date)} ${time}` : "";
	const nowLocal = () => {
		const d = new Date();
		return `${toYmd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
	};
	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger
				render={
					<Trigger
						{...props}
						placeholder={placeholder}
						text={text}
						onClear={props.clearable ? () => onChange("") : undefined}
					/>
				}
			/>
			<PopoverContent className="w-auto gap-2 p-2" align="start">
				<Calendar
					mode="single"
					locale={vi}
					captionLayout="dropdown"
					selected={selected}
					defaultMonth={selected}
					onSelect={(d) => d && onChange(`${toYmd(d)}T${time}`)}
					{...bounds(min?.slice(0, 10), max?.slice(0, 10))}
				/>
				<div className="flex items-center gap-2 px-1">
					<span className="text-sm text-muted-foreground">Giờ</span>
					<Input
						type="time"
						aria-label="Giờ"
						className="w-28"
						value={time}
						disabled={!selected}
						onChange={(e) =>
							selected && onChange(`${date}T${e.target.value || "00:00"}`)
						}
					/>
					<Button
						variant="ghost"
						size="sm"
						className="ml-auto"
						onClick={() => onChange(nowLocal())}
					>
						Bây giờ
					</Button>
					<Button size="sm" onClick={() => setOpen(false)}>
						Xong
					</Button>
				</div>
			</PopoverContent>
		</Popover>
	);
}

// ----------------------------------------------------------------------------
// Tháng (`YYYY-MM`) và năm (`YYYY`)
// ----------------------------------------------------------------------------

/** Lưới 12 ô dùng chung cho chọn tháng / năm */
function GridPicker({
	title,
	onPrev,
	onNext,
	cells,
}: {
	title: string;
	onPrev: () => void;
	onNext: () => void;
	cells: {
		key: string;
		label: string;
		selected: boolean;
		disabled?: boolean;
		onSelect: () => void;
	}[];
}) {
	return (
		<div className="w-64 space-y-2 p-1">
			<div className="flex items-center justify-between">
				<Button
					variant="ghost"
					size="icon-sm"
					aria-label="Trước"
					onClick={onPrev}
				>
					<ChevronLeftIcon />
				</Button>
				<span className="text-sm font-medium">{title}</span>
				<Button
					variant="ghost"
					size="icon-sm"
					aria-label="Sau"
					onClick={onNext}
				>
					<ChevronRightIcon />
				</Button>
			</div>
			<div className="grid grid-cols-3 gap-1">
				{cells.map((c) => (
					<Button
						key={c.key}
						variant={c.selected ? "default" : "ghost"}
						size="sm"
						disabled={c.disabled}
						onClick={c.onSelect}
					>
						{c.label}
					</Button>
				))}
			</div>
		</div>
	);
}

export function MonthPicker({
	value,
	onChange,
	min,
	max,
	placeholder = "mm/yyyy",
	...props
}: BaseProps & {
	value: string;
	onChange: (value: string) => void;
	/** `YYYY-MM` */
	min?: string;
	max?: string;
}) {
	const [open, setOpen] = useState(false);
	const m = /^(\d{4})-(\d{2})$/.exec(value);
	const [year, setYear] = useState(m ? Number(m[1]) : new Date().getFullYear());
	return (
		<Popover
			open={open}
			onOpenChange={(next) => {
				if (next && m) setYear(Number(m[1]));
				setOpen(next);
			}}
		>
			<PopoverTrigger
				render={
					<Trigger
						{...props}
						placeholder={placeholder}
						text={m ? `${m[2]}/${m[1]}` : ""}
						onClear={props.clearable ? () => onChange("") : undefined}
					/>
				}
			/>
			<PopoverContent className="w-auto p-2" align="start">
				<GridPicker
					title={`Năm ${year}`}
					onPrev={() => setYear((y) => y - 1)}
					onNext={() => setYear((y) => y + 1)}
					cells={MONTHS.map((label, i) => {
						const v = `${year}-${pad(i + 1)}`;
						return {
							key: v,
							label,
							selected: v === value,
							disabled: (!!min && v < min) || (!!max && v > max),
							onSelect: () => {
								onChange(v);
								setOpen(false);
							},
						};
					})}
				/>
			</PopoverContent>
		</Popover>
	);
}

export function YearPicker({
	value,
	onChange,
	min,
	max,
	placeholder = "yyyy",
	...props
}: BaseProps & {
	value: string;
	onChange: (value: string) => void;
	min?: number;
	max?: number;
}) {
	const [open, setOpen] = useState(false);
	const current = Number(value) || new Date().getFullYear();
	const [start, setStart] = useState(current - (current % 12));
	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger
				render={
					<Trigger
						{...props}
						placeholder={placeholder}
						text={value}
						onClear={props.clearable ? () => onChange("") : undefined}
					/>
				}
			/>
			<PopoverContent className="w-auto p-2" align="start">
				<GridPicker
					title={`${start} – ${start + 11}`}
					onPrev={() => setStart((s) => s - 12)}
					onNext={() => setStart((s) => s + 12)}
					cells={Array.from({ length: 12 }, (_, i) => {
						const y = start + i;
						return {
							key: String(y),
							label: String(y),
							selected: String(y) === value,
							disabled:
								(min !== undefined && y < min) ||
								(max !== undefined && y > max),
							onSelect: () => {
								onChange(String(y));
								setOpen(false);
							},
						};
					})}
				/>
			</PopoverContent>
		</Popover>
	);
}

// ----------------------------------------------------------------------------
// Khoảng ngày (bộ lọc từ – đến)
// ----------------------------------------------------------------------------

export function DateRangePicker({
	from,
	to,
	onChange,
	placeholder = "Chọn khoảng ngày",
	presets,
	requireBoth,
	...props
}: BaseProps & {
	from: string | undefined;
	to: string | undefined;
	onChange: (range: {
		from: string | undefined;
		to: string | undefined;
	}) => void;
	/** Nút chọn nhanh (vd tháng này, quý này) */
	presets?: readonly {
		label: string;
		range: () => { from: string; to: string };
	}[];
	/** Chỉ báo thay đổi khi đã chọn đủ hai đầu (báo cáo bắt buộc từ – đến) */
	requireBoth?: boolean;
}) {
	const [open, setOpen] = useState(false);
	// Đang chọn dở (mới bấm ngày đầu): hiện trên lịch, chưa báo ra ngoài nếu `requireBoth`
	const [draft, setDraft] = useState<DayRange | undefined>();
	const selected: DayRange | undefined =
		draft ?? (from ? { from: parseYmd(from), to: parseYmd(to) } : undefined);
	const text = from
		? `${showDate(from)} – ${to ? showDate(to) : "…"}`
		: to
			? `… – ${showDate(to)}`
			: "";
	return (
		<Popover
			open={open}
			onOpenChange={(next) => {
				setDraft(undefined);
				setOpen(next);
			}}
		>
			<PopoverTrigger
				render={
					<Trigger
						{...props}
						placeholder={placeholder}
						text={text}
						onClear={
							props.clearable
								? () => onChange({ from: undefined, to: undefined })
								: undefined
						}
					/>
				}
			/>
			<PopoverContent className="w-auto gap-2 p-2" align="start">
				{presets && (
					<div className="flex flex-wrap gap-1 px-1">
						{presets.map((p) => (
							<Button
								key={p.label}
								variant="outline"
								size="sm"
								onClick={() => {
									onChange(p.range());
									setOpen(false);
								}}
							>
								{p.label}
							</Button>
						))}
					</div>
				)}
				<Calendar
					mode="range"
					locale={vi}
					captionLayout="dropdown"
					numberOfMonths={2}
					selected={selected}
					defaultMonth={selected?.from}
					onSelect={(range) => {
						const complete = !!range?.from && !!range.to;
						if (requireBoth && !complete) {
							setDraft(range);
							return;
						}
						setDraft(undefined);
						onChange({
							from: range?.from ? toYmd(range.from) : undefined,
							to: range?.to ? toYmd(range.to) : undefined,
						});
						if (complete) setOpen(false);
					}}
					{...bounds()}
				/>
			</PopoverContent>
		</Popover>
	);
}
