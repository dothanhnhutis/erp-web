import { useQuery } from "@tanstack/react-query";
import { LoadError } from "#/components/common/load-error";
import { Field, FieldLabel } from "#/components/ui/field";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { customerAddressesQueryOptions } from "../queries";
import { type ShipInfo, sameShipInfo, shipInfoOf } from "../ship-info";

export function ShipAddressSelect({
	customerId,
	current,
	onPick,
}: {
	customerId: string;
	current: ShipInfo;
	onPick: (info: ShipInfo) => void;
}) {
	const addresses = useQuery(customerAddressesQueryOptions(customerId));

	if (addresses.isError && !addresses.data)
		return (
			<LoadError
				error={addresses.error}
				fallback="Không tải được địa chỉ giao đã lưu"
				onRetry={() => addresses.refetch()}
			/>
		);
	if (addresses.data?.length === 0) return null;

	const options = addresses.data ?? [];
	const selected = options.find((a) => sameShipInfo(shipInfoOf(a), current));
	return (
		<Field>
			<FieldLabel htmlFor="saved-ship-address">Địa chỉ đã lưu</FieldLabel>
			<Select<string | null>
				value={selected?.id ?? null}
				onValueChange={(id) => {
					const picked = options.find((a) => a.id === id);
					if (picked) onPick(shipInfoOf(picked));
				}}
				items={options.map((a) => ({ value: a.id, label: a.label }))}
				disabled={addresses.isPending}
			>
				<SelectTrigger id="saved-ship-address" className="w-full">
					<SelectValue
						placeholder={
							addresses.isPending
								? "Đang tải địa chỉ..."
								: "Chọn để điền nhanh..."
						}
					/>
				</SelectTrigger>
				<SelectContent>
					{options.map((a) => (
						<SelectItem key={a.id} value={a.id}>
							<span className="flex min-w-0 flex-col">
								<span>{a.label}</span>
								<span className="truncate text-xs text-muted-foreground">
									{a.address}
								</span>
							</span>
						</SelectItem>
					))}
				</SelectContent>
			</Select>
		</Field>
	);
}
