import { useQuery } from "@tanstack/react-query";
import React from "react";
import { FieldDescription } from "#/components/ui/field";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { getErrorMessage } from "#/lib/form-errors";
import { formatNumber } from "#/lib/format";
import { itemDetailQueryOptions } from "../queries";

export function UnitSelect({
	id,
	itemId,
	value,
	onChange,
	current,
	invalid,
	symbolOnly,
}: {
	id: string;
	itemId: string | undefined;
	value: string;
	onChange: (uomId: string) => void;
	current?: { id: string; code: string };
	invalid?: boolean;
	symbolOnly?: boolean;
}) {
	const detail = useQuery({
		...itemDetailQueryOptions(itemId ?? ""),
		enabled: !!itemId,
	});
	const units = (detail.data?.units ?? []).filter(
		(u) => u.uom.is_active || u.uom.id === current?.id,
	);
	const base = detail.data?.base_uom;

	React.useEffect(() => {
		if (!value && base) onChange(base.id);
	}, [value, base, onChange]);

	const options = units.map((u) => ({
		value: u.uom.id,
		code: u.uom.code,
		label: `${u.uom.code} — ${u.uom.name}`,
		hint:
			u.source === "BASE"
				? "Đơn vị chính"
				: `= ${formatNumber(u.factor_to_base)} ${base?.code ?? ""}`,
	}));
	if (current && !options.some((o) => o.value === current.id))
		options.push({
			value: current.id,
			code: current.code,
			label: current.code,
			hint: "",
		});

	return (
		<>
			<Select<string | null>
				value={value || null}
				onValueChange={(next) => onChange(next ?? "")}
				items={
					symbolOnly
						? options.map((o) => ({ value: o.value, label: o.code }))
						: options
				}
				disabled={!itemId}
			>
				<SelectTrigger id={id} className="w-full" aria-invalid={invalid}>
					<SelectValue
						placeholder={
							!itemId
								? "Chọn hàng trước"
								: detail.isPending
									? "Đang tải..."
									: "Chọn đơn vị"
						}
					/>
				</SelectTrigger>
				<SelectContent
					align="start"
					alignItemWithTrigger={false}
					className="w-auto min-w-(--anchor-width) max-w-(--available-width)"
				>
					{options.map((o) => (
						<SelectItem key={o.value} value={o.value}>
							<span className="flex w-full justify-between gap-4">
								<span>{o.label}</span>
								<span className="text-xs text-muted-foreground">{o.hint}</span>
							</span>
						</SelectItem>
					))}
				</SelectContent>
			</Select>
			{detail.isError && (
				<FieldDescription className="text-destructive">
					{getErrorMessage(detail.error, "Không tải được đơn vị của hàng")}
				</FieldDescription>
			)}
		</>
	);
}
