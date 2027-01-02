import type React from "react";
import type { ProductionOrderDetail } from "#/api/production-order-api";
import { RichTextView } from "#/components/common/rich-text/rich-text-view";
import type { LabelCodes } from "#/features/labels/barcodes";
import { formatDate, formatNumber } from "#/lib/format";
import { smallInGrams } from "../progress";

const cell: React.CSSProperties = {
	border: "1px solid #000",
	padding: "4px 6px",
	verticalAlign: "top",
	overflowWrap: "anywhere",
};
const head: React.CSSProperties = {
	...cell,
	textAlign: "center",
	fontWeight: 700,
};
const num: React.CSSProperties = {
	...cell,
	textAlign: "right",
	whiteSpace: "nowrap",
};
const bold: React.CSSProperties = { fontWeight: 700 };

function Svg({
	svg,
	width,
	height,
}: {
	svg: string;
	width: string;
	height: string;
}) {
	return (
		<div
			style={{ width, height, lineHeight: 0 }}
			className="[&>svg]:h-full [&>svg]:w-full"
			// biome-ignore lint/security/noDangerouslySetInnerHtml: SVG do bwip-js sinh cục bộ
			dangerouslySetInnerHTML={{ __html: svg }}
		/>
	);
}

function phasesOf(order: ProductionOrderDetail) {
	const groups = new Map<string | null, ProductionOrderDetail["materials"]>();
	for (const m of order.materials)
		groups.set(m.phase_code, [...(groups.get(m.phase_code) ?? []), m]);
	return [...groups];
}

export function WeighSheet({
	order,
	codes,
	showProcess,
}: {
	order: ProductionOrderDetail;
	codes: LabelCodes | null;
	showProcess: boolean;
}) {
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
			<div style={{ display: "flex", gap: "16px", alignItems: "flex-start" }}>
				<div style={{ flex: 1, minWidth: 0 }}>
					<h1 style={{ fontSize: "16pt", fontWeight: 700, margin: 0 }}>
						PHIẾU CÂN NGUYÊN LIỆU
					</h1>
					<div style={{ ...bold, fontSize: "13pt", marginTop: "6px" }}>
						{order.item.name}
					</div>
					<div>Mã hàng: {order.item.code}</div>
					<div>
						Số lô: <span style={bold}>{order.batch_no}</span>
					</div>
					<div>
						Cỡ mẻ:{" "}
						<span style={bold}>
							{formatNumber(order.planned_qty)} {order.uom_code}
						</span>
					</div>
					<div>
						Kế hoạch: {formatDate(order.planned_start)} –{" "}
						{formatDate(order.planned_end)} · công thức v{order.bom_version}
					</div>
				</div>
				<div
					style={{
						flexShrink: 0,
						display: "flex",
						flexDirection: "column",
						alignItems: "center",
						gap: "4px",
					}}
				>
					{codes && (
						<>
							<Svg svg={codes.qr} width="30mm" height="30mm" />
							<Svg svg={codes.code128} width="58mm" height="12mm" />
						</>
					)}
					<div style={{ ...bold, fontSize: "13pt" }}>{order.order_number}</div>
				</div>
			</div>

			<table
				style={{
					width: "100%",
					borderCollapse: "collapse",
					marginTop: "12px",
				}}
			>
				<thead>
					<tr>
						<th style={{ ...head, width: "13mm" }}>STT</th>
						<th style={{ ...head, width: "32mm" }}>Mã</th>
						<th style={head}>Tên nguyên liệu</th>
						<th style={{ ...head, width: "38mm" }}>Định mức</th>
					</tr>
				</thead>
				{phasesOf(order).map(([code, materials]) => (
					<tbody key={code ?? ""}>
						{code && (
							<tr style={{ breakAfter: "avoid" }}>
								<td
									colSpan={4}
									style={{ ...cell, ...bold, background: "#e5e5e5" }}
								>
									Pha {code}
								</td>
							</tr>
						)}
						{materials.map((m) => {
							const uom = m.item.base_uom_code;
							const grams = smallInGrams(m.required_qty_base, uom);
							return (
								<tr key={m.id} style={{ breakInside: "avoid" }}>
									<td style={{ ...cell, textAlign: "center" }}>{m.line_no}</td>
									<td style={cell}>{m.item.code}</td>
									<td style={cell}>{m.item.name}</td>
									<td style={num}>
										<span style={bold}>
											{formatNumber(m.required_qty_base)} {uom}
										</span>
										{grams && <div>= {formatNumber(grams)} G</div>}
									</td>
								</tr>
							);
						})}
					</tbody>
				))}
			</table>

			{showProcess && order.process_doc && (
				<div style={{ marginTop: "14px" }}>
					<h2 style={{ fontSize: "13pt", fontWeight: 700, margin: "0 0 4px" }}>
						Quy trình sản xuất
					</h2>
					<RichTextView value={order.process_doc} />
				</div>
			)}
		</div>
	);
}
