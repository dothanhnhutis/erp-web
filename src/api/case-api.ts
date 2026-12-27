import type { FetchAPI } from "./api";
import type { DocStatus, Signature } from "./quality-api";
import type { DocumentEvent, Page, PageQuery, UserRef } from "./types";

export type CaseRecord = {
	id: string;
	doc_number: string;
	title: string;
	revision: number;
	status: DocStatus;
	review_notes: string | null;
	cancel_reason: string | null;
	created_by: UserRef;
	submitted: Signature | null;
	approved: Signature | null;
	cancelled: Signature | null;
	created_at: string;
	updated_at: string;
	[field: string]: unknown;
};

export type CaseDetail = CaseRecord & { events: DocumentEvent[] };

export type CaseContent = Record<string, unknown>;

export type CaseSeverity = "MINOR" | "MAJOR" | "CRITICAL";

export type DocumentCategory =
	| "SOP"
	| "INSTRUCTION"
	| "FORM"
	| "POLICY"
	| "OTHER";

export type DocumentRef = {
	id: string;
	code: string;
	version: number;
	title: string;
};

export type CaseListQuery = Omit<PageQuery, "sort"> & {
	status?: DocStatus;
	severity?: CaseSeverity;
	lot_id?: string;
	order_id?: string;
	item_id?: string;
	customer_id?: string;
	document_id?: string;
	category?: DocumentCategory;
	current?: "true";
};

export class CaseApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: CaseListQuery) {
		return this.http.get<Page<CaseRecord>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<CaseDetail>(`/${id}`);
	}

	create(content: CaseContent) {
		return this.http.post<CaseDetail>("", content);
	}

	update(id: string, revision: number, content: CaseContent) {
		return this.http.put<CaseDetail>(`/${id}`, { revision, content });
	}

	submit(id: string) {
		return this.http.post<CaseDetail>(`/${id}/submit`);
	}

	approve(id: string, revision: number) {
		return this.http.post<CaseDetail>(`/${id}/approve`, { revision });
	}

	reject(id: string, reason: string) {
		return this.http.post<CaseDetail>(`/${id}/reject`, { reason });
	}

	cancel(id: string, reason: string) {
		return this.http.post<CaseDetail>(`/${id}/cancel`, { reason });
	}
}
