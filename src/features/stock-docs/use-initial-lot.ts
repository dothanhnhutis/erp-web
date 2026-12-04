import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import type { LotOption } from "#/features/lots/components/lot-combobox";
import { lotDetailQueryOptions } from "#/features/lots/queries";

/**
 * `?add_lot=<lotId>` trên trang chi tiết phiếu (mở từ trang chi tiết lô → tạo phiếu): tải lô rồi
 * mở dialog thêm dòng một lần với lô đó chọn sẵn. `onConsumed`: xoá tham số khỏi URL.
 * Trả `[lô, xoá]` — gọi `xoá` khi dialog đóng để lần "Thêm dòng" sau không chọn sẵn nữa.
 */
export function useInitialLot({
	lotId,
	enabled,
	openCreate,
	onConsumed,
}: {
	lotId: string | undefined;
	enabled: boolean;
	openCreate: () => void;
	onConsumed: () => void;
}) {
	const lot = useQuery({
		...lotDetailQueryOptions(lotId ?? ""),
		enabled: !!lotId && enabled,
	});
	const [initialLot, setInitialLot] = useState<LotOption>();
	const done = useRef(false);

	useEffect(() => {
		if (done.current || !lot.data) return;
		done.current = true;
		setInitialLot(lot.data);
		openCreate();
		onConsumed();
	}, [lot.data, openCreate, onConsumed]);

	return [initialLot, () => setInitialLot(undefined)] as const;
}
