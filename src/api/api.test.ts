import { describe, expect, it } from "vitest";
import { FetchAPIError, type FetchAPIResponse, isStaleError } from "./api";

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
