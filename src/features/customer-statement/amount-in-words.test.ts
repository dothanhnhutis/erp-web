import { describe, expect, it } from "vitest";
import { amountInWords, numberToWords } from "./amount-in-words";

describe("đọc số bằng chữ", () => {
	it("đọc số một và hai chữ số", () => {
		expect(numberToWords(0)).toBe("không");
		expect(numberToWords(5)).toBe("năm");
		expect(numberToWords(10)).toBe("mười");
		expect(numberToWords(11)).toBe("mười một");
		expect(numberToWords(14)).toBe("mười bốn");
		expect(numberToWords(15)).toBe("mười lăm");
		expect(numberToWords(20)).toBe("hai mươi");
		expect(numberToWords(21)).toBe("hai mươi mốt");
		expect(numberToWords(24)).toBe("hai mươi tư");
		expect(numberToWords(25)).toBe("hai mươi lăm");
		expect(numberToWords(99)).toBe("chín mươi chín");
	});

	it("đọc hàng trăm có linh", () => {
		expect(numberToWords(100)).toBe("một trăm");
		expect(numberToWords(101)).toBe("một trăm linh một");
		expect(numberToWords(105)).toBe("một trăm linh năm");
		expect(numberToWords(110)).toBe("một trăm mười");
		expect(numberToWords(115)).toBe("một trăm mười lăm");
		expect(numberToWords(321)).toBe("ba trăm hai mươi mốt");
	});

	it("đọc nhóm giữa đủ không trăm", () => {
		expect(numberToWords(1000)).toBe("một nghìn");
		expect(numberToWords(1001)).toBe("một nghìn không trăm linh một");
		expect(numberToWords(1050)).toBe("một nghìn không trăm năm mươi");
		expect(numberToWords(15_000)).toBe("mười lăm nghìn");
		expect(numberToWords(1_000_005)).toBe("một triệu không trăm linh năm");
		expect(numberToWords(1_005_000)).toBe(
			"một triệu không trăm linh năm nghìn",
		);
		expect(numberToWords(12_345_678)).toBe(
			"mười hai triệu ba trăm bốn mươi lăm nghìn sáu trăm bảy mươi tám",
		);
	});

	it("đọc tỷ và nghìn tỷ", () => {
		expect(numberToWords(1_000_000_000)).toBe("một tỷ");
		expect(numberToWords(2_000_000_005)).toBe("hai tỷ không trăm linh năm");
		expect(numberToWords("1002000000000")).toBe(
			"một nghìn không trăm linh hai tỷ",
		);
		expect(numberToWords("9999999999999")).toBe(
			"chín nghìn chín trăm chín mươi chín tỷ chín trăm chín mươi chín triệu chín trăm chín mươi chín nghìn chín trăm chín mươi chín",
		);
	});

	it("bỏ dấu và phần thập phân khi đọc số nguyên", () => {
		expect(numberToWords("-1500.75")).toBe("một nghìn năm trăm");
	});
});

describe("đọc số tiền bằng chữ", () => {
	it("viết hoa chữ đầu, thêm đơn vị tiền", () => {
		expect(amountInWords("0")).toBe("Không đồng");
		expect(amountInWords("1250000")).toBe(
			"Một triệu hai trăm năm mươi nghìn đồng",
		);
		expect(amountInWords("-35000000.00")).toBe("Ba mươi lăm triệu đồng");
	});

	it("làm tròn tiền đồng, đọc xu cho USD", () => {
		expect(amountInWords("999.5")).toBe("Một nghìn đồng");
		expect(amountInWords("1250.5", "USD")).toBe(
			"Một nghìn hai trăm năm mươi đô la Mỹ năm mươi xu",
		);
		expect(amountInWords("21.01", "USD")).toBe("Hai mươi mốt đô la Mỹ một xu");
		expect(amountInWords("100", "USD")).toBe("Một trăm đô la Mỹ");
	});
});
