import { describe, expect, it } from "vitest";
import { lineIdsByMaterial } from "./material-picks";

const materials = [{ id: "nuoc" }, { id: "gly" }, { id: "huong" }];
const line = (id: string, material_id: string | null) => ({ id, material_id });

describe("xếp dòng phiếu xuất theo công thức", () => {
	it("đưa hàng thêm sau về đúng chỗ, các lô cùng dòng định mức đứng cạnh nhau", () => {
		expect(
			lineIdsByMaterial(
				[
					line("1", "huong"),
					line("2", "gly"),
					line("3", "nuoc"),
					line("4", "gly"),
				],
				materials,
			),
		).toEqual(["3", "2", "4", "1"]);
	});

	it("dòng ngoài định mức nằm cuối, giữ thứ tự cũ", () => {
		expect(
			lineIdsByMaterial(
				[line("1", null), line("2", "la"), line("3", "nuoc")],
				materials,
			),
		).toEqual(["3", "1", "2"]);
	});
});
