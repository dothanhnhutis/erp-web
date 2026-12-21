import type React from "react";
import type { DeliveryNote } from "#/api/stock-issue-api";
import { amountInWords } from "#/features/customer-statement/amount-in-words";
import { formatNumber } from "#/lib/format";
import { formatPartialDate } from "#/lib/partial-date";

export const DELIVERY_COPIES = [
	"Liên 1: Giao khách hàng",
	"Liên 2: Lưu kho",
] as const;

const cell: React.CSSProperties = {
	border: "1px solid #000",
	padding: "3px 4px",
	textAlign: "left",
	verticalAlign: "top",
	overflowWrap: "anywhere",
};
const num: React.CSSProperties = {
	...cell,
	textAlign: "right",
	whiteSpace: "nowrap",
};
const mid: React.CSSProperties = {
	...cell,
	textAlign: "center",
	whiteSpace: "nowrap",
};
const head: React.CSSProperties = {
	...cell,
	textAlign: "center",
	verticalAlign: "middle",
	fontWeight: 700,
};
const bold: React.CSSProperties = { fontWeight: 700 };
const center: React.CSSProperties = { textAlign: "center" };

function vnDate(iso: string) {
	const parts = new Intl.DateTimeFormat("en-GB", {
		timeZone: "Asia/Ho_Chi_Minh",
		day: "2-digit",
		month: "2-digit",
		year: "numeric",
	}).formatToParts(new Date(iso));
	const get = (type: string) => parts.find((p) => p.type === type)?.value;
	return `Ngày ${get("day")} tháng ${get("month")} năm ${get("year")}`;
}

function Row({ label, value }: { label: string; value?: string | null }) {
	if (!value) return null;
	return (
		<div>
			{label}: <span style={bold}>{value}</span>
		</div>
	);
}

function Svg({ svg, size }: { svg: string; size: string }) {
	return (
		<div
			style={{ width: size, height: size, lineHeight: 0 }}
			className="[&>svg]:h-full [&>svg]:w-full"
			// biome-ignore lint/security/noDangerouslySetInnerHtml: SVG do bwip-js sinh cục bộ
			dangerouslySetInnerHTML={{ __html: svg }}
		/>
	);
}

function Signature({ title, name }: { title: string; name?: string }) {
	return (
		<div style={{ ...center, flex: 1 }}>
			<div style={bold}>{title}</div>
			<div style={{ fontStyle: "italic", fontSize: "9.5pt" }}>
				(Ký, ghi rõ họ tên)
			</div>
			<div style={{ height: "18mm" }} />
			<div>{name ?? "\u00a0"}</div>
		</div>
	);
}

export function DeliveryNoteCopy({
	note,
	copy,
	showPrices,
	qr,
	breakAfter,
}: {
	note: DeliveryNote;
	copy: string;
	showPrices: boolean;
	qr: string | null;
	breakAfter?: boolean;
}) {
	const { company, customer, sales_order: so } = note;
	const currency = so?.currency ?? "VND";
	const receiver = customer?.name ?? note.counterparty;
	const cols = showPrices ? 10 : 8;
	return (
		<div
			style={{
				fontFamily: "'Times New Roman', Times, serif",
				fontSize: "10.5pt",
				lineHeight: 1.35,
				color: "#000",
				background: "#fff",
				breakAfter: breakAfter ? "page" : undefined,
			}}
		>
			<div
				style={{
					display: "flex",
					justifyContent: "space-between",
					gap: "12px",
					alignItems: "flex-start",
				}}
			>
				<div style={{ minWidth: 0 }}>
					<div style={{ ...bold, fontSize: "11.5pt" }}>
						{company.name || "\u00a0"}
					</div>
					{company.address && <div>Địa chỉ: {company.address}</div>}
					{company.tax_code && <div>MST: {company.tax_code}</div>}
					{company.phone && <div>Điện thoại: {company.phone}</div>}
				</div>
				<div style={{ ...center, flexShrink: 0 }}>
					<div style={{ fontStyle: "italic", marginBottom: "4px" }}>{copy}</div>
					{qr && (
						<div
							style={{
								display: "flex",
								flexDirection: "column",
								alignItems: "center",
							}}
						>
							<Svg svg={qr} size="24mm" />
							<div style={{ fontSize: "8.5pt", marginTop: "2px" }}>
								Quét mã để xác nhận đã nhận hàng
							</div>
						</div>
					)}
				</div>
			</div>

			<h1
				style={{
					...center,
					fontSize: "15pt",
					fontWeight: 700,
					margin: "8px 0 0",
				}}
			>
				PHIẾU XUẤT KHO
			</h1>
			<div style={{ ...center, fontStyle: "italic" }}>
				(Kiêm phiếu giao hàng)
			</div>
			<div style={center}>{vnDate(note.issued_at)}</div>
			<div style={{ ...center, marginBottom: "8px" }}>
				Số: <span style={bold}>{note.issue_number}</span>
			</div>

			<div
				style={{
					display: "grid",
					gridTemplateColumns: "1fr 1fr",
					columnGap: "16px",
				}}
			>
				<div>
					<Row
						label="Khách hàng"
						value={customer ? `${customer.name} (${customer.code})` : receiver}
					/>
					<Row label="Địa chỉ" value={customer?.address} />
					<Row label="Mã số thuế" value={customer?.tax_code} />
					<Row label="Địa chỉ giao hàng" value={note.ship_address} />
				</div>
				<div>
					<Row
						label="Người nhận"
						value={so?.ship_contact ?? customer?.contact_name}
					/>
					<Row label="Điện thoại" value={so?.ship_phone ?? customer?.phone} />
					<Row label="Đơn bán" value={so?.so_number} />
					<Row label="Số đơn của khách" value={so?.customer_po_no} />
					<Row label="Xuất tại kho" value={note.warehouses.join(", ")} />
				</div>
			</div>
			{note.notes && <div>Ghi chú: {note.notes}</div>}

			<table
				style={{
					width: "100%",
					borderCollapse: "collapse",
					marginTop: "8px",
					fontSize: "9.5pt",
				}}
			>
				<thead>
					<tr>
						<th style={{ ...head, width: "7mm" }}>STT</th>
						<th style={head}>Mã hàng</th>
						<th style={head}>Tên hàng</th>
						<th style={head}>Số lô</th>
						<th style={head}>NSX</th>
						<th style={head}>HSD</th>
						<th style={head}>ĐVT</th>
						<th style={head}>Số lượng</th>
						{showPrices && (
							<>
								<th style={head}>Đơn giá</th>
								<th style={head}>Thành tiền</th>
							</>
						)}
					</tr>
				</thead>
				<tbody>
					{note.lines.map((l, i) => (
						<tr key={l.line_no}>
							<td style={mid}>{i + 1}</td>
							<td style={{ ...cell, whiteSpace: "nowrap" }}>{l.item_code}</td>
							<td style={cell}>{l.item_name}</td>
							<td style={cell}>
								{l.market_lot_code ?? l.lot_code}
								{l.market_lot_code && l.market_lot_code !== l.lot_code && (
									<div style={{ fontSize: "8pt" }}>{l.lot_code}</div>
								)}
							</td>
							<td style={mid}>{formatPartialDate(l.mfg_date)}</td>
							<td style={mid}>{formatPartialDate(l.expiry_date)}</td>
							<td style={mid}>{l.uom_code}</td>
							<td style={num}>{formatNumber(l.qty)}</td>
							{showPrices && (
								<>
									<td style={num}>{formatNumber(l.unit_price)}</td>
									<td style={num}>{formatNumber(l.amount)}</td>
								</>
							)}
						</tr>
					))}
					<tr>
						<td style={{ ...cell, ...bold, textAlign: "right" }} colSpan={7}>
							Cộng
						</td>
						<td style={{ ...num, ...bold }}>{formatNumber(note.total_qty)}</td>
						{showPrices && (
							<>
								<td style={cell} />
								<td style={{ ...num, ...bold }}>
									{formatNumber(note.total_amount)}
								</td>
							</>
						)}
					</tr>
					{showPrices && (
						<>
							<tr>
								<td style={{ ...cell, textAlign: "right" }} colSpan={cols - 1}>
									Thuế GTGT
								</td>
								<td style={num}>{formatNumber(note.total_vat_amount)}</td>
							</tr>
							<tr>
								<td
									style={{ ...cell, ...bold, textAlign: "right" }}
									colSpan={cols - 1}
								>
									Tổng cộng ({currency})
								</td>
								<td style={{ ...num, ...bold }}>
									{formatNumber(note.total_with_vat)}
								</td>
							</tr>
						</>
					)}
				</tbody>
			</table>
			{showPrices && (
				<div style={{ marginTop: "4px" }}>
					Số tiền bằng chữ:{" "}
					<span style={{ fontStyle: "italic" }}>
						{amountInWords(note.total_with_vat, currency)}
					</span>
				</div>
			)}

			<div
				style={{
					display: "flex",
					gap: "8px",
					marginTop: "14px",
					breakInside: "avoid",
				}}
			>
				<Signature title="Người lập phiếu" name={note.created_by} />
				<Signature title="Thủ kho" />
				<Signature title="Người giao hàng" />
				<Signature title="Người nhận hàng" />
			</div>
		</div>
	);
}

export function DeliveryNoteSheets({
	note,
	showPrices,
	qr,
}: {
	note: DeliveryNote;
	showPrices: boolean;
	qr: string | null;
}) {
	return (
		<>
			{DELIVERY_COPIES.map((copy, i) => (
				<DeliveryNoteCopy
					key={copy}
					note={note}
					copy={copy}
					showPrices={showPrices}
					qr={qr}
					breakAfter={i < DELIVERY_COPIES.length - 1}
				/>
			))}
		</>
	);
}
