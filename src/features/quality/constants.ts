import type {
	BatchOrder,
	BatchStep,
	Criterion,
	CriterionKind,
	DocStatus,
	ItemSpec,
	ReleaseCheckKind,
	ReleaseCheckState,
	Signature,
	SpecStatus,
	StepSection,
	TestReportStatus,
	TestResultLine,
} from "#/api/quality-api";
import type { UserRef } from "#/api/types";
import type { SelectOption } from "#/components/common/form-fields";
import type { StatusMap } from "#/components/common/status-badge";
import { dec } from "#/lib/decimal";
import { formatNumber } from "#/lib/format";

export type SpecDisplayStatus = SpecStatus | "SUBMITTED";

export const specStatusMap: StatusMap<SpecDisplayStatus> = {
	DRAFT: { label: "Nháp", tone: "neutral" },
	SUBMITTED: { label: "Chờ duyệt", tone: "warning" },
	ACTIVE: { label: "Đang dùng", tone: "success" },
	OBSOLETE: { label: "Ngưng dùng", tone: "neutral" },
};

export const specDisplayStatus = (
	spec: Pick<ItemSpec, "status" | "submitted">,
): SpecDisplayStatus =>
	spec.status === "DRAFT" && spec.submitted ? "SUBMITTED" : spec.status;

export const TEST_REPORT_STATUSES = [
	"DRAFT",
	"SUBMITTED",
	"APPROVED",
	"CANCELLED",
] as const satisfies readonly TestReportStatus[];

export const reportStatusMap: StatusMap<TestReportStatus> = {
	DRAFT: { label: "Đang nhập kết quả", tone: "neutral" },
	SUBMITTED: { label: "Chờ duyệt", tone: "warning" },
	APPROVED: { label: "Đã duyệt", tone: "success" },
	CANCELLED: { label: "Đã huỷ", tone: "danger" },
};

export const testResultMap: StatusMap<"PASS" | "FAIL"> = {
	PASS: { label: "Đạt", tone: "success" },
	FAIL: { label: "Không đạt", tone: "danger" },
};

export const BATCH_RECORD_STATUSES = [
	"DRAFT",
	"SUBMITTED",
	"APPROVED",
] as const satisfies readonly DocStatus[];

export const batchRecordStatusMap: StatusMap<DocStatus> = {
	...reportStatusMap,
	DRAFT: { label: "Đang ghi", tone: "neutral" },
};

export const STEP_SECTIONS = [
	"CLEARANCE",
	"STEP",
	"IN_PROCESS",
] as const satisfies readonly StepSection[];

export const stepSectionLabels: Record<StepSection, string> = {
	CLEARANCE: "Kiểm tra trước khi sản xuất",
	STEP: "Các bước sản xuất",
	IN_PROCESS: "Kiểm tra trong quá trình",
};

export const stepSectionOptions: SelectOption<StepSection>[] = [
	{ value: "CLEARANCE", label: "Kiểm tra trước" },
	{ value: "STEP", label: "Bước sản xuất" },
	{ value: "IN_PROCESS", label: "Kiểm tra trong quá trình" },
];

export const criterionKindOptions: SelectOption<CriterionKind>[] = [
	{ value: "NUMERIC", label: "Đo được" },
	{ value: "QUALITATIVE", label: "Quan sát" },
];

export const releaseCheckLabels: Record<ReleaseCheckKind, string> = {
	COA: "COA của nhà cung cấp",
	TEST_REPORT: "Phiếu kiểm nghiệm đạt",
	BATCH_RECORD: "Hồ sơ lô đã duyệt",
	DEVIATION: "Phiếu sai lệch đã đóng",
};

export const releaseCheckStateMap: StatusMap<ReleaseCheckState> = {
	OK: { label: "Đủ", tone: "success" },
	MISSING: { label: "Còn thiếu", tone: "warning" },
	FAILED: { label: "Không đạt", tone: "danger" },
	NOT_NEEDED: { label: "Không cần", tone: "neutral" },
};

export function criterionLimit(c: Omit<Criterion, "name" | "method">) {
	if (c.kind === "QUALITATIVE") return c.expected ?? "";
	const unit = c.unit ? ` ${c.unit}` : "";
	if (c.min_value !== null && c.max_value !== null)
		return `${formatNumber(c.min_value)} – ${formatNumber(c.max_value)}${unit}`;
	if (c.min_value !== null) return `≥ ${formatNumber(c.min_value)}${unit}`;
	if (c.max_value !== null) return `≤ ${formatNumber(c.max_value)}${unit}`;
	return "";
}

export function judgeValue(
	c: Pick<Criterion, "min_value" | "max_value">,
	value: string | null,
): boolean | null {
	if (!value) return null;
	if (c.min_value !== null && dec.cmp(value, c.min_value) < 0) return false;
	if (c.max_value !== null && dec.cmp(value, c.max_value) > 0) return false;
	return true;
}

export const observedText = (
	r: Pick<TestResultLine, "kind" | "value" | "unit" | "observed">,
) =>
	r.kind === "NUMERIC"
		? r.value === null
			? ""
			: `${formatNumber(r.value)}${r.unit ? ` ${r.unit}` : ""}`
		: (r.observed ?? "");

export const stepResultText = (s: BatchStep) => {
	const value = observedText(s);
	return s.kind === "NUMERIC" && s.observed
		? `${value} (${s.observed})`
		: value;
};

export const batchYield = (
	o: Pick<BatchOrder, "planned_qty_base" | "produced_qty_base">,
) =>
	o.produced_qty_base === null
		? null
		: formatNumber(
				(
					(Number(o.produced_qty_base) / Number(o.planned_qty_base)) *
					100
				).toFixed(1),
			);

export const isInvolved = (
	me: { id: string } | null | undefined,
	doc: { created_by: UserRef; submitted: Signature | null },
) => !!me && (me.id === doc.created_by.id || me.id === doc.submitted?.by.id);
