import { useEffect, useState } from "react";
import type { LotBalance } from "#/api/lot-api";
import { Badge } from "#/components/ui/badge";
import { Input } from "#/components/ui/input";
import { binPath } from "#/features/stock-docs/components/line-cells";
import { formatNumber } from "#/lib/format";
import { cn } from "#/lib/utils";

/** Số ngày tới hạn: ≤ 0 đỏ (đã tới / quá hạn), còn lại vàng */
export function DaysLeft({
	days,
	overdueLabel,
}: {
	days: number;
	/** vd "Đã hết hạn" / "Quá hạn kiểm lại" */
	overdueLabel: string;
}) {
	return (
		<Badge
			className={cn(
				"whitespace-nowrap",
				days <= 0
					? "bg-destructive/10 text-destructive dark:bg-destructive/20"
					: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
			)}
		>
			{days < 0
				? `${overdueLabel} ${-days} ngày`
				: days === 0
					? "Hôm nay"
					: `Còn ${days} ngày`}
		</Badge>
	);
}

/** Các vị trí còn tồn của lô: `K1/NL/A01 · 10` */
export function BalanceBins({
	balances,
	uom,
}: {
	balances: LotBalance[];
	uom: string;
}) {
	if (balances.length === 0)
		return <span className="text-muted-foreground">—</span>;
	return (
		<ul className="space-y-0.5 text-xs">
			{balances.map((b) => (
				<li key={b.bin.id} className="whitespace-nowrap">
					<span className="font-mono">{binPath(b.bin)}</span>
					<span className="text-muted-foreground">
						{" "}
						· {formatNumber(b.qty_base)} {uom}
					</span>
				</li>
			))}
		</ul>
	);
}

/** Ô "trong vòng N ngày": áp khi rời ô / Enter; trống = ngưỡng mặc định */
export function WithinDaysFilter({
	value,
	onChange,
	placeholder,
}: {
	value: number | undefined;
	onChange: (days: number | undefined) => void;
	placeholder: string;
}) {
	const [draft, setDraft] = useState(value?.toString() ?? "");
	useEffect(() => setDraft(value?.toString() ?? ""), [value]);
	const commit = () => {
		const n = Number.parseInt(draft, 10);
		const next =
			draft.trim() === "" || Number.isNaN(n)
				? undefined
				: Math.min(Math.max(n, 0), 3650);
		setDraft(next?.toString() ?? "");
		if (next !== value) onChange(next);
	};
	return (
		<div className="flex items-center gap-1.5 text-sm text-muted-foreground">
			<span className="whitespace-nowrap">Trong vòng</span>
			<Input
				type="number"
				min={0}
				max={3650}
				inputMode="numeric"
				aria-label="Số ngày"
				className="w-24"
				value={draft}
				placeholder={placeholder}
				onChange={(e) => setDraft(e.target.value)}
				onBlur={commit}
				onKeyDown={(e) => {
					if (e.key === "Enter") commit();
				}}
			/>
			<span>ngày</span>
		</div>
	);
}
