import type { FetchAPI } from "./api";
import type { StockDocKind } from "./stock-types";
import type { DateString, UserRef } from "./types";

export type PeriodMonth = string;

export type PeriodStatus = "OPEN" | "CLOSED";

export type PeriodAction = "CLOSE" | "REOPEN";

export type InventoryPeriod = {
	period: PeriodMonth;
	status: PeriodStatus;
	closed_at: string;
	closed_by: UserRef;
	reopened_at: string | null;
	reopened_by: UserRef | null;
	reopen_reason: string | null;
	balance_count: number;
	updated_at: string;
};

export type InventoryPeriodList = {
	latest_closed: PeriodMonth | null;
	next_to_close: PeriodMonth | null;
	current_period: PeriodMonth;
	items: InventoryPeriod[];
};

export type PeriodEvent = {
	id: string;
	action: PeriodAction;
	reason: string | null;
	created_by: UserRef;
	created_at: string;
};

export type CountingCount = {
	id: string;
	count_number: string;
	started_at: string;
};

export type DraftDocument = {
	kind: StockDocKind;
	id: string;
	number: string;
	doc_date: DateString;
};

export type InventoryPeriodDetail = {
	period: PeriodMonth;
	status: PeriodStatus;
	record: InventoryPeriod | null;
	events: PeriodEvent[];
	can_close: boolean;
	close_blocked_reason: string | null;
	can_reopen: boolean;
	counting_counts: CountingCount[];
	draft_documents: DraftDocument[];
	draft_document_count: number;
};

export class InventoryPeriodApi {
	constructor(private readonly http: FetchAPI) {}

	list() {
		return this.http.get<InventoryPeriodList>("");
	}

	get(period: PeriodMonth) {
		return this.http.get<InventoryPeriodDetail>(`/${period}`);
	}

	close(period: PeriodMonth) {
		return this.http.post<InventoryPeriodDetail>(`/${period}/close`);
	}

	reopen(period: PeriodMonth, reason?: string) {
		return this.http.post<InventoryPeriodDetail>(`/${period}/reopen`, {
			reason: reason || null,
		});
	}
}
