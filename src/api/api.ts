export type QueryValue = string | number | boolean | null | undefined | Date;

export type QueryParams = Record<string, QueryValue | QueryValue[]>;

export interface FetchAPIRequestConfig extends Omit<RequestInit, "body"> {
	url?: string;
	baseUrl?: string;
	params?: QueryParams;
	data?: unknown;
	timeout?: number;
	responseType?: "auto" | "json" | "text" | "blob" | "arrayBuffer";
	validateStatus?: (status: number) => boolean;
	skipAuthRefresh?: boolean;
}

export interface FetchAPIResponse<T = unknown> {
	data: T;
	status: number;
	statusText: string;
	headers: Headers;
	config: FetchAPIRequestConfig;
	request: Response;
}

export type RequestInterceptor = (
	config: FetchAPIRequestConfig,
) => FetchAPIRequestConfig | Promise<FetchAPIRequestConfig>;

export type ResponseInterceptor = <T>(
	response: FetchAPIResponse<T>,
) => FetchAPIResponse<T> | Promise<FetchAPIResponse<T>>;

export type ErrorInterceptor = (
	error: FetchAPIError,
	retry: () => Promise<FetchAPIResponse<unknown>>,
) => Promise<FetchAPIResponse<unknown>>;

export class FetchAPIError<T = unknown> extends Error {
	readonly isAPIError = true;
	readonly config: FetchAPIRequestConfig;
	readonly response?: FetchAPIResponse<T>;
	readonly status?: number;

	constructor(
		message: string,
		config: FetchAPIRequestConfig,
		response?: FetchAPIResponse<T>,
		options?: { cause?: unknown },
	) {
		super(message, options);
		this.name = "FetchAPIError";
		this.config = config;
		this.response = response;
		this.status = response?.status;
		Object.setPrototypeOf(this, new.target.prototype);
	}
}

export function isFetchAPIError<T = unknown>(
	err: unknown,
): err is FetchAPIError<T> {
	return err instanceof FetchAPIError;
}

export type ApiErrorBody = { error?: string; code?: string };

export function isStaleError(err: unknown): boolean {
	return (
		isFetchAPIError<ApiErrorBody>(err) &&
		err.status === 409 &&
		err.response?.data?.code === "STALE"
	);
}

export function getRetryAfterSeconds(err: unknown): number | undefined {
	if (!isFetchAPIError(err) || err.status !== 429) return undefined;
	const value = Number(err.response?.headers.get("Retry-After"));
	return Number.isFinite(value) && value > 0 ? Math.ceil(value) : undefined;
}

export function getApiErrorMessage(err: unknown, fallback: string): string {
	if (isFetchAPIError<ApiErrorBody>(err)) {
		const message = err.response?.data?.error;
		if (typeof message === "string" && message) return message;
	}
	return fallback;
}

const ABSOLUTE_URL = /^[a-z][a-z\d+\-.]*:\/\//i;

function joinUrl(baseUrl: string | undefined, url: string): string {
	if (!baseUrl || ABSOLUTE_URL.test(url)) return url;
	if (!url) return baseUrl;
	return `${baseUrl.replace(/\/+$/, "")}/${url.replace(/^\/+/, "")}`;
}

function serializeValue(v: QueryValue): string {
	return v instanceof Date ? v.toISOString() : String(v);
}

function buildQuery(params: FetchAPIRequestConfig["params"]): string {
	if (!params) return "";
	const search = new URLSearchParams();
	for (const [key, value] of Object.entries(params)) {
		const values = Array.isArray(value) ? value : [value];
		for (const v of values) {
			if (v === undefined || v === null) continue;
			search.append(key, serializeValue(v));
		}
	}
	return search.toString();
}

function mergeHeaders(...sources: (HeadersInit | undefined)[]): Headers {
	const result = new Headers();
	for (const src of sources) {
		if (!src) continue;
		new Headers(src).forEach((value, key) => {
			result.set(key, value);
		});
	}
	return result;
}

function isNativeBody(data: unknown): data is BodyInit {
	return (
		typeof data === "string" ||
		(typeof FormData !== "undefined" && data instanceof FormData) ||
		(typeof URLSearchParams !== "undefined" &&
			data instanceof URLSearchParams) ||
		(typeof Blob !== "undefined" && data instanceof Blob) ||
		(typeof ReadableStream !== "undefined" && data instanceof ReadableStream) ||
		data instanceof ArrayBuffer ||
		ArrayBuffer.isView(data)
	);
}

async function parseBody(
	res: Response,
	type: NonNullable<FetchAPIRequestConfig["responseType"]>,
	method: string,
): Promise<unknown> {
	if (
		res.status === 204 ||
		res.status === 205 ||
		res.status === 304 ||
		method === "HEAD"
	) {
		return null;
	}
	switch (type) {
		case "blob":
			return res.blob();
		case "arrayBuffer":
			return res.arrayBuffer();
		case "text":
			return res.text();
		case "json":
		case "auto": {
			const text = await res.text();
			if (!text) return null;
			try {
				return JSON.parse(text);
			} catch (e) {
				if (type === "json") throw e;
				return text;
			}
		}
	}
}

function createSignal(
	userSignal: AbortSignal | null | undefined,
	timeout: number | undefined,
): { signal?: AbortSignal; cleanup: () => void } {
	if (!timeout || timeout <= 0)
		return { signal: userSignal ?? undefined, cleanup: () => {} };

	const controller = new AbortController();
	const timer = setTimeout(
		() =>
			controller.abort(
				new DOMException(`Timeout of ${timeout}ms exceeded`, "TimeoutError"),
			),
		timeout,
	);
	const onAbort = () => controller.abort(userSignal?.reason);
	if (userSignal) {
		if (userSignal.aborted) onAbort();
		else userSignal.addEventListener("abort", onAbort, { once: true });
	}
	return {
		signal: controller.signal,
		cleanup: () => {
			clearTimeout(timer);
			userSignal?.removeEventListener("abort", onAbort);
		},
	};
}

export class FetchAPI {
	defaults: FetchAPIRequestConfig;
	interceptors: {
		request: RequestInterceptor[];
		response: ResponseInterceptor[];
		error: ErrorInterceptor[];
	};

	constructor(defaults: FetchAPIRequestConfig = {}) {
		this.defaults = defaults;
		this.interceptors = { request: [], response: [], error: [] };
	}

	static create(defaults: FetchAPIRequestConfig = {}): FetchAPI {
		return new FetchAPI(defaults);
	}

	async request<T = unknown>(
		config: FetchAPIRequestConfig,
	): Promise<FetchAPIResponse<T>> {
		try {
			return await this.send<T>(config);
		} catch (err) {
			if (!isFetchAPIError(err)) throw err;
			let current: unknown = err;
			for (const interceptor of this.interceptors.error) {
				if (!isFetchAPIError(current)) break;
				try {
					return (await interceptor(current, () =>
						this.send<unknown>(config),
					)) as FetchAPIResponse<T>;
				} catch (next) {
					current = next;
				}
			}
			throw current;
		}
	}

	private async send<T = unknown>(
		config: FetchAPIRequestConfig,
	): Promise<FetchAPIResponse<T>> {
		let merged: FetchAPIRequestConfig = {
			...this.defaults,
			...config,
			headers: mergeHeaders(this.defaults.headers, config.headers),
			params: { ...this.defaults.params, ...config.params },
		};

		for (const interceptor of this.interceptors.request) {
			merged = await interceptor(merged);
		}

		const {
			url: path = "",
			baseUrl,
			params,
			data,
			timeout,
			responseType = "auto",
			validateStatus = (s: number) => s >= 200 && s < 300,
			signal: userSignal,
			skipAuthRefresh: _skipAuthRefresh,
			...init
		} = merged;

		const method = (init.method ?? "GET").toUpperCase();

		let url = joinUrl(baseUrl, path);
		const query = buildQuery(params);
		if (query) url += (url.includes("?") ? "&" : "?") + query;

		const headers = mergeHeaders(init.headers);
		let body: BodyInit | undefined;

		if (data !== undefined && method !== "GET" && method !== "HEAD") {
			if (isNativeBody(data)) {
				body = data;
				if (typeof FormData !== "undefined" && data instanceof FormData)
					headers.delete("Content-Type");
			} else {
				body = JSON.stringify(data);
				if (!headers.has("Content-Type"))
					headers.set("Content-Type", "application/json");
			}
		}
		if (!headers.has("Accept"))
			headers.set("Accept", "application/json, text/plain, */*");

		const { signal, cleanup } = createSignal(userSignal, timeout);

		let res: Response;
		let parsed: unknown;
		try {
			res = await fetch(url, { ...init, method, headers, body, signal });
			parsed = await parseBody(res, res.ok ? responseType : "auto", method);
		} catch (err) {
			const reason = err instanceof Error ? err.message : String(err);
			throw new FetchAPIError(reason || "Network Error", merged, undefined, {
				cause: err,
			});
		} finally {
			cleanup();
		}

		let response: FetchAPIResponse<T> = {
			data: parsed as T,
			status: res.status,
			statusText: res.statusText,
			headers: res.headers,
			config: merged,
			request: res,
		};

		for (const interceptor of this.interceptors.response) {
			response = await interceptor(response);
		}

		if (!validateStatus(response.status)) {
			throw new FetchAPIError<T>(
				`Request failed with status code ${response.status}${
					response.statusText ? ` (${response.statusText})` : ""
				}`,
				merged,
				response,
			);
		}

		return response;
	}

	get<T = unknown>(url: string, config?: FetchAPIRequestConfig) {
		return this.request<T>({ ...config, url, method: "GET" });
	}

	delete<T = unknown>(url: string, config?: FetchAPIRequestConfig) {
		return this.request<T>({ ...config, url, method: "DELETE" });
	}

	head<T = unknown>(url: string, config?: FetchAPIRequestConfig) {
		return this.request<T>({ ...config, url, method: "HEAD" });
	}

	post<T = unknown>(
		url: string,
		data?: unknown,
		config?: FetchAPIRequestConfig,
	) {
		return this.request<T>({ ...config, url, data, method: "POST" });
	}

	put<T = unknown>(
		url: string,
		data?: unknown,
		config?: FetchAPIRequestConfig,
	) {
		return this.request<T>({ ...config, url, data, method: "PUT" });
	}

	patch<T = unknown>(
		url: string,
		data?: unknown,
		config?: FetchAPIRequestConfig,
	) {
		return this.request<T>({ ...config, url, data, method: "PATCH" });
	}
}
