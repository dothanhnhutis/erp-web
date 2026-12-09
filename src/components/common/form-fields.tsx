import type { AnyFieldApi } from "@tanstack/react-form";
import type React from "react";
import { Checkbox } from "#/components/ui/checkbox";
import {
	Field,
	FieldContent,
	FieldDescription,
	FieldError,
	FieldLabel,
} from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { Textarea } from "#/components/ui/textarea";
import { toFieldErrors } from "#/lib/form-errors";
import { DatePicker, DateTimePicker } from "./date-pickers";
import { DecimalInput } from "./decimal-input";
import { PasswordInput } from "./password-input";

// Các ô nhập dùng chung cho TanStack Form: label + input + mô tả + lỗi (zod hoặc từ server).
// Dùng: <form.Field name="email">{(field) => <TextFormField field={field} label="Email" />}</form.Field>

type BaseProps = {
	field: AnyFieldApi;
	label: React.ReactNode;
	description?: React.ReactNode;
	required?: boolean;
	className?: string;
};

/** Khung label + nội dung tuỳ ý + mô tả + lỗi (cho combobox, ô chọn riêng...) */
export function FormField({
	field,
	label,
	description,
	required,
	className,
	children,
}: BaseProps & { children: React.ReactNode }) {
	const invalid = field.state.meta.errors.length > 0;
	return (
		<Field data-invalid={invalid} className={className}>
			<FieldLabel htmlFor={field.name}>
				{label}
				{required && <span className="text-destructive">*</span>}
			</FieldLabel>
			{children}
			{description && <FieldDescription>{description}</FieldDescription>}
			<FieldError errors={toFieldErrors(field.state.meta.errors)} />
		</Field>
	);
}

function inputProps(field: AnyFieldApi, normalize?: (value: string) => string) {
	return {
		id: field.name,
		name: field.name,
		value: (field.state.value ?? "") as string,
		onBlur: field.handleBlur,
		onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
			field.handleChange(
				normalize ? normalize(e.target.value) : e.target.value,
			),
		"aria-invalid": field.state.meta.errors.length > 0,
	};
}

/** Ô số (`inputMode="decimal"`): hiển thị `1.250.000,5`, giá trị form vẫn là `1250000.5` */
function decimalProps(field: AnyFieldApi) {
	return {
		id: field.name,
		name: field.name,
		value: (field.state.value ?? "") as string,
		onBlur: field.handleBlur,
		onValueChange: (value: string) => field.handleChange(value),
		"aria-invalid": field.state.meta.errors.length > 0,
	};
}

/** Ô trong bảng (không label): nội dung tuỳ ý + lỗi của trường ngay bên dưới */
export function CellField({
	field,
	className,
	children,
}: {
	field: AnyFieldApi;
	className?: string;
	children: React.ReactNode;
}) {
	return (
		<div className={className ?? "space-y-1"}>
			{children}
			<FieldError errors={toFieldErrors(field.state.meta.errors)} />
		</div>
	);
}

/** Ô nhập chữ / số trong bảng, gắn với trường của form (giá trị, blur, lỗi) */
export function CellInput({
	field,
	normalize,
	className,
	inputMode,
	...props
}: Omit<
	React.ComponentProps<typeof Input>,
	"id" | "name" | "value" | "onChange" | "onBlur"
> & {
	field: AnyFieldApi;
	/** Chuẩn hoá khi gõ (vd viết hoa mã) */
	normalize?: (value: string) => string;
}) {
	return (
		<CellField field={field} className={className}>
			{inputMode === "decimal" ? (
				<DecimalInput {...decimalProps(field)} {...props} />
			) : (
				<Input
					{...inputProps(field, normalize)}
					inputMode={inputMode}
					{...props}
				/>
			)}
		</CellField>
	);
}

export function TextFormField({
	type = "text",
	placeholder,
	autoComplete,
	maxLength,
	disabled,
	normalize,
	inputMode,
	suffix,
	min,
	max,
	...base
}: BaseProps & {
	type?: "text" | "email" | "tel" | "number" | "date" | "datetime-local";
	placeholder?: string;
	autoComplete?: string;
	maxLength?: number;
	disabled?: boolean;
	/** Chuẩn hoá khi gõ (vd viết hoa mã) */
	normalize?: (value: string) => string;
	inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
	/** Chữ phía sau ô nhập (vd đơn vị tính) */
	suffix?: React.ReactNode;
	/** Ô ngày: giới hạn `YYYY-MM-DD` (ngày giờ: `YYYY-MM-DDTHH:mm`) */
	min?: string;
	max?: string;
}) {
	const pickerProps = {
		id: base.field.name,
		value: (base.field.state.value ?? "") as string,
		onChange: (v: string) => {
			base.field.handleChange(v);
			base.field.handleBlur();
		},
		disabled,
		invalid: base.field.state.meta.errors.length > 0,
		clearable: !base.required,
		placeholder,
	};
	// Ngày / ngày giờ: bộ chọn shadcn (giá trị vẫn là chuỗi `YYYY-MM-DD` / `YYYY-MM-DDTHH:mm`)
	if (type === "date")
		return (
			<FormField {...base}>
				<DatePicker {...pickerProps} min={min} max={max} />
			</FormField>
		);
	if (type === "datetime-local")
		return (
			<FormField {...base}>
				<DateTimePicker {...pickerProps} min={min} max={max} />
			</FormField>
		);
	const input =
		inputMode === "decimal" ? (
			<DecimalInput
				{...decimalProps(base.field)}
				placeholder={placeholder}
				disabled={disabled}
			/>
		) : (
			<Input
				{...inputProps(base.field, normalize)}
				type={type}
				placeholder={placeholder}
				autoComplete={autoComplete}
				maxLength={maxLength}
				disabled={disabled}
				inputMode={inputMode}
			/>
		);
	return (
		<FormField {...base}>
			{suffix ? (
				<div className="flex items-center gap-2">
					{input}
					<span className="shrink-0 text-sm text-muted-foreground">
						{suffix}
					</span>
				</div>
			) : (
				input
			)}
		</FormField>
	);
}

export function PasswordFormField({
	autoComplete = "current-password",
	...base
}: BaseProps & { autoComplete?: "current-password" | "new-password" }) {
	return (
		<FormField {...base}>
			<PasswordInput
				{...inputProps(base.field)}
				autoComplete={autoComplete}
				maxLength={128}
			/>
		</FormField>
	);
}

export function TextareaFormField({
	rows = 3,
	maxLength,
	placeholder,
	disabled,
	...base
}: BaseProps & {
	rows?: number;
	maxLength?: number;
	placeholder?: string;
	disabled?: boolean;
}) {
	return (
		<FormField {...base}>
			<Textarea
				{...inputProps(base.field)}
				rows={rows}
				maxLength={maxLength}
				placeholder={placeholder}
				disabled={disabled}
			/>
		</FormField>
	);
}

export type SelectOption<V extends string = string> = {
	value: V;
	label: string;
	description?: string;
};

/** Chọn một giá trị trong danh sách cố định (enum) */
export function SelectFormField<V extends string>({
	options,
	placeholder = "Chọn...",
	disabled,
	...base
}: BaseProps & {
	options: readonly SelectOption<V>[];
	placeholder?: string;
	disabled?: boolean;
}) {
	const { field } = base;
	return (
		<FormField {...base}>
			<Select<V | null>
				value={(field.state.value as V | "" | null) || null}
				onValueChange={(next) => field.handleChange(next ?? "")}
				items={options}
				disabled={disabled}
			>
				<SelectTrigger
					id={field.name}
					className="w-full"
					aria-invalid={field.state.meta.errors.length > 0}
					onBlur={field.handleBlur}
				>
					<SelectValue placeholder={placeholder} />
				</SelectTrigger>
				<SelectContent>
					{options.map((option) => (
						<SelectItem key={option.value} value={option.value}>
							{option.description ? (
								<span className="flex flex-col">
									<span>{option.label}</span>
									<span className="text-xs text-muted-foreground">
										{option.description}
									</span>
								</span>
							) : (
								option.label
							)}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
		</FormField>
	);
}

/** Ô tích (bật/tắt một cờ) kèm mô tả */
export function CheckboxFormField({
	field,
	label,
	description,
	disabled,
	className,
}: Omit<BaseProps, "required"> & { disabled?: boolean }) {
	return (
		<Field orientation="horizontal" className={className}>
			<Checkbox
				id={field.name}
				checked={!!field.state.value}
				onCheckedChange={(checked) => field.handleChange(checked)}
				disabled={disabled}
			/>
			<FieldContent>
				<FieldLabel htmlFor={field.name}>{label}</FieldLabel>
				{description && <FieldDescription>{description}</FieldDescription>}
				<FieldError errors={toFieldErrors(field.state.meta.errors)} />
			</FieldContent>
		</Field>
	);
}
