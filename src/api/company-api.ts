import type { FetchAPI } from "./api";

export type Company = {
	name: string;
	address: string;
	tax_code: string;
	phone: string;
};

export class CompanyApi {
	constructor(private readonly http: FetchAPI) {}

	get() {
		return this.http.get<Company>("");
	}
}
