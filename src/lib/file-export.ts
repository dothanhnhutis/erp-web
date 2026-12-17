import type { FetchAPI, FetchAPIResponse, QueryParams } from "#/api/api";

export type FileResponse = FetchAPIResponse<Blob>;

const EXPORT_TIMEOUT_MS = 5 * 60_000;

export const getFile = (
	http: FetchAPI,
	url: string,
	query?: QueryParams,
	timeout = EXPORT_TIMEOUT_MS,
) =>
	http.get<Blob>(url, {
		params: query,
		responseType: "blob",
		timeout,
	});

export function fileNameFrom(disposition: string | null, fallback: string) {
	const encoded = /filename\*=UTF-8''([^;]+)/i.exec(disposition ?? "")?.[1];
	if (encoded) {
		try {
			return decodeURIComponent(encoded);
		} catch {
			return fallback;
		}
	}
	return /filename="([^"]+)"/i.exec(disposition ?? "")?.[1] ?? fallback;
}

export function saveFile({ data, headers }: FileResponse, fallback: string) {
	const url = URL.createObjectURL(data);
	const link = document.createElement("a");
	link.href = url;
	link.download = fileNameFrom(headers.get("Content-Disposition"), fallback);
	document.body.append(link);
	link.click();
	link.remove();
	setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
