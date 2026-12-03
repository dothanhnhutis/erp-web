// Kiểu dùng chung cho mọi API của erp-be.

/** `pagination` trong response danh sách */
export type Pagination = {
	page: number;
	page_size: number;
	total: number;
	total_pages: number;
};

/** Response danh sách có phân trang: `{items, pagination}` */
export type Page<T> = {
	items: T[];
	pagination: Pagination;
};

/**
 * Query chung của API danh sách.
 * - `page`: 1..10000, `page_size`: 1..100 (mặc định 20)
 * - `sort`: `cột[:asc|desc],...` tối đa 3 cột, vd `status,created_at:desc`
 */
export type PageQuery = {
	page?: number;
	page_size?: number;
	q?: string;
	sort?: string;
};

/** Body lỗi validate (422): lỗi theo từng field */
export type ApiValidationErrorBody = {
	errors: Record<string, string[]>;
};

/** Người tham chiếu trong response (người tạo, người duyệt...) */
export type UserRef = {
	id: string;
	username: string | null;
	email: string;
};

/**
 * Số thập phân dạng chuỗi (`"1250000.5"`): BE trả chuỗi để không mất chính xác.
 * Gửi lên cũng nên giữ dạng chuỗi, không cộng trừ bằng `number`.
 */
export type Decimal = string;

/** Ngày `YYYY-MM-DD` */
export type DateString = string;

export type Currency = "VND" | "USD";
