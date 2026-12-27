import type { FetchAPI } from "./api";
import type { UserRef } from "./types";

export type OperationMode = "BASIC" | "GMP";

export type GmpReadiness = {
	missing_coa: number;
	expired_in_stock: number;
	expired_in_use: number;
	untested: number;
	sale_blocked: number;
	warehouse_accepted: number;
	items_without_spec: number;
};

export type OperationModeChange = {
	id: string;
	mode: OperationMode;
	reason: string;
	created_by: UserRef;
	created_at: string;
};

export type OperationModeOverview = {
	mode: OperationMode;
	readiness: GmpReadiness;
	history: OperationModeChange[];
};

export class OperationModeApi {
	constructor(private readonly http: FetchAPI) {}

	get() {
		return this.http.get<{ mode: OperationMode }>("");
	}

	overview() {
		return this.http.get<OperationModeOverview>("/overview");
	}

	change(mode: OperationMode, reason: string) {
		return this.http.put<{ mode: OperationMode }>("", { mode, reason });
	}
}
