import { describe, expect, it } from "vitest";
import { codeKind, thicken, toBox, trackCode } from "./tracking";

const video = { width: 1280, height: 720 };
const box = { width: 400, height: 300 };

describe("toBox", () => {
	it("tâm video nằm giữa khung, hai bên bị cắt đều", () => {
		expect(toBox({ x: 640, y: 360 }, video, box)).toEqual({ x: 200, y: 150 });
		const left = toBox({ x: 0, y: 0 }, video, box);
		expect(left.x).toBeCloseTo(-66.67, 1);
		expect(left.y).toBeCloseTo(0);
	});
});

describe("thicken", () => {
	it("mã vạch chỉ là một vệt mảnh thì nới cho dễ thấy", () => {
		const line = [
			{ x: 0, y: 50 },
			{ x: 100, y: 50 },
			{ x: 100, y: 50 },
			{ x: 0, y: 50 },
		];
		expect(thicken(line, 20)).toEqual([
			{ x: 0, y: 40 },
			{ x: 100, y: 40 },
			{ x: 100, y: 60 },
			{ x: 0, y: 60 },
		]);
	});

	it("mã đủ dày thì giữ nguyên", () => {
		const square = [
			{ x: 0, y: 0 },
			{ x: 80, y: 0 },
			{ x: 80, y: 80 },
			{ x: 0, y: 80 },
		];
		expect(thicken(square, 20)).toBe(square);
	});
});

describe("trackCode", () => {
	const corners = (y: number) => [
		{ x: 540, y },
		{ x: 740, y },
		{ x: 740, y: y + 200 },
		{ x: 540, y: y + 200 },
	];

	it("phân biệt QR với mã vạch", () => {
		expect(codeKind("qr_code")).toBe("qr");
		expect(codeKind("code_128")).toBe("barcode");
	});

	it("nhãn nằm trên mã, sát mép trên thì chuyển xuống dưới", () => {
		const detect = (y: number) =>
			trackCode(
				{ rawValue: "A", format: "qr_code", cornerPoints: corners(y) },
				"A",
				0,
				video,
				box,
			);
		const middle = detect(300);
		expect(middle.key).toBe("qr:A");
		expect(middle.label.y).toBeLessThan(middle.corners[0].y);
		const top = detect(0);
		expect(top.label.y).toBeGreaterThan(top.corners[2].y);
	});
});
