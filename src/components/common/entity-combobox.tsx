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
	queryKey: readonly unknown[];
	queryFn: (search: string) => Promise<T[]>;
	getId: (item: T) => string;
	getLabel: (item: T) => string;
	renderItem?: (item: T) => React.ReactNode;
	isItemDisabled?: (item: T) => boolean;
	placeholder?: string;
	disabled?: boolean;
	clearable?: boolean;
	id?: string;
	invalid?: boolean;
	className?: string;
	contentClassName?: string;
};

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
	contentClassName,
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
			<ComboboxContent className={cn("min-w-72", contentClassName)}>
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
							className="min-h-10 py-2"
						>
							{renderItem ? renderItem(item) : getLabel(item)}
						</ComboboxItem>
					)}
				</ComboboxList>
			</ComboboxContent>
		</Combobox>
	);
}

export function CodeNameItem({
	code,
	name,
	meta,
	inactive,
}: {
	code: string;
	name: string;
	meta?: React.ReactNode;
	inactive?: boolean;
}) {
	return (
		<span className="flex min-w-0 flex-1 flex-col">
			<span className="line-clamp-2 break-words">{name}</span>
			<span className="text-xs text-muted-foreground">
				<span className="font-mono">{code}</span>
				{meta && <> · {meta}</>}
				{inactive && " · đã tắt"}
			</span>
		</span>
	);
}
