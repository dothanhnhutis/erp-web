import type React from "react";
import type { CustomerStatement } from "#/api/customer-api";
import { dec } from "#/lib/decimal";
import { formatNumber } from "#/lib/format";
import { docDate, statementConclusion } from "../statement";

const cell: React.CSSProperties = {
	border: "1px solid #000",
	padding: "3px 5px",
	textAlign: "left",
	verticalAlign: "top",
	overflowWrap: "anywhere",
};
const num: React.CSSProperties = {
	...cell,
	textAlign: "right",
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

const amount = (value: string) =>
	dec.isZero(value) ? "" : formatNumber(value);

function Party({
	title,
	rows,
}: {
	title: string;
	rows: [string, string | null | undefined][];
}) {
	return (
		<div style={{ marginTop: "6px" }}>
			<div style={bold}>{title}</div>
			{rows
				.filter(([, value]) => !!value)
				.map(([label, value]) => (
					<div key={label} style={{ paddingLeft: "12px" }}>
						{label}: {value}
					</div>
				))}
		</div>
	);
}

export function StatementSheet({
	statement,
}: {
	statement: CustomerStatement;
}) {
	const { company, customer, currency } = statement;

	return (
		<div
			style={{
				fontFamily: "'Times New Roman', Times, serif",
				fontSize: "11pt",
				lineHeight: 1.35,
				color: "#000",
				background: "#fff",
			}}
		>
			<div
				style={{
					display: "flex",
					justifyContent: "space-between",
					gap: "16px",
				}}
			>
				<div style={{ ...center, ...bold, maxWidth: "45%" }}>
					{company.name || "\u00a0"}
				</div>
				<div style={center}>
					<div style={bold}>CỘNG HOÀ XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
					<div style={{ ...bold, textDecoration: "underline" }}>
						Độc lập - Tự do - Hạnh phúc
					</div>
				</div>
			</div>

			<h1
				style={{
					...center,
					fontSize: "15pt",
					fontWeight: 700,
					margin: "18px 0 2px",
				}}
			>
				BIÊN BẢN ĐỐI CHIẾU CÔNG NỢ
			</h1>
			<p style={{ ...center, fontStyle: "italic", margin: 0 }}>
				Từ ngày {docDate(statement.from)} đến ngày {docDate(statement.to)}
			</p>
			<p style={{ ...center, margin: "0 0 8px" }}>Loại tiền: {currency}</p>

			<Party
				title={`Bên A (bên bán): ${company.name}`}
				rows={[
					["Địa chỉ", company.address],
					["Mã số thuế", company.tax_code],
					["Điện thoại", company.phone],
				]}
			/>
			<Party
				title={`Bên B (bên mua): ${customer.name}`}
				rows={[
					["Mã khách hàng", customer.code],
					["Địa chỉ", customer.address],
					["Mã số thuế", customer.tax_code],
					["Điện thoại", customer.phone],
					["Người liên hệ", customer.contact_name],
				]}
			/>

			<p style={{ margin: "10px 0 6px" }}>
				Hai bên cùng đối chiếu công nợ phát sinh trong kỳ như sau:
			</p>

			<table
				style={{
					width: "100%",
					borderCollapse: "collapse",
					fontSize: "10pt",
				}}
			>
				<thead style={{ display: "table-header-group" }}>
					<tr>
						<th style={{ ...head, width: "17mm" }}>Ngày</th>
						<th style={{ ...head, width: "25mm" }}>Số chứng từ</th>
						<th style={{ ...head, width: "25mm" }}>Số hoá đơn</th>
						<th style={head}>Diễn giải</th>
						<th style={{ ...head, width: "24mm" }}>Phát sinh nợ</th>
						<th style={{ ...head, width: "24mm" }}>Phát sinh có</th>
						<th style={{ ...head, width: "25mm" }}>Số dư</th>
					</tr>
				</thead>
				<tbody>
					<tr style={{ breakInside: "avoid" }}>
						<td style={{ ...cell, ...bold }} colSpan={6}>
							Số dư đầu kỳ
						</td>
						<td style={{ ...num, ...bold }}>
							{formatNumber(statement.opening_balance)}
						</td>
					</tr>
					{statement.entries.map((e) => (
						<tr
							key={`${e.doc_kind}-${e.doc_id}`}
							style={{ breakInside: "avoid" }}
						>
							<td style={{ ...cell, whiteSpace: "nowrap" }}>
								{docDate(e.date)}
							</td>
							<td style={cell}>{e.doc_number}</td>
							<td style={cell}>{e.reference}</td>
							<td style={cell}>{e.description}</td>
							<td style={num}>{amount(e.debit)}</td>
							<td style={num}>{amount(e.credit)}</td>
							<td style={num}>{formatNumber(e.balance)}</td>
						</tr>
					))}
					{statement.entries.length === 0 && (
						<tr>
							<td
								style={{ ...cell, ...center, fontStyle: "italic" }}
								colSpan={7}
							>
								Không có phát sinh trong kỳ
							</td>
						</tr>
					)}
					<tr style={{ breakInside: "avoid" }}>
						<td style={{ ...cell, ...bold }} colSpan={4}>
							Cộng phát sinh
						</td>
						<td style={{ ...num, ...bold }}>
							{formatNumber(statement.total_debit)}
						</td>
						<td style={{ ...num, ...bold }}>
							{formatNumber(statement.total_credit)}
						</td>
						<td style={cell} />
					</tr>
					<tr style={{ breakInside: "avoid" }}>
						<td style={{ ...cell, ...bold }} colSpan={6}>
							Số dư cuối kỳ
						</td>
						<td style={{ ...num, ...bold }}>
							{formatNumber(statement.closing_balance)}
						</td>
					</tr>
				</tbody>
			</table>
			<p style={{ fontSize: "9pt", fontStyle: "italic", margin: "4px 0 0" }}>
				Số dư dương: Bên B còn nợ Bên A; số dư âm: Bên B trả thừa.
			</p>

			<div style={{ breakInside: "avoid" }}>
				<p style={{ ...bold, margin: "10px 0 4px" }}>
					{statementConclusion(
						statement.closing_balance,
						currency,
						statement.to,
					)}
				</p>
				<p style={{ margin: "0 0 4px" }}>
					Biên bản được lập thành 02 bản, mỗi bên giữ 01 bản có giá trị như
					nhau. Nếu có sai lệch, đề nghị Bên B phản hồi để hai bên cùng đối
					chiếu lại.
				</p>
				<div
					style={{
						display: "flex",
						justifyContent: "space-around",
						marginTop: "16px",
						minHeight: "35mm",
					}}
				>
					{["ĐẠI DIỆN BÊN A", "ĐẠI DIỆN BÊN B"].map((title) => (
						<div key={title} style={center}>
							<div style={bold}>{title}</div>
							<div style={{ fontStyle: "italic", fontSize: "10pt" }}>
								(Ký, ghi rõ họ tên, đóng dấu)
							</div>
						</div>
					))}
				</div>
			</div>
		</div>
	);
}
