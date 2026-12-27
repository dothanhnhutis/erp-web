import { describe, expect, it } from "vitest";
import {
	caseSchema,
	fieldsOf,
	fieldText,
	missingFields,
	toContent,
	toValues,
} from "./fields";
import { complaintKind, deviationKind } from "./kinds";

const deviation = fieldsOf(deviationKind.sections);
const complaint = fieldsOf(complaintKind.sections);
const field = (name: string) => {
	const found = [...deviation, ...complaint].find((f) => f.name === name);
	if (!found) throw new Error(name);
	return found;
};

describe("biểu mẫu sai lệch và khiếu nại", () => {
	it("đổi qua lại giữa hồ sơ và biểu mẫu", () => {
		const values = toValues(complaint, {
			title: "Kem tách lớp",
			justified: false,
			customer: { id: "c1", code: "KH01", name: "Khách 01" },
			reply: null,
		});
		expect(values.justified).toBe("false");
		expect(values.reply).toBe("");
		const content = toContent(complaint, { ...values, contact: "  " });
		expect(content).toMatchObject({
			title: "Kem tách lớp",
			justified: false,
			recall_needed: null,
			customer_id: "c1",
			lot_id: null,
			contact: null,
		});
	});

	it("lô đã lưu mang theo hàng hoá để hiện trong ô chọn", () => {
		const item = { id: "i1", code: "KEM", name: "Kem" };
		const values = toValues(complaint, {
			item,
			lot: { id: "l1", lot_code: "L1" },
		});
		expect(values.lot).toEqual({ id: "l1", lot_code: "L1", item });
	});

	it("gửi danh sách mã lô của phiếu sai lệch", () => {
		const values = toValues(deviation, { lots: [{ id: "l1" }, { id: "l2" }] });
		expect(toContent(deviation, values)).toMatchObject({
			lot_ids: ["l1", "l2"],
			order_id: null,
		});
	});

	it("báo thiếu ô bắt buộc và ngày sau hôm nay", () => {
		const errors = (values: Record<string, unknown>) =>
			caseSchema(deviation)
				.safeParse({ ...toValues(deviation), ...values })
				.error?.issues.map((i) => i.path[0]) ?? [];
		expect(errors({})).toEqual(
			deviation.filter((f) => f.required).map((f) => f.name),
		);
		expect(errors({ occurred_on: "2999-01-01" })).toContain("occurred_on");
	});

	it("nêu phần còn thiếu trước khi gửi duyệt", () => {
		expect(
			missingFields(deviation, {
				impact: "Không ảnh hưởng",
				root_cause: "Quên khoá van",
			}),
		).toEqual(["hành động khắc phục", "kết luận xử lý lô"]);
		expect(missingFields(complaint, { justified: false })).not.toContain(
			"khiếu nại đúng",
		);
	});

	it("đọc giá trị thành chữ", () => {
		expect(fieldText(field("severity"), "MAJOR")).toBe("Nặng");
		expect(fieldText(field("justified"), false)).toBe("Không");
		expect(fieldText(field("occurred_on"), "2026-12-05")).toBe("05/12/2026");
		expect(
			fieldText(field("lots"), [{ lot_code: "L1" }, { lot_code: "L2" }]),
		).toBe("L1, L2");
		expect(fieldText(field("item"), { code: "KEM", name: "Kem" })).toBe(
			"KEM — Kem",
		);
		expect(fieldText(field("impact"), null)).toBe("");
	});
});
