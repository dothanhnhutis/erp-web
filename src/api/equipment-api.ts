import type { FetchAPI } from "./api";
import type { Signature } from "./quality-api";
import type { DateString, Page, PageQuery, UserRef } from "./types";

export type EquipmentKind =
	| "MACHINE"
	| "INSTRUMENT"
	| "ROOM"
	| "UTILITY"
	| "OTHER";

export type EquipmentLogKind =
	| "CLEANING"
	| "MONITORING"
	| "CALIBRATION"
	| "MAINTENANCE"
	| "REPAIR";

export type EquipmentContent = {
	code: string;
	name: string;
	kind: EquipmentKind;
	location: string | null;
	model: string | null;
	serial_no: string | null;
	limits: string | null;
	calibration_days: number | null;
	maintenance_days: number | null;
	notes: string | null;
	is_active: boolean;
};

export type Equipment = EquipmentContent & {
	id: string;
	revision: number;
	calibration_due_on: DateString | null;
	maintenance_due_on: DateString | null;
	last_cleaned_at: string | null;
	overdue: boolean;
	faulty: boolean;
	created_by: UserRef;
	created_at: string;
	updated_at: string;
};

export type EquipmentLogInput = {
	kind: EquipmentLogKind;
	performed_at: string;
	details: string;
	reading: string | null;
	passed: boolean;
	next_due_on: DateString | null;
};

export type EquipmentLog = EquipmentLogInput & {
	id: string;
	created: Signature;
	checked: Signature | null;
};

export type EquipmentListQuery = Omit<PageQuery, "sort"> & {
	kind?: EquipmentKind;
	is_active?: "true" | "false";
	attention?: "true";
};

export type EquipmentLogListQuery = Pick<PageQuery, "page" | "page_size"> & {
	kind?: EquipmentLogKind;
};

export class EquipmentApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: EquipmentListQuery) {
		return this.http.get<Page<Equipment>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<Equipment>(`/${id}`);
	}

	create(content: EquipmentContent) {
		return this.http.post<Equipment>("", content);
	}

	update(id: string, revision: number, content: EquipmentContent) {
		return this.http.put<Equipment>(`/${id}`, { revision, content });
	}

	logs(id: string, query: EquipmentLogListQuery) {
		return this.http.get<Page<EquipmentLog>>(`/${id}/logs`, { params: query });
	}

	addLog(id: string, input: EquipmentLogInput) {
		return this.http.post<Equipment>(`/${id}/logs`, input);
	}

	checkLog(id: string, logId: string) {
		return this.http.post<Equipment>(`/${id}/logs/${logId}/check`);
	}
}
