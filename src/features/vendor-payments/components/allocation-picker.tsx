import type { Currency } from "#/api/types";
import { DecimalInput } from "#/components/common/decimal-input";
import { Button } from "#/components/ui/button";
import { Checkbox } from "#/components/ui/checkbox";
import { dec } from "#/lib/decimal";
import { formatDate, formatMoney } from "#/lib/format";
import {
	type AllocationDrafts,
	allocatedTotal,
	allocationRows,
	autoAllocate,
	type OpenInvoice,
	toggleInvoice,
} from "../allocations";
import { MAX_OPEN_INVOICES } from "../constants";
import { DueText } from "./due-text";

export function AllocationPicker({
	invoices,
	truncated,
	currency,
	available,
	drafts,
	onChange,
	emptyMessage = "Nhà cung cấp này không còn hoá đơn nào chưa trả.",
}: {
	invoices: readonly OpenInvoice[];
	truncated?: boolean;
	currency: Currency;
	available: string | undefined;
	drafts: AllocationDrafts;
	onChange: (drafts: AllocationDrafts) => void;
	emptyMessage?: string;
}) {
	if (invoices.length === 0)
		return <p className="text-sm text-muted-foreground">{emptyMessage}</p>;

	const total = allocatedTotal(drafts);
	const left = available === undefined ? undefined : dec.sub(available, total);

	return (
		<div className="space-y-3">
			<div className="flex flex-wrap items-center gap-2">
				<Button
					type="button"
					variant="outline"
					size="sm"
					disabled={available === undefined || dec.sign(available) <= 0}
					onClick={() => onChange(autoAllocate(invoices, available ?? "0"))}
				>
					Tự phân bổ theo hạn trả
				</Button>
				<Button
					type="button"
					variant="ghost"
					size="sm"
					disabled={Object.keys(drafts).length === 0}
					onClick={() => onChange({})}
				>
					Bỏ chọn hết
				</Button>
			</div>
			<ul className="max-h-96 divide-y overflow-y-auto rounded-2xl border">
				{allocationRows(invoices, drafts).map((row) => {
					const { invoice } = row;
					const id = `allocation-${invoice.id}`;
					return (
						<li
							key={invoice.id}
							className="grid gap-x-4 gap-y-2 px-3 py-3 sm:grid-cols-[minmax(0,1fr)_14rem]"
						>
							<label
								htmlFor={id}
								className="flex min-w-0 cursor-pointer items-start gap-3"
							>
								<Checkbox
									id={id}
									className="mt-0.5"
									checked={row.selected}
									onCheckedChange={(checked) =>
										onChange(toggleInvoice(drafts, invoice, checked, available))
									}
								/>
								<span className="min-w-0 space-y-0.5 text-sm">
									<span className="block break-words">
										<span className="font-mono">{invoice.invoice_number}</span>{" "}
										<span className="text-xs text-muted-foreground">
											HĐ {invoice.number} ngày{" "}
											{formatDate(invoice.invoice_date)}
										</span>
									</span>
									<span className="block text-xs">
										Hạn trả: <DueText due={invoice.due_date} />
									</span>
									<span className="block text-xs text-muted-foreground">
										Còn nợ {formatMoney(invoice.outstanding_amount, currency)}
									</span>
								</span>
							</label>
							{row.selected && (
								<div className="space-y-1">
									<div className="flex items-center gap-2">
										<DecimalInput
											aria-label={`Số tiền trả hoá đơn ${invoice.invoice_number}`}
											aria-invalid={!!row.problem || undefined}
											className="text-right tabular-nums"
											value={row.amount}
											onValueChange={(amount) =>
												onChange({ ...drafts, [invoice.id]: amount })
											}
										/>
										<span className="shrink-0 text-sm text-muted-foreground">
											{currency}
										</span>
									</div>
									{row.problem && (
										<p className="text-xs text-destructive">{row.problem}</p>
									)}
								</div>
							)}
						</li>
					);
				})}
			</ul>
			{truncated && (
				<p className="text-xs text-muted-foreground">
					Chỉ hiện {MAX_OPEN_INVOICES} hoá đơn đến hạn sớm nhất.
				</p>
			)}
			<p className="text-sm">
				Đã phân bổ{" "}
				<span className="font-medium tabular-nums">
					{formatMoney(total, currency)}
				</span>
				{left !== undefined &&
					(dec.sign(left) < 0 ? (
						<span className="text-destructive">
							{" "}
							· vượt {formatMoney(dec.abs(left), currency)}
						</span>
					) : (
						dec.sign(left) > 0 && (
							<span className="text-muted-foreground">
								{" "}
								· trả trước {formatMoney(left, currency)}
							</span>
						)
					))}
			</p>
		</div>
	);
}
