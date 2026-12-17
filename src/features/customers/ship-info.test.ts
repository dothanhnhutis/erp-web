import { describe, expect, it } from "vitest";
import type { CustomerAddress } from "#/api/customer-api";
import { defaultShipInfo, sameShipInfo, shipInfoOf } from "./ship-info";

const address = (over: Partial<CustomerAddress>): CustomerAddress => ({
	id: "a1",
	label: "Kho",
	address: "1 Lê Lợi",
	contact_name: null,
	phone: null,
	is_default: false,
	...over,
});

const customer = {
	address: "Trụ sở",
	contact_name: "Chị Lan",
	phone: "0900",
};

describe("defaultShipInfo", () => {
	it("ưu tiên địa chỉ mặc định", () => {
		expect(
			defaultShipInfo(customer, [
				address({}),
				address({
					id: "a2",
					address: "2 Hàng Bài",
					contact_name: "Anh Minh",
					phone: "0911",
					is_default: true,
				}),
			]),
		).toEqual({
			ship_address: "2 Hàng Bài",
			ship_contact: "Anh Minh",
			ship_phone: "0911",
		});
	});

	it("chỉ có một địa chỉ thì lấy luôn", () => {
		expect(defaultShipInfo(customer, [address({})]).ship_address).toBe(
			"1 Lê Lợi",
		);
	});

	it("nhiều địa chỉ không có mặc định hoặc chưa có địa chỉ thì lấy của khách", () => {
		const own = {
			ship_address: "Trụ sở",
			ship_contact: "Chị Lan",
			ship_phone: "0900",
		};
		expect(
			defaultShipInfo(customer, [address({}), address({ id: "a2" })]),
		).toEqual(own);
		expect(defaultShipInfo(customer, [])).toEqual(own);
	});

	it("khách thiếu thông tin thì để trống", () => {
		expect(defaultShipInfo({}, [])).toEqual({
			ship_address: "",
			ship_contact: "",
			ship_phone: "",
		});
	});
});

describe("sameShipInfo", () => {
	it("so cả ba trường", () => {
		const a = shipInfoOf(address({ phone: "1" }));
		expect(sameShipInfo(a, { ...a })).toBe(true);
		expect(sameShipInfo(a, { ...a, ship_phone: "2" })).toBe(false);
	});
});
