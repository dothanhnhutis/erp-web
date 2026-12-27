import type { Lot } from "#/api/lot-api";
import { EventBadge } from "#/components/common/audit-timeline";
import { lotFlags, lotStatusView } from "../constants";

export function LotStatusBadge({
	lot,
}: {
	lot: Pick<Lot, "status" | "release_basis">;
}) {
	return <EventBadge {...lotStatusView(lot)} />;
}

export function LotFlags({ lot }: { lot: Parameters<typeof lotFlags>[0] }) {
	return lotFlags(lot).map((flag) => (
		<EventBadge key={flag.key} label={flag.label} tone={flag.tone} />
	));
}
