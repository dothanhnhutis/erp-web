import { createPortal } from "react-dom";
import type {
	Label,
	LabelKind,
	LotStatusLabel,
	PackageLabel,
} from "#/api/lot-api";
import type { LotStatus, StockBin } from "#/api/stock-types";
import { formatDateTime, formatNumber } from "#/lib/format";
import { formatPartialDate } from "#/lib/partial-date";
import type { LabelCodes } from "../barcodes";

/** Khổ nhãn (mm). Chỉnh theo khổ giấy của máy in nhãn thực tế */
export const LABEL_SIZE: Record<LabelKind, { width: number; height: number }> =
	{
		PACKAGE: { width: 100, height: 70 },
		LOT_STATUS: { width: 100, height: 70 },
		BIN: { width: 100, height: 50 },
	};

const statusText: Record<LotStatus, string> = {
	QUARANTINE: "CHỜ QC",
	RELEASED: "ĐẠT",
	REJECTED: "KHÔNG ĐẠT",
};

const statusStyle: Record<LotStatus, React.CSSProperties> = {
	QUARANTINE: { background: "#fde68a", color: "#78350f" },
	RELEASED: { background: "#bbf7d0", color: "#14532d" },
	REJECTED: { background: "#fecaca", color: "#7f1d1d" },
};

/**
 * Trang in nhãn: render vào `#print-root` (ngoài cây React của app) để `@media print`
 * chỉ in nhãn. Mỗi nhãn một trang theo `LABEL_SIZE`, lặp `copies` lần.
 */
export function LabelSheet({
	kind,
	labels,
	copies,
	codes,
}: {
	kind: LabelKind;
	labels: Label[];
	copies: number;
	codes: Map<string, LabelCodes>;
}) {
	const root = getPrintRoot();
	const size = LABEL_SIZE[kind];
	const pages = labels.flatMap((label) =>
		Array.from({ length: copies }, (_, copy) => ({ label, copy })),
	);

	return createPortal(
		<>
			<style>{`@page { size: ${size.width}mm ${size.height}mm; margin: 0; }`}</style>
			{pages.map(({ label, copy }) => {
				const code = codes.get(label.barcode);
				return (
					<div
						key={`${label.print_id}-${copy}`}
						style={{
							width: `${size.width}mm`,
							height: `${size.height}mm`,
							padding: "3mm",
							boxSizing: "border-box",
							overflow: "hidden",
							breakAfter: "page",
							fontFamily: "Arial, Helvetica, sans-serif",
							color: "#000",
							background: "#fff",
							display: "flex",
							flexDirection: "column",
							gap: "1.5mm",
						}}
					>
						{label.package && (
							<PackageLabelBody data={label.package} code={code} />
						)}
						{label.lot_status && (
							<LotStatusLabelBody data={label.lot_status} code={code} />
						)}
						{label.bin && (
							<BinLabelBody
								data={label.bin}
								barcode={label.barcode}
								code={code}
							/>
						)}
					</div>
				);
			})}
		</>,
		root,
	);
}

function getPrintRoot() {
	let root = document.getElementById("print-root");
	if (!root) {
		root = document.createElement("div");
		root.id = "print-root";
		document.body.appendChild(root);
	}
	return root;
}

/** SVG do bwip-js sinh từ chuỗi mã (chữ vẽ bằng path) */
function Svg({ svg, style }: { svg?: string; style: React.CSSProperties }) {
	if (!svg) return null;
	return (
		<div
			style={{ ...style, lineHeight: 0 }}
			className="[&>svg]:h-full [&>svg]:w-full"
			// biome-ignore lint/security/noDangerouslySetInnerHtml: SVG do bwip-js sinh cục bộ
			dangerouslySetInnerHTML={{ __html: svg }}
		/>
	);
}

const small: React.CSSProperties = { fontSize: "8pt", lineHeight: 1.25 };

function PackageLabelBody({
	data,
	code,
}: {
	data: PackageLabel;
	code?: LabelCodes;
}) {
	return (
		<>
			<div style={{ display: "flex", gap: "2.5mm", flex: 1, minHeight: 0 }}>
				<Svg
					svg={code?.qr}
					style={{ width: "26mm", height: "26mm", flexShrink: 0 }}
				/>
				<div style={{ flex: 1, minWidth: 0, ...small }}>
					<div style={{ fontSize: "10pt", fontWeight: 700, lineHeight: 1.2 }}>
						{data.item_name}
					</div>
					<div>{data.item_code}</div>
					<div style={{ marginTop: "1mm" }}>
						Lô: <b>{data.lot_code}</b>
						{data.vendor_lot_code && ` · Lô NCC: ${data.vendor_lot_code}`}
					</div>
					{data.manufacturer && <div>NSX bởi: {data.manufacturer}</div>}
					<div>
						NSX: {formatPartialDate(data.mfg_date)} · HSD:{" "}
						<b>{formatPartialDate(data.expiry_date)}</b>
					</div>
					<div>
						SL:{" "}
						<b>
							{formatNumber(data.qty_base)} {data.base_uom_code}
						</b>{" "}
						· Thùng{" "}
						<b>
							{data.package_index}/{data.package_total}
						</b>
					</div>
					<div>
						{data.source_number && `${data.source_number} · `}
						{formatDateTime(data.received_at)}
					</div>
				</div>
				<div
					style={{
						...statusStyle[data.lot_status],
						alignSelf: "flex-start",
						padding: "0.5mm 1.5mm",
						fontSize: "8pt",
						fontWeight: 700,
						borderRadius: "1mm",
					}}
				>
					{statusText[data.lot_status]}
				</div>
			</div>
			<Svg svg={code?.code128} style={{ height: "14mm", width: "100%" }} />
		</>
	);
}

function LotStatusLabelBody({
	data,
	code,
}: {
	data: LotStatusLabel;
	code?: LabelCodes;
}) {
	return (
		<>
			<div
				style={{
					...statusStyle[data.status],
					textAlign: "center",
					fontSize: "22pt",
					fontWeight: 800,
					padding: "1mm",
					borderRadius: "1mm",
				}}
			>
				{statusText[data.status]}
			</div>
			<div style={{ display: "flex", gap: "2.5mm", flex: 1, minHeight: 0 }}>
				<Svg
					svg={code?.qr}
					style={{ width: "22mm", height: "22mm", flexShrink: 0 }}
				/>
				<div style={{ flex: 1, minWidth: 0, ...small }}>
					<div style={{ fontSize: "11pt", fontWeight: 700 }}>
						{data.lot_code}
					</div>
					<div style={{ fontWeight: 700 }}>{data.item_name}</div>
					<div>{data.item_code}</div>
					{data.vendor_lot_code && <div>Lô NCC: {data.vendor_lot_code}</div>}
					<div>HSD: {formatPartialDate(data.expiry_date)}</div>
					{data.status_at && (
						<div>
							QC: {data.status_by?.username ?? data.status_by?.email ?? ""} ·{" "}
							{formatDateTime(data.status_at)}
						</div>
					)}
				</div>
			</div>
			<Svg svg={code?.code128} style={{ height: "11mm", width: "100%" }} />
		</>
	);
}

function BinLabelBody({
	data,
	barcode,
	code,
}: {
	data: StockBin;
	barcode: string;
	code?: LabelCodes;
}) {
	return (
		<>
			<div style={{ display: "flex", gap: "3mm", flex: 1, minHeight: 0 }}>
				<Svg
					svg={code?.qr}
					style={{ width: "24mm", height: "24mm", flexShrink: 0 }}
				/>
				<div style={{ flex: 1, minWidth: 0 }}>
					<div style={{ fontSize: "20pt", fontWeight: 800, lineHeight: 1.1 }}>
						{barcode}
					</div>
					<div style={{ fontSize: "10pt", marginTop: "1mm" }}>{data.name}</div>
					<div style={small}>
						{data.location.name} · {data.zone.name}
					</div>
				</div>
			</div>
			<Svg svg={code?.code128} style={{ height: "11mm", width: "100%" }} />
		</>
	);
}
