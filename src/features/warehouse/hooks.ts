import { useMutation, useQueryClient } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type {
	CreateBinInput,
	CreateLocationInput,
	CreateZoneInput,
	UpdateBinInput,
	UpdateLocationInput,
	UpdateZoneInput,
} from "#/api/warehouse-api";
import { warehouseKeys } from "./queries";

// Kho / khu vực / vị trí phụ thuộc nhau (số lượng con, trạng thái "dùng được" theo cấp trên)
// → mọi thay đổi làm mới toàn bộ cache kho bãi.
function useInvalidateWarehouse() {
	const queryClient = useQueryClient();
	return () => queryClient.invalidateQueries({ queryKey: warehouseKeys.all });
}

export function useSaveLocation(id?: string) {
	const invalidate = useInvalidateWarehouse();
	return useMutation({
		mutationFn: (input: CreateLocationInput | UpdateLocationInput) =>
			id
				? globalServices.warehouse.updateLocation(id, input)
				: globalServices.warehouse.createLocation(input as CreateLocationInput),
		onSuccess: invalidate,
	});
}

export function useDeleteLocation() {
	const invalidate = useInvalidateWarehouse();
	return useMutation({
		mutationFn: (id: string) => globalServices.warehouse.removeLocation(id),
		onSuccess: invalidate,
	});
}

export function useSaveZone(id?: string) {
	const invalidate = useInvalidateWarehouse();
	return useMutation({
		mutationFn: (input: CreateZoneInput | UpdateZoneInput) =>
			id
				? globalServices.warehouse.updateZone(id, input)
				: globalServices.warehouse.createZone(input as CreateZoneInput),
		onSuccess: invalidate,
	});
}

export function useDeleteZone() {
	const invalidate = useInvalidateWarehouse();
	return useMutation({
		mutationFn: (id: string) => globalServices.warehouse.removeZone(id),
		onSuccess: invalidate,
	});
}

export function useSaveBin(id?: string) {
	const invalidate = useInvalidateWarehouse();
	return useMutation({
		mutationFn: (input: CreateBinInput | UpdateBinInput) =>
			id
				? globalServices.warehouse.updateBin(id, input)
				: globalServices.warehouse.createBin(input as CreateBinInput),
		onSuccess: invalidate,
	});
}

export function useDeleteBin() {
	const invalidate = useInvalidateWarehouse();
	return useMutation({
		mutationFn: (id: string) => globalServices.warehouse.removeBin(id),
		onSuccess: invalidate,
	});
}
