import { describe, expect, it } from "vitest";
import { formatMoney } from "#/lib/format";
import {
	defaultPeriod,
	docDate,
	resolvePeriod,
	statementConclusion,
} from "./statement";

describe("kỳ đối chiếu", () => {
	it("ngày trên biên bản đủ bốn chữ số năm", () => {
		expect(docDate("2026-01-05")).toBe("05/01/2026");
	});

	it("mặc định từ đầu tháng tới hôm nay", () => {
		expect(defaultPeriod("2026-12-21")).toEqual({
			from: "2026-12-01",
			to: "2026-12-21",
		});
	});

	it("chỉ có ngày cuối thì lấy từ đầu tháng của ngày cuối", () => {
		expect(resolvePeriod({}, "2026-12-21")).toEqual({
			from: "2026-12-01",
			to: "2026-12-21",
		});
		expect(resolvePeriod({ to: "2026-10-15" }, "2026-12-21")).toEqual({
			from: "2026-10-01",
			to: "2026-10-15",
		});
		expect(
			resolvePeriod({ from: "2026-01-01", to: "2026-06-30" }, "2026-12-21"),
		).toEqual({ from: "2026-01-01", to: "2026-06-30" });
	});
});

describe("câu kết luận biên bản", () => {
	it("khách còn nợ thì Bên B nợ Bên A, kèm số tiền bằng chữ", () => {
		expect(statementConclusion("1500000", "VND", "2026-12-31")).toBe(
			`Tính đến ngày 31/12/2026, Bên B còn nợ Bên A số tiền ${formatMoney("1500000", "VND")} (bằng chữ: Một triệu năm trăm nghìn đồng).`,
		);
	});

	it("khách trả thừa thì Bên A nợ Bên B, số tiền dương", () => {
		expect(statementConclusion("-250.5", "USD", "2026-12-31")).toBe(
			`Tính đến ngày 31/12/2026, Bên A còn nợ Bên B số tiền ${formatMoney("250.5", "USD")} (bằng chữ: Hai trăm năm mươi đô la Mỹ năm mươi xu).`,
		);
	});

	it("hết nợ thì ghi hai bên không còn công nợ", () => {
		expect(statementConclusion("0.00", "VND", "2026-12-31")).toBe(
			"Tính đến ngày 31/12/2026, hai bên không còn công nợ với nhau.",
		);
	});
});
