import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type React from "react";
import { useState } from "react";
import {
	Combobox,
	ComboboxContent,
	ComboboxEmpty,
	ComboboxInput,
	ComboboxItem,
	ComboboxList,
} from "#/components/ui/combobox";
import { useDebouncedValue } from "#/hooks/use-debounced-value";
import { getErrorMessage } from "#/lib/form-errors";
import { cn } from "#/lib/utils";

export type EntityComboboxProps<T> = {
	value: T | null;
	onChange: (value: T | null) => void;
	/** Key gốc của query; từ khoá tìm kiếm được nối thêm vào cuối */
	queryKey: readonly unknown[];
	/** Gọi API tìm kiếm phía server (thường là trang đầu, ~20 kết quả) */
	queryFn: (search: string) => Promise<T[]>;
	getId: (item: T) => string;
	/** Chữ hiện trong ô nhập khi đã chọn */
	getLabel: (item: T) => string;
	renderItem?: (item: T) => React.ReactNode;
	/** Hiện nhưng không cho chọn (vd vị trí sai loại) */
	isItemDisabled?: (item: T) => boolean;
	placeholder?: string;
	disabled?: boolean;
	/** Có nút xoá lựa chọn */
	clearable?: boolean;
	id?: string;
	invalid?: boolean;
	className?: string;
};

/**
 * Ô chọn một bản ghi có tìm kiếm phía server (hàng hoá, NCC, kho, vị trí...).
 * Giữ cả object đã chọn (không chỉ id) để hiển thị nhãn mà không phải gọi lại API.
 * Chỉ gọi API khi mở danh sách.
 */
export function EntityCombobox<T>({
	value,
	onChange,
	queryKey,
	queryFn,
	getId,
	getLabel,
	renderItem,
	isItemDisabled,
	placeholder = "Chọn...",
	disabled,
	clearable,
	id,
	invalid,
	className,
}: EntityComboboxProps<T>) {
	const [open, setOpen] = useState(false);
	const [search, setSearch] = useState("");
	const term = useDebouncedValue(search.trim(), 300);

	const query = useQuery({
		queryKey: [...queryKey, { search: term }],
		queryFn: () => queryFn(term),
		enabled: open && !disabled,
		placeholderData: keepPreviousData,
		staleTime: 30_000,
	});

	return (
		<Combobox<T>
			items={query.data ?? []}
			// Lọc ở server
			filter={null}
			value={value}
			onValueChange={(next) => onChange((next as T | null) ?? null)}
			itemToStringLabel={getLabel}
			isItemEqualToValue={(a, b) => getId(a) === getId(b)}
			onOpenChange={(next) => {
				setOpen(next);
				if (next) setSearch("");
			}}
			onInputValueChange={(text, { reason }) => {
				// Bỏ qua lúc chọn item (ô nhập tự điền nhãn) để không tìm theo nhãn đó
				if (reason === "input-change" || reason === "input-clear")
					setSearch(text);
			}}
			disabled={disabled}
		>
			<ComboboxInput
				id={id}
				placeholder={placeholder}
				showClear={clearable && value !== null}
				aria-invalid={invalid || undefined}
				disabled={disabled}
				className={cn("w-full", className)}
			/>
			<ComboboxContent>
				<ComboboxEmpty>
					{query.isFetching
						? "Đang tải..."
						: query.isError
							? getErrorMessage(query.error, "Không tải được dữ liệu")
							: "Không có kết quả"}
				</ComboboxEmpty>
				<ComboboxList>
					{(item: T) => (
						<ComboboxItem
							key={getId(item)}
							value={item}
							disabled={isItemDisabled?.(item)}
						>
							{renderItem ? renderItem(item) : getLabel(item)}
						</ComboboxItem>
					)}
				</ComboboxList>
			</ComboboxContent>
		</Combobox>
	);
}

/** Dòng gợi ý dạng `MÃ  Tên` */
export function CodeNameItem({
	code,
	name,
	inactive,
}: {
	code: string;
	name: string;
	inactive?: boolean;
}) {
	return (
		<span className="flex min-w-0 items-baseline gap-2">
			<span className="shrink-0 font-mono text-xs text-muted-foreground">
				{code}
			</span>
			<span className="truncate">{name}</span>
			{inactive && (
				<span className="shrink-0 text-xs text-muted-foreground">(đã tắt)</span>
			)}
		</span>
	);
}
