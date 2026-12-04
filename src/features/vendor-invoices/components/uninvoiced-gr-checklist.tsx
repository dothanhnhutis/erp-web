import { useQuery } from "@tanstack/react-query";
import type { UninvoicedLine } from "#/api/vendor-invoice-api";
import { Checkbox } from "#/components/ui/checkbox";
import { Skeleton } from "#/components/ui/skeleton";
import { dec } from "#/lib/decimal";
import { getErrorMessage } from "#/lib/form-errors";
import { formatDateTime, formatMoney } from "#/lib/format";
import { cn } from "#/lib/utils";
import { uninvoicedQueryOptions } from "../queries";

export type UninvoicedReceipt = {
	gr_id: string;
	gr_number: string;
	received_at: string;
	currency: UninvoicedLine["currency"];
	po_numbers: string[];
	lines: UninvoicedLine[];
	/** Giá trị phần chưa lập hoá đơn theo đơn giá phiếu nhập */
	remaining_amount: string;
};

/** Gom các dòng chưa lập hoá đơn theo phiếu nhập, phiếu nhận trước lên trước */
export function groupByReceipt(lines: UninvoicedLine[]): UninvoicedReceipt[] {
	const map = new Map<string, UninvoicedReceipt>();
	for (const line of lines) {
		const gr = map.get(line.gr_id) ?? {
			gr_id: line.gr_id,
			gr_number: line.gr_number,
			received_at: line.received_at,
			currency: line.currency,
			po_numbers: [],
			lines: [],
			remaining_amount: "0",
		};
		gr.lines.push(line);
		if (!gr.po_numbers.includes(line.po_number))
			gr.po_numbers.push(line.po_number);
		gr.remaining_amount = dec.add(
			gr.remaining_amount,
			dec.mul(line.remaining_qty, line.unit_cost, 2),
		);
		map.set(line.gr_id, gr);
	}
	return [...map.values()].sort((a, b) =>
		a.received_at.localeCompare(b.received_at),
	);
}

/** Phiếu nhập (theo PO, đã ghi sổ) của NCC còn hàng chưa lập hoá đơn */
export function useUninvoicedReceipts(vendorId: string | undefined) {
	return useQuery({
		...uninvoicedQueryOptions({ vendor_id: vendorId, page_size: 100 }),
		enabled: !!vendorId,
		select: (page) => ({
			receipts: groupByReceipt(page.items),
			truncated: page.pagination.total > page.items.length,
		}),
	});
}

/** Chọn nhiều phiếu nhập để điền sẵn dòng hàng vào hoá đơn */
export function UninvoicedGrChecklist({
	vendorId,
	value,
	onChange,
	invalid,
}: {
	vendorId: string | undefined;
	value: string[];
	onChange: (ids: string[]) => void;
	invalid?: boolean;
}) {
	const query = useUninvoicedReceipts(vendorId);

	if (!vendorId)
		return (
			<p className="text-sm text-muted-foreground">Chọn nhà cung cấp trước.</p>
		);
	if (query.isPending)
		return (
			<div className="space-y-2">
				<Skeleton className="h-12 w-full" />
				<Skeleton className="h-12 w-full" />
			</div>
		);
	if (query.isError)
		return (
			<p className="text-sm text-destructive">
				{getErrorMessage(query.error, "Không tải được phiếu nhập")}
			</p>
		);
	const { receipts, truncated } = query.data;
	if (receipts.length === 0)
		return (
			<p className="text-sm text-muted-foreground">
				NCC này không còn phiếu nhập nào chưa lập hoá đơn.
			</p>
		);

	const toggle = (grId: string, checked: boolean) =>
		onChange(checked ? [...value, grId] : value.filter((id) => id !== grId));

	return (
		<div className="space-y-2">
			<ul
				className={cn(
					"max-h-80 divide-y overflow-y-auto rounded-2xl border",
					invalid && "border-destructive",
				)}
			>
				{receipts.map((gr) => (
					<li key={gr.gr_id}>
						<label
							htmlFor={`uninvoiced-gr-${gr.gr_id}`}
							className="flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-muted/50"
						>
							<Checkbox
								id={`uninvoiced-gr-${gr.gr_id}`}
								checked={value.includes(gr.gr_id)}
								onCheckedChange={(next) => toggle(gr.gr_id, next)}
							/>
							<span className="min-w-0 flex-1">
								<span className="flex flex-wrap items-center gap-x-2">
									<span className="font-mono text-sm">{gr.gr_number}</span>
									<span className="font-mono text-xs text-muted-foreground">
										{gr.po_numbers.join(", ")}
									</span>
								</span>
								<span className="block text-xs text-muted-foreground">
									Nhận {formatDateTime(gr.received_at)} · {gr.lines.length} dòng
									còn chưa lập hoá đơn
								</span>
							</span>
							<span className="shrink-0 text-right text-sm whitespace-nowrap">
								{formatMoney(gr.remaining_amount, gr.currency)}
								<span className="block text-xs text-muted-foreground">
									chưa VAT
								</span>
							</span>
						</label>
					</li>
				))}
			</ul>
			{truncated && (
				<p className="text-xs text-muted-foreground">
					Chỉ hiện các phiếu trong 100 dòng chưa lập hoá đơn đầu tiên.
				</p>
			)}
		</div>
	);
}
