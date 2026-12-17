export type DocSyncAction = "none" | "reset" | "adopt" | "conflict";

export function docSyncAction({
	baseRevision,
	latestRevision,
	isDirty,
	isSubmitting,
	baseValues,
	latestValues,
}: {
	baseRevision: number | undefined;
	latestRevision: number | undefined;
	isDirty: boolean;
	isSubmitting: boolean;
	baseValues: unknown;
	latestValues: unknown;
}): DocSyncAction {
	if (isSubmitting || latestRevision === undefined) return "none";
	if (baseRevision !== undefined && latestRevision <= baseRevision)
		return "none";
	if (!isDirty) return "reset";
	return JSON.stringify(baseValues) === JSON.stringify(latestValues)
		? "adopt"
		: "conflict";
}
