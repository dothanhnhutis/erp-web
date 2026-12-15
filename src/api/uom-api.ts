import type { FetchAPI } from "./api";
import type { UomDimension } from "./item-api";
import type { Decimal, Page, PageQuery } from "./types";

export type Uom = {
	id: string;
	code: string;
	name: string;
	dimension: UomDimension;
	ratio_to_anchor: Decimal | null;
	is_system: boolean;
	is_active: boolean;
	created_at: string;
	updated_at: string;
};

export type UomListQuery = PageQuery & {
	dimension?: UomDimension;
	is_system?: boolean;
	is_active?: boolean;
};

export type CreateUomInput = {
	code: string;
	name: string;
	dimension: UomDimension;
	ratio_to_anchor?: Decimal;
};

export type UpdateUomInput = {
	code?: string;
	name?: string;
	is_active?: boolean;
};

export class UomApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: UomListQuery) {
		return this.http.get<Page<Uom>>("", { params: query });
	}
	get(id: string) {
		return this.http.get<Uom>(`/${id}`);
	}
	create(input: CreateUomInput) {
		return this.http.post<Uom>("", input);
	}
	update(id: string, input: UpdateUomInput) {
		return this.http.patch<Uom>(`/${id}`, input);
	}
	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}
}
