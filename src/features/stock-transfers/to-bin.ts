import type {
	LotBinOption,
	LotOption,
} from "#/features/lots/components/lot-combobox";
import { transferBinTypesForLotStatus } from "#/features/stock-docs/constants";
import type { BinOption } from "#/features/warehouse/components/warehouse-comboboxes";

export function toBinProblem(
	lot: Pick<LotOption, "status">,
	from: LotBinOption | null,
	bin: BinOption,
) {
	if (!bin.is_usable) return "Vị trí đến đang ngừng dùng";
	if (from && from.bin.id === bin.id) return "Vị trí đến phải khác vị trí đi";
	if (!transferBinTypesForLotStatus[lot.status].includes(bin.bin_type))
		return "Loại vị trí đến không hợp trạng thái QC của lô";
	return null;
}
