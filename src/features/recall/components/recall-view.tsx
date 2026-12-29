import { Link } from "@tanstack/react-router";
import { PrinterIcon } from "lucide-react";
import { useEffect, useState } from "react";
import type { Recall, RecallCustomer } from "#/api/lot-api";
import { CodeName } from "#/components/common/code-name";
import { WarningBox } from "#/components/common/warning-box";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { Checkbox } from "#/components/ui/checkbox";
import { CustomerLink } from "#/features/customers/components/customer-link";
import { SoLink } from "#/features/sales-orders/components/so-link";
import { DocLink } from "#/features/stock-docs/components/doc-link";
import { formatDateTime, formatNumber } from "#/lib/format";
import {
	recallKey,
	recallTotals,
	recipientCount,
	recipientName,
	stillHolding,
} from "../summary";
import { RecallSheet } from "./recall-sheet";

const phoneHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

export function RecallView({
	subject,
	recall,
}: {
	subject: string;
	recall: Recall;
}) {
	const [holdingOnly, setHoldingOnly] = useState(true);
	const [printedAt, setPrintedAt] = useState<Date | null>(null);
	const totals = recallTotals(recall.customers);
	const customers = holdingOnly
		? recall.customers.filter(stillHolding)
		: recall.customers;

	useEffect(() => {
		if (!printedAt) return;
		const done = () => setPrintedAt(null);
		window.addEventListener("afterprint", done, { once: true });
		const timer = window.setTimeout(() => window.print(), 50);
		return () => {
			window.clearTimeout(timer);
			window.removeEventListener("afterprint", done);
		};
	}, [printedAt]);

	return (
		<div className="space-y-6">
			{recall.truncated && (
				<WarningBox>
					Chuỗi sản xuất quá dài nên danh sách dưới đây chưa đủ. Mở thêm trang
					thu hồi của các lô ở cấp sâu nhất để không sót khách.
				</WarningBox>
			)}

			{recall.customers.length === 0 ? (
				<Card>
					<CardContent className="text-sm">
						Chưa bán cho khách nào hàng từ {subject} hay từ các lô làm ra từ đó.
					</CardContent>
				</Card>
			) : (
				<>
					<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
						{totals.map((t) => (
							<Card key={t.item.id}>
								<CardHeader>
									<CardTitle className="text-base">{t.item.name}</CardTitle>
									<CardDescription className="font-mono">
										{t.item.code}
									</CardDescription>
								</CardHeader>
								<CardContent>
									<dl className="grid grid-cols-3 gap-2 text-sm">
										{(
											[
												["Đã bán", t.issued],
												["Đã trả lại", t.returned],
												["Khách còn giữ", t.outstanding],
											] as const
										).map(([label, value]) => (
											<div key={label}>
												<dt className="text-xs text-muted-foreground">
													{label}
												</dt>
												<dd className="font-medium tabular-nums">
													{formatNumber(value)} {t.item.base_uom_code}
												</dd>
											</div>
										))}
									</dl>
								</CardContent>
							</Card>
						))}
					</div>

					<Card>
						<CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
							<div className="space-y-1.5">
								<CardTitle>Khách cần liên hệ</CardTitle>
								<CardDescription>
									{recipientCount(customers)} khách
									{holdingOnly ? " còn giữ hàng" : " đã nhận hàng"}
								</CardDescription>
							</div>
							<Button
								variant="outline"
								disabled={customers.length === 0}
								onClick={() => setPrintedAt(new Date())}
							>
								<PrinterIcon />
								In danh sách
							</Button>
						</CardHeader>
						<CardContent className="space-y-4">
							<label
								htmlFor="recall-holding"
								className="flex w-fit cursor-pointer items-center gap-2 text-sm"
							>
								<Checkbox
									id="recall-holding"
									checked={holdingOnly}
									onCheckedChange={(checked) => setHoldingOnly(checked)}
								/>
								Chỉ hiện khách còn giữ hàng
							</label>
							{customers.length === 0 ? (
								<p className="text-sm text-muted-foreground">
									Khách đã trả lại hết hàng.
								</p>
							) : (
								<ul className="divide-y rounded-2xl border">
									{customers.map((c) => (
										<RecallRow key={recallKey(c)} row={c} />
									))}
								</ul>
							)}
						</CardContent>
					</Card>
				</>
			)}

			<Card>
				<CardHeader>
					<CardTitle>Lô bị ảnh hưởng</CardTitle>
					<CardDescription>
						{recall.lots.length} lô, gồm cả các lô được làm ra từ đó.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<ul className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
						{recall.lots.map((lot) => (
							<li key={lot.id} className="min-w-0">
								<Link
									to="/lots/$lotId"
									params={{ lotId: lot.id }}
									className="font-mono hover:underline"
								>
									{lot.lot_code}
								</Link>
								<CodeName name={lot.item.name} code={lot.item.code} />
							</li>
						))}
					</ul>
				</CardContent>
			</Card>

			{printedAt && (
				<RecallSheet
					subject={subject}
					recall={recall}
					customers={customers}
					holdingOnly={holdingOnly}
					printedAt={printedAt}
				/>
			)}
		</div>
	);
}

function RecallRow({ row }: { row: RecallCustomer }) {
	const uom = row.base_uom_code;
	return (
		<li className="grid gap-3 px-3 py-3 text-sm md:grid-cols-[minmax(0,1fr)_minmax(0,14rem)_minmax(0,1fr)]">
			<div className="min-w-0 space-y-0.5">
				<div className="font-medium break-words">
					{row.customer ? (
						<CodeName
							name={<CustomerLink customer={row.customer} />}
							code={row.customer.code}
						/>
					) : (
						recipientName(row)
					)}
				</div>
				{row.phone && (
					<div>
						<a href={phoneHref(row.phone)} className="hover:underline">
							{row.phone}
						</a>
						{row.contact_name && ` · ${row.contact_name}`}
					</div>
				)}
				{row.email && (
					<a
						href={`mailto:${row.email}`}
						className="block break-all hover:underline"
					>
						{row.email}
					</a>
				)}
				{row.address && (
					<div className="break-words text-muted-foreground">{row.address}</div>
				)}
				{!row.customer && (
					<div className="text-xs text-amber-700 dark:text-amber-400">
						Phiếu cũ chỉ ghi tên, chưa có trong danh mục khách hàng.
					</div>
				)}
			</div>
			<div className="min-w-0">
				<div className="font-mono text-xs text-muted-foreground">
					{row.item.code}
				</div>
				<div className="font-medium tabular-nums">
					Còn giữ {formatNumber(row.outstanding_qty_base)} {uom}
				</div>
				<div className="text-xs text-muted-foreground">
					Đã bán {formatNumber(row.issued_qty_base)}, đã trả{" "}
					{formatNumber(row.returned_qty_base)} {uom}
				</div>
			</div>
			<ul className="space-y-1 text-xs">
				{row.deliveries.map((d) => (
					<li key={`${d.issue.id}-${d.lot_code}`}>
						<DocLink doc={d.issue} showKind={false} /> ·{" "}
						{formatDateTime(d.issued_at)}
						<div className="text-muted-foreground">
							Lô <span className="font-mono">{d.lot_code}</span> ·{" "}
							{formatNumber(d.qty_base)} {uom}
							{d.sales_order && (
								<>
									{" "}
									· đơn <SoLink order={d.sales_order} />
								</>
							)}
						</div>
					</li>
				))}
			</ul>
		</li>
	);
}
