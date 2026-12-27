import { Link } from "@tanstack/react-router";
import type { CaseDetail } from "#/api/case-api";
import type { LotRef } from "#/api/quality-api";
import { InfoCard } from "#/components/common/info-list";
import { StatusBadge } from "#/components/common/status-badge";
import { usePermission } from "#/features/auth/permissions";
import {
	createdSignature,
	QualitySheet,
	SheetSection,
} from "#/features/quality/components/quality-sheet";
import { lotStatusMap } from "#/features/stock-docs/constants";
import { type CaseField, fieldsOf, fieldText, isEmpty } from "./fields";
import type { CaseKind } from "./kinds";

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
	return fieldText(def, value);
}

export function CaseView({ kind, doc }: { kind: CaseKind; doc: CaseDetail }) {
	return kind.sections.map((section) => (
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
	));
}

export function CaseSheet({ kind, doc }: { kind: CaseKind; doc: CaseDetail }) {
	const fields = fieldsOf(kind.sections);
	return (
		<QualitySheet
			title={kind.title}
			number={doc.doc_number}
			info={fields
				.filter((f) => f.kind !== "textarea")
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
			<div>
				Trạng thái: <b>{kind.statusMap[doc.status].label}</b>
				{doc.cancel_reason && ` (${doc.cancel_reason})`}
			</div>
		</QualitySheet>
	);
}
