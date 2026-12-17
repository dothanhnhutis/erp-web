import { getFile } from "#/lib/file-export";
import type { FetchAPI } from "./api";
import type {
	DateString,
	Decimal,
	ItemRef,
	PartialDate,
	UserRef,
} from "./stock-types";

export type MaterialNameSource = "COA" | "VENDOR_ITEM" | "ITEM";

export type MaterialReceiptRow = {
	line_no: number;
	receipt: { id: string; gr_number: string };
	received_on: DateString;
	name: string;
	name_source: MaterialNameSource;
	item: ItemRef;
	lot: { id: string; lot_code: string } | null;
	vendor_lot_id: string | null;
	vendor_name: string;
	manufacturer: string | null;
	uom_code: string;
	vendor_lot_code: string | null;
	expiry_date: PartialDate | null;
	qty: Decimal;
	qc_result: "PASSED" | "FAILED" | null;
};

export type ReportSigner = {
	position: number;
	title: string;
	name: string;
};

export type MaterialReceiptReport = {
	month: string;
	rows: MaterialReceiptRow[];
	signers: ReportSigner[];
};

export type ReportSigners = {
	signers: ReportSigner[];
	updated_by: UserRef | null;
	updated_at: string | null;
};

export class MaterialReceiptReportApi {
	constructor(private readonly http: FetchAPI) {}

	get(month: string) {
		return this.http.get<MaterialReceiptReport>("", { params: { month } });
	}

	exportWord(month: string) {
		return getFile(this.http, "/docx", { month });
	}

	exportExcel(month: string) {
		return getFile(this.http, "/xlsx", { month });
	}

	signers() {
		return this.http.get<ReportSigners>("/signers");
	}

	updateSigners(names: string[]) {
		return this.http.put<ReportSigners>("/signers", { names });
	}
}
