import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import type { ProductionOrderDetail } from "#/api/production-order-api";
import type { LotOption } from "#/features/lots/components/lot-combobox";
import { productionOrderKeys } from "#/features/production-orders/queries";
import { notInFormula, notInSalesOrder, orderForScan } from "./scan-check";

const lot = {
	lot_code: "LOT-9",
	item: { id: "b", code: "NL-B", name: "Nguyên liệu B" },
} as LotOption;

const order = (...ids: string[]) =>
	({
		id: "mo",
		order_number: "MO2612-0002",
		materials: ids.map((id) => ({ is_stock_tracked: true, item: { id } })),
	}) as ProductionOrderDetail;

const issue = {
	issue_type: "PRODUCTION" as const,
	production_order: { id: "mo", order_number: "MO2612-0002", batch_no: "M1" },
};

describe("notInFormula", () => {
	it("lô có trong định mức thì cho qua", () => {
		expect(notInFormula(order("a", "b"), lot)).toBeUndefined();
	});

	it("lô ngoài định mức thì báo lô và lệnh", () => {
		expect(notInFormula(order("a"), lot)).toEqual({
			tone: "error",
			title: "Không có trong định mức",
			text: "Lô LOT-9 không thuộc định mức của lệnh MO2612-0002",
		});
	});
});

describe("notInSalesOrder", () => {
	it("báo lô và số đơn", () => {
		expect(notInSalesOrder({ so_number: "SO1" }, lot).text).toBe(
			"Lô LOT-9 không thuộc đơn bán SO1",
		);
	});
});

describe("orderForScan", () => {
	it("đã có lệnh thì dùng luôn", async () => {
		const loaded = order("a");
		expect(await orderForScan(new QueryClient(), issue, loaded, true)).toEqual({
			order: loaded,
		});
	});

	it("chưa có lệnh thì tải, tải lỗi thì chặn", async () => {
		const client = new QueryClient();
		const fetch = vi.spyOn(client, "fetchQuery");
		fetch.mockResolvedValueOnce(order("a"));
		expect((await orderForScan(client, issue, undefined, true)).order?.id).toBe(
			"mo",
		);
		expect(fetch.mock.calls[0]?.[0].queryKey).toEqual(
			productionOrderKeys.detail("mo"),
		);
		fetch.mockRejectedValueOnce(new Error("mất mạng"));
		expect(
			(await orderForScan(client, issue, undefined, true)).problem?.title,
		).toBe("Chưa kiểm tra được định mức");
	});

	it("không có quyền xem lệnh hoặc phiếu loại khác thì để máy chủ kiểm", async () => {
		const client = new QueryClient();
		const fetch = vi.spyOn(client, "fetchQuery");
		expect(await orderForScan(client, issue, undefined, false)).toEqual({});
		expect(
			await orderForScan(
				client,
				{ issue_type: "SALE", production_order: null },
				undefined,
				true,
			),
		).toEqual({});
		expect(fetch).not.toHaveBeenCalled();
	});
});
