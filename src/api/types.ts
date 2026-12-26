export type Pagination = {
	page: number;
	page_size: number;
	total: number;
	total_pages: number;
};

export type Page<T> = {
	items: T[];
	pagination: Pagination;
};

export type PageQuery = {
	page?: number;
	page_size?: number;
	q?: string;
	sort?: string;
};

export type ApiValidationErrorBody = {
	errors: Record<string, string[]>;
};

export type UserRef = {
	id: string;
	username: string | null;
	email: string;
};

export type DocumentAction =
	| "SUBMIT"
	| "REJECT"
	| "APPROVE"
	| "POST"
	| "CONFIRM"
	| "CLOSE"
	| "REOPEN"
	| "OBSOLETE"
	| "CANCEL";

export type DocumentEvent = {
	id: string;
	action: DocumentAction;
	reason: string | null;
	created_by: UserRef;
	created_at: string;
};

export type Decimal = string;

export type DateString = string;

export type Currency = "VND" | "USD";
