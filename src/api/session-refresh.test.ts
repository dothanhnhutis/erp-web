import { describe, expect, it, vi } from "vitest";
import { FetchAPIError, type FetchAPIResponse } from "./api";
import { createAuthRefreshInterceptor } from "./session-refresh";

const apiError = (status?: number, skipAuthRefresh = false) =>
	new FetchAPIError(
		`lỗi ${status}`,
		{ skipAuthRefresh },
		status === undefined ? undefined : ({ status } as FetchAPIResponse),
	);

const ok = { status: 200 } as FetchAPIResponse;

function setup(refresh: () => Promise<unknown>) {
	const onExpired = vi.fn();
	const wait = vi.fn(async () => {});
	const retry = vi.fn(async () => ok);
	const intercept = createAuthRefreshInterceptor({ refresh, onExpired, wait });
	return { intercept, onExpired, wait, retry };
}

describe("createAuthRefreshInterceptor", () => {
	it("làm mới được thì gửi lại request", async () => {
		const t = setup(async () => {});
		await expect(t.intercept(apiError(401), t.retry)).resolves.toBe(ok);
		expect(t.onExpired).not.toHaveBeenCalled();
	});

	it("409 do tab khác vừa làm mới: chờ rồi thử lại, không đăng xuất", async () => {
		const refresh = vi
			.fn()
			.mockRejectedValueOnce(apiError(409))
			.mockRejectedValueOnce(apiError(409))
			.mockResolvedValue(undefined);
		const t = setup(refresh);
		await expect(t.intercept(apiError(401), t.retry)).resolves.toBe(ok);
		expect(refresh).toHaveBeenCalledTimes(3);
		expect(t.wait).toHaveBeenCalledTimes(2);
		expect(t.onExpired).not.toHaveBeenCalled();
	});

	it("409 mãi thì dừng và báo lỗi, vẫn không đăng xuất", async () => {
		const conflict = apiError(409);
		const t = setup(() => Promise.reject(conflict));
		await expect(t.intercept(apiError(401), t.retry)).rejects.toBe(conflict);
		expect(t.onExpired).not.toHaveBeenCalled();
		expect(t.retry).not.toHaveBeenCalled();
	});

	it("refresh trả 401: hết phiên", async () => {
		const original = apiError(401);
		const t = setup(() => Promise.reject(apiError(401)));
		await expect(t.intercept(original, t.retry)).rejects.toBe(original);
		expect(t.onExpired).toHaveBeenCalledTimes(1);
	});

	it.each([undefined, 429, 503])(
		"lỗi tạm thời (%s): giữ phiên, ném lỗi của refresh",
		async (status) => {
			const temporary = apiError(status);
			const t = setup(() => Promise.reject(temporary));
			await expect(t.intercept(apiError(401), t.retry)).rejects.toBe(temporary);
			expect(t.onExpired).not.toHaveBeenCalled();
		},
	);

	it("nhiều request 401 cùng lúc chỉ làm mới một lần", async () => {
		const refresh = vi.fn(async () => {});
		const t = setup(refresh);
		await Promise.all([
			t.intercept(apiError(401), t.retry),
			t.intercept(apiError(401), t.retry),
		]);
		expect(refresh).toHaveBeenCalledTimes(1);
		expect(t.retry).toHaveBeenCalledTimes(2);
	});

	it("bỏ qua lỗi khác 401 và request skipAuthRefresh", async () => {
		const refresh = vi.fn(async () => {});
		const t = setup(refresh);
		await expect(t.intercept(apiError(403), t.retry)).rejects.toThrow();
		await expect(t.intercept(apiError(401, true), t.retry)).rejects.toThrow();
		expect(refresh).not.toHaveBeenCalled();
	});
});
