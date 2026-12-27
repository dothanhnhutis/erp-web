import { Link } from "@tanstack/react-router";
import type { CaseDetail, CaseRecord, DocumentRef } from "#/api/case-api";
import type { LotRef } from "#/api/quality-api";
import { InfoCard, InfoList } from "#/components/common/info-list";
import { StatusBadge, type StatusMap } from "#/components/common/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { usePermission } from "#/features/auth/permissions";
import {
	createdSignature,
	QualitySheet,
	SheetSection,
	SheetTable,
} from "#/features/quality/components/quality-sheet";
import { lotStatusMap } from "#/features/stock-docs/constants";
import {
	type CaseField,
	type CaseRow,
	fieldsOf,
	fieldText,
	isEmpty,
} from "./fields";
import type { CaseKind } from "./kinds";

const supersededMap: StatusMap<"SUPERSEDED"> = {
	SUPERSEDED: { label: "Đã thay thế", tone: "neutral" },
};

export function CaseStatusBadge({
	kind,
	doc,
}: {
	kind: CaseKind;
	doc: CaseRecord;
}) {
	return doc.superseded_at ? (
		<StatusBadge status="SUPERSEDED" map={supersededMap} />
	) : (
		<StatusBadge status={doc.status} map={kind.statusMap} />
	);
}

const refLink = "font-mono hover:underline";

export function CaseValue({ def, value }: { def: CaseField; value: unknown }) {
	const canViewOrder = usePermission("PRODUCTION_ORDER_VIEW");
	if (isEmpty(value)) return null;
	if (def.map) return <StatusBadge status={String(value)} map={def.map} />;
	if (def.kind === "lots" || def.kind === "lot")
		return (
			<span className="flex flex-col gap-1">
				{([value].flat() as LotRef[]).map((l) => (
					<span key={l.id} className="flex flex-wrap items-center gap-2">
						<Link
							to="/lots/$lotId"
							params={{ lotId: l.id }}
							className={refLink}
						>
							{l.lot_code}
						</Link>
						<StatusBadge status={l.status} map={lotStatusMap} />
					</span>
				))}
			</span>
		);
	if (def.kind === "order" && canViewOrder) {
		const order = value as { id: string; order_number: string };
		return (
			<Link
				to="/production-orders/$orderId"
				params={{ orderId: order.id }}
				className={refLink}
			>
				{order.order_number}
			</Link>
		);
	}
	if (def.kind === "document") {
		const { id } = value as DocumentRef;
		return (
			<Link
				to="/documents/$caseId"
				params={{ caseId: id }}
				className="hover:underline"
			>
				{fieldText(def, value)}
			</Link>
		);
	}
	return fieldText(def, value);
}

export function CaseView({ kind, doc }: { kind: CaseKind; doc: CaseDetail }) {
	return kind.sections.map((section) => {
		const rows = section.fields.find((f) => f.rows);
		if (rows)
			return (
				<CaseRowsCard
					key={section.title}
					title={section.title}
					def={rows}
					rows={doc[rows.name] as CaseRow[]}
				/>
			);
		return (
			<InfoCard
				key={section.title}
				title={section.title}
				items={section.fields.map((def) => ({
					label: def.label,
					value: isEmpty(doc[def.name]) ? null : (
						<CaseValue def={def} value={doc[def.name]} />
					),
					wide: def.kind === "textarea",
				}))}
			/>
		);
	});
}

function CaseRowsCard({
	title,
	def,
	rows,
}: {
	title: string;
	def: CaseField;
	rows: CaseRow[];
}) {
	const [first, ...rest] = def.rows?.fields ?? [];
	return (
		<Card>
			<CardHeader>
				<CardTitle>
					{title} ({rows.length})
				</CardTitle>
			</CardHeader>
			<CardContent className="space-y-3">
				{rows.length === 0 && (
					<p className="text-sm text-muted-foreground">
						Không có {def.rows?.noun} nào.
					</p>
				)}
				{rows.map((row, i) => (
					<div
						// biome-ignore lint/suspicious/noArrayIndexKey: dòng đã chốt, không đổi thứ tự
						key={i}
						className="space-y-3 rounded-2xl border p-3"
					>
						<div className="text-sm font-medium whitespace-pre-line">
							{i + 1}. {fieldText(first, row[first.name])}
						</div>
						<InfoList
							items={rest.map((f) => ({
								label: f.label,
								value: isEmpty(row[f.name]) ? null : (
									<CaseValue def={f} value={row[f.name]} />
								),
							}))}
						/>
					</div>
				))}
			</CardContent>
		</Card>
	);
}

export function CaseSheet({ kind, doc }: { kind: CaseKind; doc: CaseDetail }) {
	const fields = fieldsOf(kind.sections);
	return (
		<QualitySheet
			title={kind.title}
			number={doc.doc_number}
			info={fields
				.filter((f) => f.kind !== "textarea" && !f.rows)
				.map((f) => [f.label, fieldText(f, doc[f.name])])}
			signatures={[
				{ title: "Người lập", signature: createdSignature(doc) },
				{ title: "Người gửi duyệt", signature: doc.submitted },
				{ title: "Người duyệt", signature: doc.approved },
			]}
		>
			{fields
				.filter((f) => f.kind === "textarea" && !isEmpty(doc[f.name]))
				.map((f) => (
					<SheetSection key={f.name} title={f.label}>
						<div style={{ whiteSpace: "pre-line" }}>
							{fieldText(f, doc[f.name])}
						</div>
					</SheetSection>
				))}
			{fields.map(
				(f) => f.rows && <RowsSheet key={f.name} def={f} rows={doc[f.name]} />,
			)}
			<div>
				Trạng thái:{" "}
				<b>
					{doc.superseded_at
						? supersededMap.SUPERSEDED.label
						: kind.statusMap[doc.status].label}
				</b>
				{doc.cancel_reason && ` (${doc.cancel_reason})`}
			</div>
		</QualitySheet>
	);
}

function RowsSheet({ def, rows }: { def: CaseField; rows: unknown }) {
	const list = rows as CaseRow[];
	const fields = def.rows?.fields ?? [];
	if (list.length === 0) return null;
	return (
		<SheetSection title={def.label}>
			<SheetTable
				columns={[
					{ label: "STT", width: "8%", align: "center" },
					...fields.map((f) => ({ label: f.label })),
				]}
				rows={list.map((row, i) => ({
					key: i,
					cells: [i + 1, ...fields.map((f) => fieldText(f, row[f.name]))],
				}))}
			/>
		</SheetSection>
	);
}
