import type { EquipmentContent, EquipmentLogInput } from "#/api/equipment-api";
import globalServices from "#/api/global";
import { useDocMutation } from "#/features/quality/doc-hooks";
import { equipmentKeys } from "./queries";

const api = globalServices.equipment;

export function useSaveEquipment(id: string | undefined, revision: number) {
	return useDocMutation(equipmentKeys, (content: EquipmentContent) =>
		id ? api.update(id, revision, content) : api.create(content),
	);
}

export function useEquipmentLogs(id: string) {
	const also = [equipmentKeys.logs(id)];
	return {
		add: useDocMutation(
			equipmentKeys,
			(input: EquipmentLogInput) => api.addLog(id, input),
			also,
		),
		check: useDocMutation(
			equipmentKeys,
			(logId: string) => api.checkLog(id, logId),
			also,
		),
	};
}
