import type React from "react";
import { createPortal } from "react-dom";
import type { Recall, RecallCustomer } from "#/api/lot-api";
import { formatDate, formatDateTime, formatNumber } from "#/lib/format";
import { getPrintRoot } from "#/lib/print-root";
import { recallKey, recipientCount, recipientName } from "../summary";

const cell: React.CSSProperties = {
	border: "1px solid #000",
	padding: "4px 6px",
	textAlign: "left",
	verticalAlign: "top",
	overflowWrap: "anywhere",
};
const num: React.CSSProperties = {
	...cell,
	textAlign: "right",
	whiteSpace: "nowrap",
};

export function RecallSheet({
	subject,
	recall,
	customers,
	holdingOnly,
	printedAt,
}: {
	subject: string;
	recall: Recall;
	customers: readonly RecallCustomer[];
	holdingOnly: boolean;
	printedAt: Date;
}) {
	return createPortal(
		<div
			style={{
				fontFamily: "Arial, Helvetica, sans-serif",
				fontSize: "10pt",
				color: "#000",
				background: "#fff",
			}}
		>
			<style>{"@page { size: A4 landscape; margin: 12mm; }"}</style>
			<h1 style={{ fontSize: "15pt", fontWeight: 700 }}>
				Danh sách thu hồi: {subject}
			</h1>
			<p>
				In lúc {formatDateTime(printedAt)} · {recipientCount(customers)} khách{" "}
				{holdingOnly ? "còn giữ hàng" : "đã nhận hàng"}
			</p>
			{recall.truncated && (
				<p style={{ fontWeight: 700 }}>
					Chuỗi sản xuất quá dài nên danh sách này chưa đủ.
				</p>
			)}
			<p style={{ margin: "6px 0 8px" }}>
				Lô bị ảnh hưởng: {recall.lots.map((l) => l.lot_code).join(", ")}
			</p>
			<table style={{ width: "100%", borderCollapse: "collapse" }}>
				<thead>
					<tr>
						<th style={cell}>Khách hàng</th>
						<th style={cell}>Liên hệ</th>
						<th style={cell}>Hàng</th>
						<th style={cell}>Các lần giao</th>
						<th style={num}>Đã bán</th>
						<th style={num}>Đã trả</th>
						<th style={num}>Còn giữ</th>
						<th style={{ ...cell, width: "28mm" }}>Đã liên hệ</th>
					</tr>
				</thead>
				<tbody>
					{customers.map((c) => (
						<tr key={recallKey(c)} style={{ breakInside: "avoid" }}>
							<td style={cell}>
								{recipientName(c)}
								{c.customer && <div>{c.customer.code}</div>}
							</td>
							<td style={cell}>
								{c.contact_name && <div>{c.contact_name}</div>}
								{c.phone && <div>{c.phone}</div>}
								{c.email && <div>{c.email}</div>}
								{c.address && <div>{c.address}</div>}
							</td>
							<td style={cell}>
								{c.item.name}
								<div>{c.item.code}</div>
							</td>
							<td style={cell}>
								{c.deliveries.map((d) => (
									<div key={`${d.issue.id}-${d.lot_code}`}>
										{formatDate(d.issued_at)} · {d.issue.number} · lô{" "}
										{d.lot_code}: {formatNumber(d.qty_base)}
									</div>
								))}
							</td>
							<td style={num}>{formatNumber(c.issued_qty_base)}</td>
							<td style={num}>{formatNumber(c.returned_qty_base)}</td>
							<td style={{ ...num, fontWeight: 700 }}>
								{formatNumber(c.outstanding_qty_base)} {c.base_uom_code}
							</td>
							<td style={cell} />
						</tr>
					))}
				</tbody>
			</table>
		</div>,
		getPrintRoot(),
	);
}
