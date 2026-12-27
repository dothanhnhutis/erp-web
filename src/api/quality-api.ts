import type { FetchAPI } from "./api";
import type { ReevaluationResult } from "./lot-api";
import type { OperationMode } from "./operation-mode-api";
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
	| "INTERNAL_AUDIT";

export type Signature = { by: UserRef; at: string };

export type QualityFile = {
	id: string;
	notes: string | null;
	file: FileInfo;
};

export type ReleaseCheckKind = "COA" | "TEST_REPORT";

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

export type TestReportStatus = "DRAFT" | "SUBMITTED" | "APPROVED" | "CANCELLED";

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
