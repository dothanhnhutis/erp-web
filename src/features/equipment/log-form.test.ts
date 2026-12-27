import { describe, expect, it } from "vitest";
import {
	caseSchema,
	toContent,
	toValues,
} from "#/features/quality/cases/fields";
import { equipmentFields, equipmentNotice, equipmentState } from "./constants";
import { asksNextDue, emptyLog, logSchema, toLogInput } from "./log-form";

const log = (v: Partial<ReturnType<typeof emptyLog>>) => ({
	...emptyLog(),
	kind: "CALIBRATION",
	performed_at: "2026-12-20T08:00",
	details: "Kiểm với quả cân chuẩn",
	...v,
});

describe("nhật ký thiết bị", () => {
	it("chỉ gửi hạn lần tới khi hiệu chuẩn hoặc bảo trì đạt", () => {
		expect(asksNextDue(log({}))).toBe(true);
		expect(toLogInput(log({ next_due_on: "2027-12-20" })).next_due_on).toBe(
			"2027-12-20",
		);
		const failed = log({ passed: "false", next_due_on: "2027-12-20" });
		expect(toLogInput(failed)).toMatchObject({
			passed: false,
			next_due_on: null,
		});
		const cleaning = log({
			kind: "CLEANING",
			next_due_on: "2027-01-01",
		});
		expect(toLogInput(cleaning).next_due_on).toBeNull();
	});

	it("báo hạn lần tới không sau ngày làm", () => {
		const paths = (v: unknown) =>
			logSchema.safeParse(v).error?.issues.map((i) => i.path[0]) ?? [];
		expect(paths(log({ next_due_on: "2026-12-20" }))).toEqual(["next_due_on"]);
		expect(paths(log({ details: "  " }))).toEqual(["details"]);
		expect(paths(emptyLog())).toEqual(["kind", "details"]);
	});
});

describe("thiết bị", () => {
	it("gửi chu kỳ dạng số và để trống khi không cần", () => {
		const values = {
			...toValues(equipmentFields),
			code: "CAN-01",
			calibration_days: " 365 ",
			is_active: "true",
		};
		expect(toContent(equipmentFields, values)).toMatchObject({
			code: "CAN-01",
			calibration_days: 365,
			maintenance_days: null,
			is_active: true,
		});
	});

	it("chặn chu kỳ sai", () => {
		const values = {
			...toValues(equipmentFields, {
				code: "A",
				name: "A",
				kind: "ROOM",
				is_active: true,
			}),
		};
		const ok = (days: string) =>
			caseSchema(equipmentFields).safeParse({
				...values,
				maintenance_days: days,
			}).success;
		expect(ok("")).toBe(true);
		expect(ok("90")).toBe(true);
		for (const bad of ["0", "1,5", "4000", "ba"]) expect(ok(bad)).toBe(false);
	});

	it("nêu tình trạng", () => {
		const e = {
			is_active: true,
			faulty: false,
			overdue: true,
			calibration_due_on: "2026-12-01",
			maintenance_due_on: null,
		};
		expect(equipmentState(e)).toBe("OVERDUE");
		expect(equipmentNotice(e, "2026-12-28")).toBe(
			"Quá hạn hiệu chuẩn từ 01/12/2026.",
		);
		expect(equipmentState({ ...e, faulty: true })).toBe("FAULTY");
		expect(equipmentState({ ...e, is_active: false })).toBe("OFF");
		expect(
			equipmentNotice({ ...e, is_active: false }, "2026-12-28"),
		).toBeNull();
		expect(equipmentNotice(e, "2026-12-01")).toBeNull();
	});
});
