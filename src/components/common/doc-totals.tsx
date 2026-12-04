import { cn } from "#/lib/utils";

export type DocTotalRow = {
	label: React.ReactNode;
	value: React.ReactNode;
	/** Dòng nhấn mạnh (vd tổng cộng) */
	strong?: boolean;
	/** Ẩn dòng (vd phí = 0) */
	hidden?: boolean;
};

/** Khối tổng tiền căn phải bên dưới bảng dòng của phiếu (PO, phiếu nhập, tồn đầu kỳ...) */
export function DocTotals({
	rows,
	className,
}: {
	rows: DocTotalRow[];
	className?: string;
}) {
	const visible = rows.filter((row) => !row.hidden);
	if (visible.length === 0) return null;
	return (
		<dl
			className={cn(
				"ml-auto grid w-full max-w-md grid-cols-[1fr_auto] gap-x-6 gap-y-1.5 text-sm",
				className,
			)}
		>
			{visible.map((row, i) => (
				<div
					// biome-ignore lint/suspicious/noArrayIndexKey: danh sách tĩnh theo thứ tự
					key={i}
					className={cn(
						"col-span-2 grid grid-cols-subgrid",
						row.strong && "border-t pt-1.5 text-base font-semibold",
					)}
				>
					<dt
						className={cn("text-right", !row.strong && "text-muted-foreground")}
					>
						{row.label}
					</dt>
					<dd className="text-right whitespace-nowrap tabular-nums">
						{row.value}
					</dd>
				</div>
			))}
		</dl>
	);
}
