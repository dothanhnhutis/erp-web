import { type AnyFormApi, useStore } from "@tanstack/react-form";
import { useEffect, useState } from "react";
import { docSyncAction } from "#/lib/doc-revision";

type Doc = { revision: number };

export function useDocBase<D extends Doc, V>(
	doc: D | undefined,
	toValues: (doc: D | undefined) => V,
) {
	const [base, setBase] = useState(() => ({ doc, values: toValues(doc) }));
	const rebase = (next: D) => {
		const values = toValues(next);
		setBase({ doc: next, values });
		return values;
	};
	const adopt = (next: D) => setBase((prev) => ({ ...prev, doc: next }));
	return { base, rebase, adopt, toValues };
}

export function useDocSync<D extends Doc, V>(
	form: AnyFormApi,
	doc: D | undefined,
	{ base, rebase, adopt, toValues }: ReturnType<typeof useDocBase<D, V>>,
) {
	const isDirty = useStore(form.store, (s) => s.isDirty);
	const isSubmitting = useStore(form.store, (s) => s.isSubmitting);
	const action = docSyncAction({
		baseRevision: base.doc?.revision,
		latestRevision: doc?.revision,
		isDirty,
		isSubmitting,
		baseValues: base.values,
		latestValues: toValues(doc),
	});
	const loadLatest = () => {
		if (doc) form.reset(rebase(doc));
	};
	useEffect(() => {
		if (action === "reset") loadLatest();
		else if (action === "adopt" && doc) adopt(doc);
	});
	return { isDirty, outdated: action === "conflict", loadLatest };
}
