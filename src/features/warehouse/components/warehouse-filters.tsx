import { useQuery } from "@tanstack/react-query";
import {
	binQueryOptions,
	locationQueryOptions,
	zoneQueryOptions,
} from "../queries";
import {
	BinCombobox,
	LocationCombobox,
	ZoneCombobox,
} from "./warehouse-comboboxes";

// Ô lọc theo kho / khu vực cho trang danh sách: URL chỉ giữ id,
// nhãn lấy bằng API chi tiết.

export function LocationFilter({
	value,
	onChange,
	className = "w-56",
}: {
	value: string | undefined;
	onChange: (id: string | undefined) => void;
	className?: string;
}) {
	const { data } = useQuery({
		...locationQueryOptions(value ?? ""),
		enabled: !!value,
	});
	return (
		<LocationCombobox
			value={value && data?.id === value ? data : null}
			onChange={(location) => onChange(location?.id)}
			placeholder="Tất cả kho"
			clearable
			className={className}
		/>
	);
}

export function ZoneFilter({
	value,
	onChange,
	locationId,
	className = "w-56",
}: {
	value: string | undefined;
	onChange: (id: string | undefined) => void;
	locationId?: string;
	className?: string;
}) {
	const { data } = useQuery({
		...zoneQueryOptions(value ?? ""),
		enabled: !!value,
	});
	return (
		<ZoneCombobox
			value={value && data?.id === value ? data : null}
			onChange={(zone) => onChange(zone?.id)}
			locationId={locationId}
			placeholder="Tất cả khu vực"
			clearable
			className={className}
		/>
	);
}

export function BinFilter({
	value,
	onChange,
	locationId,
	zoneId,
	className = "w-64",
}: {
	value: string | undefined;
	onChange: (id: string | undefined) => void;
	locationId?: string;
	zoneId?: string;
	className?: string;
}) {
	const { data } = useQuery({
		...binQueryOptions(value ?? ""),
		enabled: !!value,
	});
	return (
		<BinCombobox
			value={value && data?.id === value ? data : null}
			onChange={(bin) => onChange(bin?.id)}
			locationId={locationId}
			zoneId={zoneId}
			placeholder="Tất cả vị trí"
			clearable
			className={className}
		/>
	);
}
