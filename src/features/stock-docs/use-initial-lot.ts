import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import type { LotOption } from "#/features/lots/components/lot-combobox";
import { lotDetailQueryOptions } from "#/features/lots/queries";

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
