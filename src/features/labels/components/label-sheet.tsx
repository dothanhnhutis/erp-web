import type React from "react";
import { createPortal } from "react-dom";
import type { Label, LotStatusLabel, PackageLabel } from "#/api/lot-api";
import type { StockBin } from "#/api/stock-types";
import { formatDate, formatNumber } from "#/lib/format";
import { formatPartialDate } from "#/lib/partial-date";
import type { LabelCodes } from "../barcodes";
import type { LabelLayout } from "../layouts";

// Nhãn không in trạng thái QC: mã trên nhãn (mã thùng / mã lô / đường dẫn vị trí) không đổi
// theo trạng thái → quét QR để tra trạng thái mới nhất, khỏi in lại nhãn khi QC đổi.

/**
 * Kích thước các phần của nhãn (mm / pt) theo ô và mức chi tiết. Bố cục: dòng 1 là Code128 (rộng
 * hết nhãn, có chữ bên dưới), dòng 2 là QR cỡ vừa + thông tin.
 */
function metrics(layout: LabelLayout) {
	const { width, height } = layout.cell;
	const d = layout.density;
	const short = height <= 40;
	const pad = d === "lg" ? 3 : d === "sm" ? 1.5 : short ? 2 : 2.5;
	/** Chiều cao dòng Code128 (không in chữ dưới vạch: mã đã có trong phần thông tin) */
	const barcode = d === "lg" ? 14 : d === "sm" ? 7 : short ? 8 : 10;
	/** Khoảng cách giữa 2 dòng */
	const gap = d === "sm" ? 0.8 : 1.5;
	const qrCap = d === "lg" ? 22 : d === "sm" ? 14 : short ? 14 : 18;
	const qr = Math.min(height - 2 * pad - barcode - gap, width * 0.3, qrCap);
	const font =
		d === "lg"
			? { title: 10, body: 8 }
			: d === "sm"
				? { title: 6.5, body: 5.5 }
				: short
					? { title: 7.5, body: 6 }
					: { title: 8.5, body: 6.5 };
	const qrGap = d === "sm" ? 1.5 : 2;
	/** Bề ngang phần chữ bên phải QR (mm) */
	const textWidth = width - 2 * pad - qr - qrGap;
	return {
		pad,
		barcode,
		gap,
		qr,
		qrGap,
		font,
		textWidth,
		density: d,
	};
}

type Metrics = ReturnType<typeof metrics>;

type Placement = {
	layout: LabelLayout;
	labels: Label[];
	copies: number;
	/** Ô bắt đầu (1 = ô đầu tiên) trên tờ decal */
	startAt?: number;
};

/**
 * Chia nhãn thành các trang: tờ decal xếp theo lưới, bỏ trống `startAt - 1` ô đầu (tờ đã dùng
 * dở); cuộn mỗi nhãn một trang. Mỗi nhãn lặp `copies` lần. `null` = ô trống.
 */
export function paginateLabels({
	layout,
	labels,
	copies,
	startAt = 1,
}: Placement): (Label | null)[][] {
	const perPage = layout.cols * layout.rows;
	const items: (Label | null)[] = [
		...Array.from({ length: Math.max(0, startAt - 1) }, () => null),
		...labels.flatMap((label) => Array.from({ length: copies }, () => label)),
	];
	const pages: (Label | null)[][] = [];
	for (let i = 0; i < items.length; i += perPage)
		pages.push(items.slice(i, i + perPage));
	return pages;
}

/**
 * Một trang nhãn đúng kích thước thật (mm). `outline`: viền đứt quanh từng ô (chỉ dùng khi xem
 * trước trên màn hình).
 */
export function LabelPage({
	layout,
	cells,
	codes,
	outline,
}: {
	layout: LabelLayout;
	cells: (Label | null)[];
	codes: Map<string, LabelCodes>;
	outline?: boolean;
}) {
	const m = metrics(layout);
	const perPage = layout.cols * layout.rows;
	// Xem trước: vẽ đủ ô của tờ để thấy chỗ trống
	const all = outline
		? [...cells, ...Array.from({ length: perPage - cells.length }, () => null)]
		: cells;
	const cellOutline: React.CSSProperties | undefined = outline
		? { outline: "1px dashed #c4c4c4", outlineOffset: "-0.5px" }
		: undefined;
	return (
		<div
			style={{
				width: `${layout.page.width}mm`,
				height: `${layout.page.height}mm`,
				boxSizing: "border-box",
				paddingTop: `${layout.offset.top}mm`,
				paddingLeft: `${layout.offset.left}mm`,
				display: "grid",
				gridTemplateColumns: `repeat(${layout.cols}, ${layout.cell.width}mm)`,
				gridAutoRows: `${layout.cell.height}mm`,
				alignContent: "start",
				overflow: "hidden",
				breakAfter: "page",
				background: "#fff",
			}}
		>
			{all.map((label, i) =>
				label ? (
					<LabelCell
						// biome-ignore lint/suspicious/noArrayIndexKey: ô trong trang in tĩnh
						key={i}
						label={label}
						code={codes.get(label.barcode)}
						m={m}
						style={cellOutline}
					/>
				) : (
					// biome-ignore lint/suspicious/noArrayIndexKey: ô trống tĩnh
					<div key={i} style={cellOutline} />
				),
			)}
		</div>
	);
}

/**
 * Trang in nhãn: render vào `#print-root` (ngoài cây React của app) để `@media print` chỉ in
 * nhãn.
 */
export function LabelSheet({
	codes,
	...placement
}: Placement & { codes: Map<string, LabelCodes> }) {
	const { layout } = placement;
	return createPortal(
		<>
			<style>{`@page { size: ${layout.page.width}mm ${layout.page.height}mm; margin: 0; }`}</style>
			{paginateLabels(placement).map((cells, p) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: trang in tĩnh
				<LabelPage key={p} layout={layout} cells={cells} codes={codes} />
			))}
		</>,
		getPrintRoot(),
	);
}

function LabelCell({
	label,
	code,
	m,
	style,
}: {
	label: Label;
	code?: LabelCodes;
	m: Metrics;
	style?: React.CSSProperties;
}) {
	return (
		<div
			style={{
				...style,
				padding: `${m.pad}mm`,
				boxSizing: "border-box",
				overflow: "hidden",
				fontFamily: "Arial, Helvetica, sans-serif",
				fontSize: `${m.font.body}pt`,
				lineHeight: 1.25,
				color: "#000",
				background: "#fff",
				display: "flex",
				flexDirection: "column",
				gap: `${m.gap}mm`,
			}}
		>
			{/* Dòng 1: mã vạch Code128 (vạch giãn ngang, chừa lề yên tĩnh 2 bên) */}
			<Svg
				svg={code?.code128}
				style={{
					height: `${m.barcode}mm`,
					width: "90%",
					alignSelf: "center",
					flexShrink: 0,
				}}
			/>
			{/* Dòng 2: QR + thông tin */}
			<div
				style={{
					display: "flex",
					gap: `${m.qrGap}mm`,
					flex: 1,
					minHeight: 0,
				}}
			>
				<Svg
					svg={code?.qr}
					style={{
						width: `${m.qr}mm`,
						height: `${m.qr}mm`,
						flexShrink: 0,
					}}
				/>
				<div style={{ flex: 1, minWidth: 0, overflow: "hidden" }}>
					{label.package && <PackageText data={label.package} m={m} />}
					{label.lot_status && <LotText data={label.lot_status} m={m} />}
					{label.bin && (
						<BinText data={label.bin} barcode={label.barcode} m={m} />
					)}
				</div>
			</div>
		</div>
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

/** Tên hàng: tối đa 2 dòng, cắt phần thừa */
function Title({ children, m }: { children: React.ReactNode; m: Metrics }) {
	return (
		<div
			style={{
				fontSize: `${m.font.title}pt`,
				fontWeight: 700,
				lineHeight: 1.15,
				display: "-webkit-box",
				WebkitLineClamp: 2,
				WebkitBoxOrient: "vertical",
				overflow: "hidden",
			}}
		>
			{children}
		</div>
	);
}

const mono: React.CSSProperties = {
	fontFamily: "ui-monospace, Consolas, monospace",
};

function PackageText({ data, m }: { data: PackageLabel; m: Metrics }) {
	const qty = `${formatNumber(data.qty_base)} ${data.base_uom_code}`;
	const pkg = `${data.package_index}/${data.package_total}`;
	if (m.density === "sm")
		return (
			<>
				<Title m={m}>{data.item_name}</Title>
				<div>
					Lô <b>{data.lot_code}</b> · {data.package_index}/{data.package_total}
				</div>
				<div>HSD {formatPartialDate(data.expiry_date)}</div>
			</>
		);
	return (
		<>
			<Title m={m}>{data.item_name}</Title>
			<div>
				{data.item_code} · Lô <b>{data.lot_code}</b>
			</div>
			{data.market_lot_code && (
				<div>
					Lô TT: <b>{data.market_lot_code}</b>
				</div>
			)}
			{data.vendor_lot_code && <div>Lô NCC: {data.vendor_lot_code}</div>}
			{m.density === "lg" && data.manufacturer && (
				<div>Nhà SX: {data.manufacturer}</div>
			)}
			<div>
				{m.density === "lg" && `NSX ${formatPartialDate(data.mfg_date)} · `}
				HSD <b>{formatPartialDate(data.expiry_date)}</b>
			</div>
			<div>
				<b>{qty}</b> · Thùng <b>{pkg}</b>
			</div>
			{m.density === "lg" && (
				<div>
					{data.source_number && `${data.source_number} · `}
					{formatDate(data.received_at)}
				</div>
			)}
		</>
	);
}

/** Nhãn lô (kind `LOT_STATUS` của BE): mã lô + hàng + hạn dùng, không in trạng thái */
function LotText({ data, m }: { data: LotStatusLabel; m: Metrics }) {
	return (
		<>
			<div
				style={{
					...mono,
					fontSize: `${m.font.title + (m.density === "sm" ? 0 : 2)}pt`,
					fontWeight: 800,
				}}
			>
				{data.lot_code}
			</div>
			<Title m={m}>{data.item_name}</Title>
			{m.density !== "sm" && <div>{data.item_code}</div>}
			{m.density !== "sm" && data.market_lot_code && (
				<div>
					Lô TT: <b>{data.market_lot_code}</b>
				</div>
			)}
			{m.density !== "sm" && data.vendor_lot_code && (
				<div>Lô NCC: {data.vendor_lot_code}</div>
			)}
			<div>
				HSD <b>{formatPartialDate(data.expiry_date)}</b>
			</div>
		</>
	);
}

function BinText({
	data,
	barcode,
	m,
}: {
	data: StockBin;
	barcode: string;
	m: Metrics;
}) {
	// Đường dẫn `kho/khu/vị trí` phải nằm trọn một dòng: co chữ theo độ dài
	// (bề ngang ký tự đậm ≈ 0,62em; 1pt = 0,3528mm)
	const fit = m.textWidth / (barcode.length * 0.62 * 0.3528);
	const big = Math.min(
		m.density === "lg" ? 20 : m.density === "sm" ? 9 : 14,
		fit,
	);
	return (
		<>
			<div
				style={{
					fontSize: `${big.toFixed(1)}pt`,
					fontWeight: 800,
					lineHeight: 1.1,
					whiteSpace: "nowrap",
				}}
			>
				{barcode}
			</div>
			<div style={{ fontSize: `${m.font.title}pt`, marginTop: "0.5mm" }}>
				{data.name}
			</div>
			{m.density !== "sm" && (
				<div>
					{data.location.name} · {data.zone.name}
				</div>
			)}
		</>
	);
}
