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

/**
 * Ô chọn đơn vị của một hàng: đơn vị chính, đơn vị cùng nhóm hoặc đơn vị đã khai báo quy đổi của hàng
 * (lấy từ `units` của chi tiết hàng hoá). Chọn hàng mới → mặc định đơn vị chính.
 */
export function UnitSelect({
	id,
	itemId,
	value,
	onChange,
	current,
	invalid,
}: {
	id: string;
	itemId: string | undefined;
	value: string;
	onChange: (uomId: string) => void;
	/** Đơn vị đang lưu của dòng (giữ hiển thị dù đơn vị đã tắt) */
	current?: { id: string; code: string };
	invalid?: boolean;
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
		label: `${u.uom.code} — ${u.uom.name}`,
		hint:
			u.source === "BASE"
				? "Đơn vị chính"
				: `= ${formatNumber(u.factor_to_base)} ${base?.code ?? ""}`,
	}));
	// Chưa tải xong: vẫn hiện nhãn đơn vị đang lưu
	if (current && !options.some((o) => o.value === current.id))
		options.push({ value: current.id, label: current.code, hint: "" });

	return (
		<>
			<Select<string | null>
				value={value || null}
				onValueChange={(next) => onChange(next ?? "")}
				items={options}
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
				<SelectContent>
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
