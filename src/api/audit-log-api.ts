import type { FetchAPI } from "./api";
import type { DateString, UserRef } from "./types";

export type AuditAction = "INSERT" | "UPDATE" | "DELETE";

export type AuditLog = {
	id: string;
	table_name: string;
	table_label: string;
	record_id: string;
	record_label: string | null;
	action: AuditAction;
	changed_by: UserRef | null;
	is_system: boolean;
	changed_at: string;
	transaction_id: string | null;
	changed_fields: string[];
};

export type AuditData = Record<string, unknown>;

export type AuditLogDetail = AuditLog & {
	old_data: AuditData | null;
	new_data: AuditData | null;
};

export type AuditLogPage = {
	items: AuditLog[];
	next_cursor: string | null;
};

export type AuditTable = { table_name: string; label: string };

export type AuditLogQuery = {
	table_name?: string;
	record_id?: string;
	action?: AuditAction;
	changed_by?: string;
	transaction_id?: string;
	from?: DateString;
	to?: DateString;
	limit?: number;
};

export class AuditLogApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: AuditLogQuery & { cursor?: string }) {
		return this.http.get<AuditLogPage>("", { params: query });
	}

	get(id: string, changed_at: string) {
		return this.http.get<AuditLogDetail>(`/${id}`, { params: { changed_at } });
	}

	tables() {
		return this.http.get<AuditTable[]>("/tables");
	}
}
