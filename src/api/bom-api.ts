import type { RichTextDoc } from "#/components/common/rich-text/schema";
import type { FetchAPI } from "./api";
import type { ProductionType } from "./production-order-api";
import type { StepPlan, StepPlanInput } from "./quality-api";
import type { DateString, Decimal, ItemRef, UserRef } from "./stock-types";
import type { DocumentEvent, Page, PageQuery } from "./types";

export type BomStatus = "DRAFT" | "ACTIVE" | "OBSOLETE";

export type Bom = {
	id: string;
	item: ItemRef;
	production_type: ProductionType;
	version: number;
	revision: number;
	output_qty: Decimal;
	uom_id: string;
	uom_code: string;
	uom_name: string;
	conversion_factor: Decimal;
	output_qty_base: Decimal;
	yield_rate: Decimal;
	status: BomStatus;
	submitted: boolean;
	effective_from: DateString;
	effective_to: DateString | null;
	notes: string | null;
	line_count: number;
	created_by: UserRef;
	submitted_by: UserRef | null;
	submitted_at: string | null;
	approved_by: UserRef | null;
	approved_at: string | null;
	review_notes: string | null;
	obsoleted_by: UserRef | null;
	obsoleted_at: string | null;
	created_at: string;
	updated_at: string;
};

export type BomPhase = {
	id: string;
	seq: number;
	code: string;
};

export type BomLine = {
	id: string;
	line_no: number;
	phase_code: string | null;
	component: ItemRef;
	is_stock_tracked: boolean;
	uom_id: string;
	uom_code: string;
	uom_name: string;
	conversion_factor: Decimal;
	qty: Decimal;
	qty_base: Decimal;
	scrap_rate: Decimal;
	notes: string | null;
};

export type BomPeriod = {
	id: string;
	version: number;
	effective_from: DateString;
	effective_to: DateString | null;
	ends_before: DateString;
};

export type BomDetail = Bom & {
	phases: BomPhase[];
	lines: BomLine[];
	process_doc: RichTextDoc | null;
	supersedes: BomPeriod[];
	events: DocumentEvent[];
};

export type BomListQuery = PageQuery & {
	item_id?: string;
	component_item_id?: string;
	production_type?: ProductionType;
	status?: BomStatus;
	submitted?: boolean;
	effective_on?: DateString;
};

export type BomPhaseInput = {
	code: string;
};

export type BomLineInput = {
	phase_code?: string | null;
	component_item_id: string;
	uom_id?: string;
	qty: Decimal;
	scrap_rate?: Decimal;
	notes?: string | null;
};

export type BomContentInput = {
	phases: BomPhaseInput[];
	lines: BomLineInput[];
	process_doc: RichTextDoc | null;
};

export type CreateBomInput = BomContentInput & {
	item_id: string;
	production_type: ProductionType;
	output_qty: Decimal;
	uom_id?: string;
	yield_rate?: Decimal;
	effective_from: DateString;
	effective_to?: DateString | null;
	notes?: string | null;
};

export type UpdateBomInput = {
	output_qty?: Decimal;
	uom_id?: string;
	yield_rate?: Decimal;
	effective_from?: DateString;
	effective_to?: DateString | null;
	notes?: string;
};

export class BomApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: BomListQuery) {
		return this.http.get<Page<Bom>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<BomDetail>(`/${id}`);
	}

	steps(id: string) {
		return this.http.get<StepPlan[]>(`/${id}/steps`);
	}

	replaceSteps(id: string, revision: number, steps: StepPlanInput[]) {
		return this.http.put<StepPlan[]>(`/${id}/steps`, { revision, steps });
	}

	create(input: CreateBomInput) {
		return this.http.post<BomDetail>("", input);
	}

	update(id: string, revision: number, input: UpdateBomInput) {
		return this.http.patch<BomDetail>(`/${id}`, { revision, ...input });
	}

	replaceContent(id: string, revision: number, input: BomContentInput) {
		return this.http.put<BomDetail>(`/${id}/content`, { revision, ...input });
	}

	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	submit(id: string) {
		return this.http.post<BomDetail>(`/${id}/submit`);
	}

	approve(id: string, revision: number) {
		return this.http.post<BomDetail>(`/${id}/approve`, { revision });
	}

	reject(id: string, reason: string) {
		return this.http.post<BomDetail>(`/${id}/reject`, { reason });
	}

	obsolete(id: string) {
		return this.http.post<BomDetail>(`/${id}/obsolete`);
	}

	copy(id: string, effectiveFrom: DateString) {
		return this.http.post<BomDetail>(`/${id}/copy`, {
			effective_from: effectiveFrom,
		});
	}
}
