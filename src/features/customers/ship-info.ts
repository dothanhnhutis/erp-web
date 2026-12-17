import type { Customer, CustomerAddress } from "#/api/customer-api";

export type ShipInfo = {
	ship_address: string;
	ship_contact: string;
	ship_phone: string;
};

export function shipInfoOf(
	address: Pick<CustomerAddress, "address" | "contact_name" | "phone">,
): ShipInfo {
	return {
		ship_address: address.address,
		ship_contact: address.contact_name ?? "",
		ship_phone: address.phone ?? "",
	};
}

export function defaultShipInfo(
	customer: Partial<Pick<Customer, "address" | "contact_name" | "phone">>,
	addresses: readonly CustomerAddress[],
): ShipInfo {
	const picked =
		addresses.find((a) => a.is_default) ??
		(addresses.length === 1 ? addresses[0] : undefined);
	if (picked) return shipInfoOf(picked);
	return {
		ship_address: customer.address ?? "",
		ship_contact: customer.contact_name ?? "",
		ship_phone: customer.phone ?? "",
	};
}

export function sameShipInfo(a: ShipInfo, b: ShipInfo) {
	return (
		a.ship_address === b.ship_address &&
		a.ship_contact === b.ship_contact &&
		a.ship_phone === b.ship_phone
	);
}
