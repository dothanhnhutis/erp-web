import { afterEach, describe, expect, it, vi } from "vitest";
import {
	FetchAPI,
	FetchAPIError,
	type FetchAPIResponse,
	getApiErrorMessage,
	isStaleError,
} from "./api";

function failure(status: number, data: unknown) {
	return new FetchAPIError("lỗi", {}, {
		status,
		data,
	} as FetchAPIResponse<unknown>);
}

describe("isStaleError", () => {
	it("chỉ nhận 409 có mã STALE", () => {
		expect(isStaleError(failure(409, { error: "x", code: "STALE" }))).toBe(
			true,
		);
		expect(isStaleError(failure(409, { error: "x" }))).toBe(false);
		expect(isStaleError(failure(422, { code: "STALE" }))).toBe(false);
		expect(isStaleError(new Error("x"))).toBe(false);
	});
});

describe("tải file", () => {
	afterEach(() => vi.unstubAllGlobals());

	it("thành công thì trả Blob, lỗi thì vẫn đọc được thông báo", async () => {
		const http = FetchAPI.create({ baseUrl: "http://api.test" });
		vi.stubGlobal("fetch", async () => new Response("PK"));
		const ok = await http.get<Blob>("/export", { responseType: "blob" });
		expect(await ok.data.text()).toBe("PK");

		vi.stubGlobal(
			"fetch",
			async () =>
				new Response(JSON.stringify({ error: "hãy thu hẹp bộ lọc" }), {
					status: 422,
				}),
		);
		const error = await http
			.get("/export", { responseType: "blob" })
			.catch((e: unknown) => e);
		expect(getApiErrorMessage(error, "x")).toBe("hãy thu hẹp bộ lọc");
	});
});
