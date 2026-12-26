import type React from "react";
import { createPortal } from "react-dom";
import type { Label } from "#/api/lot-api";
import type { StockBin } from "#/api/stock-types";
import { getPrintRoot } from "#/lib/print-root";
import type { LabelCodes } from "../barcodes";
import type { LabelLayout } from "../layouts";
import {
	type StockLabelSpec,
	type StockLabelView,
	separatorLines,
	stockLabelSpec,
	stockLabelView,
} from "../stock-label";

const SEPARATOR = "0.25mm dashed #777";

function metrics(layout: LabelLayout) {
	const { width, height } = layout.cell;
	const d = layout.density;
	const short = height <= 40;
	const pad = d === "lg" ? 3 : d === "sm" ? 1.5 : short ? 2 : 2.5;
	const barcode = d === "lg" ? 14 : d === "sm" ? 7 : short ? 8 : 10;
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
	startAt?: number;
};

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

export function LabelPage({
	layout,
	cells,
	codes,
	separators,
}: {
	layout: LabelLayout;
	cells: (Label | null)[];
	codes: Map<string, LabelCodes>;
	separators: boolean;
}) {
	return (
		<div
			style={{
				position: "relative",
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
			{cells.map((label, i) =>
				label ? (
					<LabelCell
						// biome-ignore lint/suspicious/noArrayIndexKey: ô trong trang in tĩnh
						key={i}
						label={label}
						code={codes.get(label.barcode)}
						layout={layout}
					/>
				) : (
					// biome-ignore lint/suspicious/noArrayIndexKey: ô trống tĩnh
					<div key={i} />
				),
			)}
			{separators &&
				separatorLines(layout, cells).map((line) => (
					<div
						key={line.key}
						style={{
							position: "absolute",
							top: `${line.top}mm`,
							left: `${line.left}mm`,
							...(line.direction === "vertical"
								? { height: `${line.length}mm`, borderLeft: SEPARATOR }
								: { width: `${line.length}mm`, borderTop: SEPARATOR }),
						}}
					/>
				))}
		</div>
	);
}

export function LabelSheet({
	codes,
	separators,
	...placement
}: Placement & { codes: Map<string, LabelCodes>; separators: boolean }) {
	const { layout } = placement;
	return createPortal(
		<>
			<style>{`@page { size: ${layout.page.width}mm ${layout.page.height}mm; margin: 0; }`}</style>
			{paginateLabels(placement).map((cells, p) => (
				<LabelPage
					// biome-ignore lint/suspicious/noArrayIndexKey: trang in tĩnh
					key={p}
					layout={layout}
					cells={cells}
					codes={codes}
					separators={separators}
				/>
			))}
		</>,
		getPrintRoot(),
	);
}

const cellBase: React.CSSProperties = {
	boxSizing: "border-box",
	overflow: "hidden",
	fontFamily: "Arial, Helvetica, sans-serif",
	color: "#000",
	background: "#fff",
	display: "flex",
	flexDirection: "column",
};

const oneLine: React.CSSProperties = {
	whiteSpace: "nowrap",
	overflow: "hidden",
	textOverflow: "ellipsis",
};

const spread: React.CSSProperties = {
	display: "flex",
	justifyContent: "space-between",
	alignItems: "center",
	gap: "1mm",
	whiteSpace: "nowrap",
};

function LabelCell({
	label,
	code,
	layout,
}: {
	label: Label;
	code?: LabelCodes;
	layout: LabelLayout;
}) {
	const view = stockLabelView(label);
	if (view)
		return (
			<StockLabelCell view={view} code={code} spec={stockLabelSpec(layout)} />
		);
	if (label.bin)
		return (
			<BinCell
				data={label.bin}
				barcode={label.barcode}
				code={code}
				m={metrics(layout)}
			/>
		);
	return <div />;
}

function StockLabelCell({
	view,
	code,
	spec,
}: {
	view: StockLabelView;
	code?: LabelCodes;
	spec: StockLabelSpec;
}) {
	const { font, detail } = spec;
	const lots = [
		view.marketLotCode && { name: "Lô TT", value: view.marketLotCode },
		view.vendorLotCode && { name: "Lô NCC", value: view.vendorLotCode },
	].filter((x) => !!x);
	return (
		<div
			style={{
				...cellBase,
				padding: `${spec.padY}mm ${spec.padX}mm`,
				gap: `${spec.gap}mm`,
				fontSize: `${font.body}pt`,
				lineHeight: 1.2,
			}}
		>
			<div
				style={{
					flexShrink: 0,
					fontSize: `${font.title}pt`,
					fontWeight: 700,
					lineHeight: 1.15,
					display: "-webkit-box",
					WebkitLineClamp: 2,
					WebkitBoxOrient: "vertical",
					overflow: "hidden",
				}}
			>
				{view.itemName}
			</div>
			<div style={{ display: "flex", flexShrink: 0, gap: "2mm" }}>
				<Svg
					svg={code?.qr}
					style={{
						width: `${spec.qr}mm`,
						height: `${spec.qr}mm`,
						flexShrink: 0,
					}}
				/>
				<div
					style={{
						flex: 1,
						minWidth: 0,
						height: `${spec.qr}mm`,
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
					}}
				>
					<div style={spread}>
						<span style={{ ...oneLine, minWidth: 0 }}>{view.itemCode}</span>
						<b
							style={{
								flexShrink: 0,
								outline: "0.25mm solid #000",
								outlineOffset: "-0.25mm",
								padding: "0.4mm 0.8mm 0",
							}}
						>
							{view.tag}
						</b>
					</div>
					<div
						style={{ ...oneLine, fontSize: `${font.lot}pt`, fontWeight: 700 }}
					>
						{view.lotCode}
					</div>
					{detail !== "short" && lots.length > 0 && (
						<div style={oneLine}>
							{lots.map((x, i) => (
								<span key={x.name}>
									{i > 0 && " · "}
									{x.name}: <b>{x.value}</b>
								</span>
							))}
						</div>
					)}
					<div style={spread}>
						{detail !== "short" && <span>NSX {view.mfg}</span>}
						<span>
							HSD <b>{view.expiry}</b>
						</span>
					</div>
					{detail === "full" && view.manufacturer && (
						<div style={oneLine}>Nhà SX: {view.manufacturer}</div>
					)}
					<div style={oneLine}>
						SL <b>{view.qty}</b>
					</div>
					{detail === "full" && <div style={oneLine}>{view.source}</div>}
				</div>
			</div>
			<Svg
				svg={code?.code128}
				style={{
					height: `${spec.barcode}mm`,
					width: "96%",
					alignSelf: "center",
					flexShrink: 0,
					marginTop: "auto",
				}}
			/>
		</div>
	);
}

function BinCell({
	data,
	barcode,
	code,
	m,
}: {
	data: StockBin;
	barcode: string;
	code?: LabelCodes;
	m: Metrics;
}) {
	return (
		<div
			style={{
				...cellBase,
				padding: `${m.pad}mm`,
				gap: `${m.gap}mm`,
				fontSize: `${m.font.body}pt`,
				lineHeight: 1.25,
			}}
		>
			<Svg
				svg={code?.code128}
				style={{
					height: `${m.barcode}mm`,
					width: "90%",
					alignSelf: "center",
					flexShrink: 0,
				}}
			/>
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
					<BinText data={data} barcode={barcode} m={m} />
				</div>
			</div>
		</div>
	);
}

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

function BinText({
	data,
	barcode,
	m,
}: {
	data: StockBin;
	barcode: string;
	m: Metrics;
}) {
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
