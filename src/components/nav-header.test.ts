import { describe, expect, it } from "vitest";
import { breadcrumbsFor } from "./nav-header";

const labels = (path: string) =>
	breadcrumbsFor(path).map((c) => ("label" in c ? c.label : c.type));

describe("breadcrumbsFor", () => {
	it("đặt tên theo menu, nhóm chỉ là chữ", () => {
		expect(breadcrumbsFor("/customer-invoices")).toEqual([
			{ type: "text", label: "Bán hàng" },
			{ type: "link", label: "Hoá đơn bán", url: "/customer-invoices" },
		]);
		expect(labels("/customer-receipts/new")).toEqual([
			"Bán hàng",
			"Phiếu thu",
			"Tạo mới",
		]);
		expect(labels("/production-plans/abc")).toEqual([
			"Sản xuất",
			"Kế hoạch sản xuất",
			"Chi tiết",
		]);
		expect(labels("/item-prices")).toEqual(["Mua hàng", "Giá hàng hoá"]);
		expect(labels("/receivables")).toEqual(["Bán hàng", "Công nợ khách hàng"]);
	});

	it("trang con và trang ngoài menu", () => {
		expect(labels("/items/new")).toEqual(["Danh mục", "Hàng hoá", "Thêm mới"]);
		expect(labels("/lots/x/recall")).toEqual(["Lô & QC", "Lô hàng", "Thu hồi"]);
		expect(labels("/customers/x/statement")).toEqual([
			"Danh mục",
			"Khách hàng",
			"Đối chiếu công nợ",
		]);
		expect(labels("/warehouses/zones")).toEqual([
			"Danh mục",
			"Kho bãi",
			"Khu vực",
		]);
		expect(labels("/inventory-periods/2026-12")).toEqual([
			"Báo cáo kho",
			"Khoá sổ kho",
			"Kỳ 12/2026",
		]);
		expect(labels("/settings/sessions")).toEqual([
			"Cài đặt",
			"Phiên đăng nhập",
		]);
		expect(labels("/settings/appearance")).toEqual(["Cài đặt", "Giao diện"]);
		expect(labels("/dashboard")).toEqual(["Tổng quan"]);
		expect(labels("/notifications")).toEqual(["Thông báo"]);
	});
});
