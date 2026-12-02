// 1. Định nghĩa kiểu dữ liệu lỗi server thường trả về (tùy chỉnh theo backend của bạn)
export interface ErrorResponseData {
	message?: string;
	code?: string;
	errors?: Record<string, string[]>;
	[key: string]: unknown;
}

// 2. Tạo Custom Error để giữ lại status và data từ server
export class ApiError extends Error {
	status: number;
	data: ErrorResponseData | null;

	constructor(status: number, message: string, data: ErrorResponseData | null = null) {
		super(message);
		this.name = "ApiError";
		this.status = status;
		this.data = data;
	}
}

interface FetchOption extends RequestInit {
	base: string;
}

const CONFIG_FETCH_API: FetchOption = {
	base: import.meta.env.VITE_SERVER_URL || "",
	credentials: "include",
	headers: {
		"Content-Type": "application/json",
	},
};

const fetchApi = async <T = unknown>(
	method: string,
	path: string,
	optional?: RequestInit,
): Promise<T> => {
	const cleanBase = CONFIG_FETCH_API.base.replace(/\/+$/, "");
	const cleanPath = (path || "").replace(/^\/+/, "");
	const url = `${cleanBase}/${cleanPath}`;

	const { base, ...defaultOptions } = CONFIG_FETCH_API;

	try {
		const res = await fetch(url, {
			...defaultOptions,
			...optional,
			method,
			headers: {
				...defaultOptions.headers,
				...optional?.headers,
			},
		});

		// Xử lý khi HTTP status nằm ngoài khoảng 200-299 (400, 401, 404, 500...)
		if (!res.ok) {
			let errorData: ErrorResponseData | null = null;
			

			// Cố gắng đọc body JSON lỗi từ server trả về
			try {
				errorData = (await res.json()) as ErrorResponseData;
				console.log(errorData);
			} catch {
				// Bỏ qua nếu server trả về HTML hoặc text rỗng thay vì JSON
			}

			// Xử lý tập trung cho các mã lỗi đặc biệt (ví dụ 401 hết phiên đăng nhập)
			if (res.status === 401) {
				// Ví dụ: Xóa token hoặc chuyển hướng về trang login
				// window.location.href = "/login";
			}

			const errorMessage =
				errorData?.message || `HTTP Error ${res.status}: ${res.statusText}`;

			throw new ApiError(res.status, errorMessage, errorData);
		}

		if (res.status === 204) {
			return undefined as T;
		}

		return (await res.json()) as T;
	} catch (error) {
		// Nếu là lỗi mạng (rớt mạng, sai domain, CORS) thì error không phải là ApiError
		if (!(error instanceof ApiError)) {
			console.error("Network hoặc Fetch error:", error);
		}
		throw error;
	}
};



const api = {
	get: <T>(path: string, optional?: RequestInit) =>
		fetchApi<T>("GET", path, optional),
	post: <T>(path: string, body?: unknown, optional?: RequestInit) =>
		fetchApi<T>("POST", path, {
			...optional,
			body: body ? JSON.stringify(body) : undefined,
		}),
	put: <T>(path: string, body?: unknown, optional?: RequestInit) =>
		fetchApi<T>("PUT", path, {
			...optional,
			body: body ? JSON.stringify(body) : undefined,
		}),
	delete: <T>(path: string, optional?: RequestInit) =>
		fetchApi<T>("DELETE", path, optional),
};

export default api;