import type { FetchAPI } from "./api";
import type { ReevaluationResult } from "./lot-api";
import type { OperationMode } from "./operation-mode-api";
import type {
	ProductionOrderStatus,
	ProductionType,
} from "./production-order-api";
import type {
	DateString,
	DownloadUrl,
	FileInfo,
	ItemRef,
	LotStatus,
	UserRef,
} from "./stock-types";
import type { Decimal, DocumentEvent, Page, PageQuery } from "./types";

export type QualityDoc =
	| "ITEM_SPEC"
	| "LOT_TEST_REPORT"
	| "BATCH_RECORD"
	| "DEVIATION"
	| "COMPLAINT"
	| "EQUIPMENT"
	| "CONTROLLED_DOCUMENT"
	| "INTERNAL_AUDIT"
	| "TRAINING";

export type Signature = { by: UserRef; at: string };

export type QualityFile = {
	id: string;
	notes: string | null;
	file: FileInfo;
};

export type ReleaseCheckKind =
	| "COA"
	| "TEST_REPORT"
	| "BATCH_RECORD"
	| "DEVIATION";

export type ReleaseCheckState = "OK" | "MISSING" | "FAILED" | "NOT_NEEDED";

export type ReleaseCheck = {
	mode: OperationMode;
	blocked: boolean;
	items: { kind: ReleaseCheckKind; state: ReleaseCheckState }[];
};

type QualityPageQuery = Omit<PageQuery, "sort">;

export type SpecStatus = "DRAFT" | "ACTIVE" | "OBSOLETE";

export type CriterionKind = "NUMERIC" | "QUALITATIVE";

export type Criterion = {
	name: string;
	method: string | null;
	kind: CriterionKind;
	min_value: Decimal | null;
	max_value: Decimal | null;
	unit: string | null;
	expected: string | null;
};

export type ItemSpec = {
	id: string;
	item: ItemRef;
	version: number;
	revision: number;
	status: SpecStatus;
	criteria_count: number;
	sampling: string | null;
	notes: string | null;
	review_notes: string | null;
	created_by: UserRef;
	submitted: Signature | null;
	approved: Signature | null;
	obsoleted: Signature | null;
	created_at: string;
	updated_at: string;
};

export type ItemSpecDetail = ItemSpec & {
	criteria: Criterion[];
	events: DocumentEvent[];
};

export type ItemSpecListQuery = QualityPageQuery & {
	item_id?: string;
	status?: SpecStatus;
	submitted?: boolean;
};

export type ItemSpecContent = {
	sampling: string | null;
	notes: string | null;
	criteria: Criterion[];
};

export class ItemSpecApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: ItemSpecListQuery) {
		return this.http.get<Page<ItemSpec>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<ItemSpecDetail>(`/${id}`);
	}

	create(itemId: string, input: ItemSpecContent) {
		return this.http.post<ItemSpecDetail>("", { item_id: itemId, ...input });
	}

	update(id: string, revision: number, input: ItemSpecContent) {
		return this.http.put<ItemSpecDetail>(`/${id}`, { revision, ...input });
	}

	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	copy(id: string) {
		return this.http.post<ItemSpecDetail>(`/${id}/copy`);
	}

	submit(id: string) {
		return this.http.post<ItemSpecDetail>(`/${id}/submit`);
	}

	approve(id: string, revision: number) {
		return this.http.post<ItemSpecDetail>(`/${id}/approve`, { revision });
	}

	reject(id: string, reason: string) {
		return this.http.post<ItemSpecDetail>(`/${id}/reject`, { reason });
	}

	obsolete(id: string, reason: string) {
		return this.http.post<ItemSpecDetail>(`/${id}/obsolete`, { reason });
	}
}

export type DocStatus = "DRAFT" | "SUBMITTED" | "APPROVED" | "CANCELLED";

export type TestReportStatus = DocStatus;

export type LotRef = { id: string; lot_code: string; status: LotStatus };

export type TestReport = {
	id: string;
	report_number: string;
	lot: LotRef;
	item: ItemRef;
	spec_id: string;
	spec_version: number;
	revision: number;
	status: TestReportStatus;
	result: ReevaluationResult | null;
	sampled_on: DateString | null;
	sampled_by: string | null;
	sample_qty: string | null;
	tested_on: DateString | null;
	lab_name: string | null;
	lab_report_no: string | null;
	notes: string | null;
	review_notes: string | null;
	cancel_reason: string | null;
	created_by: UserRef;
	submitted: Signature | null;
	approved: Signature | null;
	cancelled: Signature | null;
	created_at: string;
	updated_at: string;
};

export type TestResultLine = Criterion & {
	line_no: number;
	value: Decimal | null;
	observed: string | null;
	passed: boolean | null;
};

export type TestReportDetail = TestReport & {
	sampling: string | null;
	results: TestResultLine[];
	events: DocumentEvent[];
};

export type TestReportListQuery = QualityPageQuery & {
	lot_id?: string;
	item_id?: string;
	status?: TestReportStatus;
	result?: ReevaluationResult;
};

export type TestReportContent = {
	sampled_on: DateString | null;
	sampled_by: string | null;
	sample_qty: string | null;
	tested_on: DateString | null;
	lab_name: string | null;
	lab_report_no: string | null;
	notes: string | null;
	results: {
		line_no: number;
		value: Decimal | null;
		observed: string | null;
		passed: boolean | null;
	}[];
};

export class TestReportApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: TestReportListQuery) {
		return this.http.get<Page<TestReport>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<TestReportDetail>(`/${id}`);
	}

	create(lotId: string) {
		return this.http.post<TestReportDetail>("", { lot_id: lotId });
	}

	update(id: string, revision: number, input: TestReportContent) {
		return this.http.put<TestReportDetail>(`/${id}`, { revision, ...input });
	}

	submit(id: string) {
		return this.http.post<TestReportDetail>(`/${id}/submit`);
	}

	approve(id: string, revision: number) {
		return this.http.post<TestReportDetail>(`/${id}/approve`, { revision });
	}

	reject(id: string, reason: string) {
		return this.http.post<TestReportDetail>(`/${id}/reject`, { reason });
	}

	cancel(id: string, reason: string) {
		return this.http.post<TestReportDetail>(`/${id}/cancel`, { reason });
	}
}

export type StepSection = "CLEARANCE" | "STEP" | "IN_PROCESS";

export type StepPlan = Criterion & { section: StepSection };

export type StepPlanInput = { section: StepSection; criterion: Criterion };

export type BatchOrder = {
	id: string;
	order_number: string;
	batch_no: string;
	production_type: ProductionType;
	status: ProductionOrderStatus;
	bom_id: string;
	bom_version: number;
	planned_qty_base: Decimal;
	produced_qty_base: Decimal | null;
};

export type BatchRecord = {
	id: string;
	record_number: string;
	order: BatchOrder;
	item: ItemRef;
	revision: number;
	status: DocStatus;
	steps_total: number;
	steps_checked: number;
	steps_failed: number;
	notes: string | null;
	yield_notes: string | null;
	review_notes: string | null;
	created_by: UserRef;
	submitted: Signature | null;
	approved: Signature | null;
	created_at: string;
	updated_at: string;
};

export type BatchStep = StepPlan & {
	id: string;
	line_no: number;
	from_bom: boolean;
	value: Decimal | null;
	observed: string | null;
	passed: boolean | null;
	equipment: string | null;
	started_at: string | null;
	ended_at: string | null;
	done: Signature | null;
	checked: Signature | null;
	correction_reason: string | null;
};

export type BatchMaterial = {
	item: ItemRef;
	lot_id: string;
	lot_code: string;
	vendor_lot_code: string | null;
	qty_base: Decimal;
};

export type BatchRecordDetail = BatchRecord & {
	lots: { id: string; lot_code: string }[];
	steps: BatchStep[];
	materials: BatchMaterial[];
	events: DocumentEvent[];
};

export type BatchRecordListQuery = QualityPageQuery & {
	order_id?: string;
	item_id?: string;
	status?: DocStatus;
};

export type StepResultInput = {
	value: Decimal | null;
	observed: string | null;
	passed: boolean | null;
	equipment: string | null;
	started_at: string | null;
	ended_at: string | null;
	reason: string | null;
};

export type BatchRecordNotes = {
	notes: string | null;
	yield_notes: string | null;
};

export class BatchRecordApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: BatchRecordListQuery) {
		return this.http.get<Page<BatchRecord>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<BatchRecordDetail>(`/${id}`);
	}

	create(orderId: string) {
		return this.http.post<BatchRecordDetail>("", { order_id: orderId });
	}

	update(id: string, revision: number, input: BatchRecordNotes) {
		return this.http.put<BatchRecordDetail>(`/${id}`, { revision, ...input });
	}

	addStep(id: string, step: StepPlanInput) {
		return this.http.post<BatchRecordDetail>(`/${id}/steps`, step);
	}

	removeStep(id: string, stepId: string) {
		return this.http.delete<BatchRecordDetail>(`/${id}/steps/${stepId}`);
	}

	recordStep(id: string, stepId: string, input: StepResultInput) {
		return this.http.put<BatchRecordDetail>(`/${id}/steps/${stepId}`, input);
	}

	checkStep(id: string, stepId: string, doneAt: string) {
		return this.http.post<BatchRecordDetail>(`/${id}/steps/${stepId}/check`, {
			done_at: doneAt,
		});
	}

	submit(id: string) {
		return this.http.post<BatchRecordDetail>(`/${id}/submit`);
	}

	approve(id: string, revision: number) {
		return this.http.post<BatchRecordDetail>(`/${id}/approve`, { revision });
	}

	reject(id: string, reason: string) {
		return this.http.post<BatchRecordDetail>(`/${id}/reject`, { reason });
	}
}

export class QualityFileApi {
	constructor(private readonly http: FetchAPI) {}

	list(doc: QualityDoc, id: string) {
		return this.http.get<QualityFile[]>(`/${doc}/${id}`);
	}

	attach(doc: QualityDoc, id: string, file: File, notes: string | null) {
		const form = new FormData();
		if (notes) form.append("notes", notes);
		form.append("file", file);
		return this.http.post<QualityFile[]>(`/${doc}/${id}`, form);
	}

	download(doc: QualityDoc, id: string, fileId: string) {
		return this.http.get<DownloadUrl>(`/${doc}/${id}/${fileId}`);
	}
}
