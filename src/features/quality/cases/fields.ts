import * as z from "zod";
import type { CaseContent } from "#/api/case-api";
import type { SelectOption } from "#/components/common/form-fields";
import type { StatusMap } from "#/components/common/status-badge";
import { todayVN } from "#/lib/format";
import { formatPartialDate } from "#/lib/partial-date";

export type CaseFieldKind =
	| "text"
	| "textarea"
	| "date"
	| "select"
	| "yesno"
	| "order"
	| "lots"
	| "lot"
	| "item"
	| "customer";

export type CaseField = {
	name: string;
	label: string;
	kind: CaseFieldKind;
	required?: boolean;
	needed?: boolean;
	max?: number;
	placeholder?: string;
	description?: string;
	options?: readonly SelectOption[];
	map?: StatusMap<string>;
};

export type CaseSection = {
	title: string;
	description?: string;
	fields: readonly CaseField[];
};

export type CaseValues = Record<string, unknown>;

export const yesNoOptions: readonly SelectOption[] = [
	{ value: "true", label: "Có" },
	{ value: "false", label: "Không" },
];

const REFS: ReadonlySet<CaseFieldKind> = new Set([
	"order",
	"lot",
	"item",
	"customer",
]);

const TEXT_LIMIT = { text: 255, textarea: 2000 };

export const fieldLimit = (f: CaseField) =>
	f.max ?? (f.kind === "textarea" ? TEXT_LIMIT.textarea : TEXT_LIMIT.text);

export const mapOptions = (map: StatusMap<string>): SelectOption[] =>
	Object.entries(map).map(([value, { label }]) => ({ value, label }));

export const fieldsOf = (sections: readonly CaseSection[]) =>
	sections.flatMap((s) => s.fields);

export const isEmpty = (v: unknown) =>
	v === null ||
	v === undefined ||
	v === "" ||
	(Array.isArray(v) && v.length === 0);

export function toValues(
	fields: readonly CaseField[],
	doc: Record<string, unknown> = {},
): CaseValues {
	return Object.fromEntries(
		fields.map((f) => {
			const v = doc[f.name];
			if (f.kind === "lots") return [f.name, v ?? []];
			if (f.kind === "lot" && v) return [f.name, { item: doc.item, ...v }];
			if (REFS.has(f.kind)) return [f.name, v ?? null];
			return [f.name, isEmpty(v) ? "" : String(v)];
		}),
	);
}

export function toContent(
	fields: readonly CaseField[],
	values: CaseValues,
): CaseContent {
	return Object.fromEntries(
		fields.map((f) => {
			const v = values[f.name];
			if (f.kind === "lots")
				return ["lot_ids", (v as { id: string }[]).map((x) => x.id)];
			if (REFS.has(f.kind))
				return [`${f.name}_id`, (v as { id: string } | null)?.id ?? null];
			const text = String(v ?? "").trim();
			if (!text) return [f.name, null];
			return [f.name, f.kind === "yesno" ? text === "true" : text];
		}),
	);
}

function fieldSchema(f: CaseField) {
	if (f.kind === "lots" || REFS.has(f.kind)) return z.unknown();
	const base = z
		.string()
		.max(
			f.kind === "text" || f.kind === "textarea" ? fieldLimit(f) : 255,
			`${f.label} tối đa ${fieldLimit(f)} ký tự`,
		)
		.refine((v) => !f.required || !!v.trim(), `Vui lòng nhập ${lower(f)}`);
	return f.kind === "date"
		? base.refine((v) => !v || v <= todayVN(), `${f.label} không sau hôm nay`)
		: base;
}

const lower = (f: CaseField) => f.label[0].toLowerCase() + f.label.slice(1);

export const caseSchema = (fields: readonly CaseField[]) =>
	z.object(Object.fromEntries(fields.map((f) => [f.name, fieldSchema(f)])));

export const missingFields = (
	fields: readonly CaseField[],
	doc: Record<string, unknown>,
) => fields.filter((f) => f.needed && isEmpty(doc[f.name])).map(lower);

type Ref = {
	code?: string;
	name?: string;
	lot_code?: string;
	order_number?: string;
};

const refText = (v: Ref) =>
	v.lot_code ?? v.order_number ?? [v.code, v.name].filter(Boolean).join(" — ");

export function fieldText(f: CaseField, value: unknown): string {
	if (isEmpty(value)) return "";
	if (Array.isArray(value)) return value.map(refText).join(", ");
	if (f.kind === "date") return formatPartialDate(String(value));
	if (f.kind === "yesno") return value ? "Có" : "Không";
	if (f.map) return f.map[String(value)]?.label ?? String(value);
	if (f.options)
		return f.options.find((o) => o.value === value)?.label ?? String(value);
	return typeof value === "object" ? refText(value as Ref) : String(value);
}
