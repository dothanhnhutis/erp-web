import type { Equipment } from "#/api/equipment-api";
import globalServices from "#/api/global";
import {
	CodeNameItem,
	EntityCombobox,
} from "#/components/common/entity-combobox";
import { equipmentState, equipmentStateMap } from "../constants";
import { equipmentKeys } from "../queries";

export function EquipmentCombobox({
	id,
	onPick,
}: {
	id: string;
	onPick: (equipment: Equipment) => void;
}) {
	return (
		<EntityCombobox<Equipment>
			id={id}
			value={null}
			placeholder="Thêm từ danh sách thiết bị..."
			queryKey={[...equipmentKeys.all, "picker"]}
			queryFn={async (q) =>
				(
					await globalServices.equipment.list({
						q: q || undefined,
						is_active: "true",
						page_size: 50,
					})
				).data.items
			}
			getId={(e) => e.id}
			getLabel={(e) => `${e.code} ${e.name}`}
			onChange={(e) => e && onPick(e)}
			renderItem={(e) => (
				<CodeNameItem
					code={e.code}
					name={e.name}
					meta={equipmentStateMap[equipmentState(e)].label}
				/>
			)}
		/>
	);
}
