import { describe, expect, it } from "vitest";
import type { CaseDetail } from "#/api/case-api";
import {
	caseSchema,
	fieldsOf,
	fieldText,
	inputsOf,
	missingFields,
	newRow,
	toContent,
	toValues,
} from "./fields";
import { complaintKind, deviationKind, missingIn } from "./kinds";
import {
	auditKind,
	documentKind,
	nextVersion,
	trainingKind,
} from "./system-kinds";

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

	it("giữ các dòng của bảng người dự và điểm phát hiện", () => {
		const fields = inputsOf(trainingKind.sections);
		const values = toValues(fields, {
			title: "Vệ sinh tay",
			document: { id: "d1", code: "SOP-01", version: 2, title: "Vệ sinh" },
			attendees: [{ name: "An", department: null, passed: true, notes: null }],
		});
		expect(toContent(fields, values)).toMatchObject({
			document_id: "d1",
			attendees: [{ name: "An", department: null, passed: true, notes: null }],
		});
		const errors = caseSchema(fields)
			.safeParse({ ...values, held_on: "2026-12-01", attendees: [newRow([])] })
			.error?.issues.map((i) => i.path.join("."));
		expect(errors?.[0]).toBe("attendees.0.name");
	});

	it("nêu phần thiếu trong từng dòng, không lặp lại", () => {
		const row = { action: null, responsible: "An", done_on: null };
		expect(
			missingFields(fieldsOf(auditKind.sections), {
				held_on: "2026-12-01",
				auditors: "QC",
				conclusion: "Đạt",
				findings: [row, row],
			}),
		).toEqual([
			"cách khắc phục của từng điểm phát hiện",
			"ngày xong của từng điểm phát hiện",
		]);
	});

	it("tài liệu: số bản không gửi đi, cần file, cho ngày tương lai", () => {
		const doc = {
			code: "SOP-01",
			version: 3,
			category: "SOP",
			title: "Vệ sinh",
			training_required: false,
			effective_on: "2999-01-01",
			review_on: null,
			change_summary: "Mới",
			file_count: 0,
			status: "APPROVED",
		} as unknown as CaseDetail;
		const fields = inputsOf(documentKind.sections);
		const values = toValues(fields, doc);
		expect(caseSchema(fields).safeParse(values).success).toBe(true);
		expect(toContent(fields, values)).not.toHaveProperty("version");
		expect(missingIn(documentKind, doc)).toEqual(["file tài liệu đính kèm"]);
		expect(documentKind.notice?.(doc)).toContain("hiệu lực từ 01/01/2999");
		expect(nextVersion(doc)).not.toHaveProperty("effective_on");
		const ref = { code: "SOP-01", version: 3, title: "Vệ sinh" };
		const document = fieldsOf(trainingKind.sections)[2];
		expect(fieldText(document, ref)).toBe("SOP-01 bản 3 — Vệ sinh");
	});
});
