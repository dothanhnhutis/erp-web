import { useQuery } from "@tanstack/react-query";
import { PrinterIcon } from "lucide-react";
import type React from "react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { Signature } from "#/api/quality-api";
import type { UserRef } from "#/api/types";
import { Button } from "#/components/ui/button";
import { formatDateTime, userName } from "#/lib/format";
import { getPrintRoot } from "#/lib/print-root";
import { companyQueryOptions } from "../queries";

export const sheetCell: React.CSSProperties = {
	border: "1px solid #000",
	padding: "3px 5px",
	verticalAlign: "top",
	overflowWrap: "anywhere",
	whiteSpace: "pre-line",
};

const head: React.CSSProperties = {
	...sheetCell,
	textAlign: "center",
	verticalAlign: "middle",
	fontWeight: 700,
};

export function PrintSheetButton({
	label = "In",
	children,
}: {
	label?: string;
	children: React.ReactNode;
}) {
	const company = useQuery(companyQueryOptions);
	const [printing, setPrinting] = useState(false);
	useEffect(() => {
		if (!printing) return;
		const done = () => setPrinting(false);
		window.addEventListener("afterprint", done, { once: true });
		const timer = window.setTimeout(() => window.print(), 50);
		return () => {
			window.clearTimeout(timer);
			window.removeEventListener("afterprint", done);
		};
	}, [printing]);
	return (
		<>
			<Button
				variant="outline"
				disabled={company.isPending}
				onClick={() => setPrinting(true)}
			>
				<PrinterIcon />
				{label}
			</Button>
			{printing &&
				createPortal(
					<>
						<style>{"@page { size: A4 portrait; margin: 12mm; }"}</style>
						{children}
					</>,
					getPrintRoot(),
				)}
		</>
	);
}

export type SheetSignature = {
	title: string;
	signature: Signature | null;
};

export const createdSignature = (doc: {
	created_by: UserRef;
	created_at: string;
}): Signature => ({ by: doc.created_by, at: doc.created_at });

export function QualitySheet({
	title,
	number,
	info,
	children,
	signatures,
}: {
	title: string;
	number: string;
	info: [string, React.ReactNode][];
	children: React.ReactNode;
	signatures: SheetSignature[];
}) {
	const { data: company } = useQuery(companyQueryOptions);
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
			{company?.name && (
				<div style={{ marginBottom: "10px" }}>
					<div style={{ fontWeight: 700 }}>{company.name}</div>
					{company.address && <div>Địa chỉ: {company.address}</div>}
				</div>
			)}
			<h1
				style={{
					textAlign: "center",
					fontSize: "15pt",
					fontWeight: 700,
					textTransform: "uppercase",
				}}
			>
				{title}
			</h1>
			<div style={{ textAlign: "center", marginBottom: "10px" }}>
				Số: <b>{number}</b>
			</div>
			<div
				style={{
					display: "grid",
					gridTemplateColumns: "1fr 1fr",
					gap: "2px 16px",
					marginBottom: "10px",
				}}
			>
				{info
					.filter(([, value]) => value !== null && value !== "")
					.map(([label, value]) => (
						<div key={label} style={{ overflowWrap: "anywhere" }}>
							{label}: <b>{value}</b>
						</div>
					))}
			</div>
			{children}
			<div
				style={{
					display: "flex",
					gap: "12px",
					marginTop: "18px",
					breakInside: "avoid",
				}}
			>
				{signatures.map((s) => (
					<div key={s.title} style={{ flex: 1, textAlign: "center" }}>
						<div style={{ fontWeight: 700 }}>{s.title}</div>
						<div style={{ height: "16mm" }} />
						<div>{s.signature ? userName(s.signature.by) : "\u00a0"}</div>
						<div style={{ fontSize: "9pt" }}>
							{s.signature ? formatDateTime(s.signature.at) : "\u00a0"}
						</div>
					</div>
				))}
			</div>
		</div>
	);
}

export function SheetTable({
	columns,
	rows,
}: {
	columns: { label: string; width?: string; align?: "center" | "right" }[];
	rows: { key: string | number; cells: React.ReactNode[] }[];
}) {
	return (
		<table
			style={{
				width: "100%",
				borderCollapse: "collapse",
				marginBottom: "10px",
			}}
		>
			<thead>
				<tr>
					{columns.map((c) => (
						<th key={c.label} style={{ ...head, width: c.width }}>
							{c.label}
						</th>
					))}
				</tr>
			</thead>
			<tbody>
				{rows.map((row) => (
					<tr key={row.key} style={{ breakInside: "avoid" }}>
						{columns.map((c, i) => (
							<td key={c.label} style={{ ...sheetCell, textAlign: c.align }}>
								{row.cells[i]}
							</td>
						))}
					</tr>
				))}
			</tbody>
		</table>
	);
}

export function SheetSection({
	title,
	children,
}: {
	title: string;
	children: React.ReactNode;
}) {
	return (
		<section style={{ marginBottom: "10px" }}>
			<div style={{ fontWeight: 700, marginBottom: "4px" }}>{title}</div>
			{children}
		</section>
	);
}
