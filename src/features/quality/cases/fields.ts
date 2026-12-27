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
	| "int"
	| "select"
	| "yesno"
	| "order"
	| "lots"
	| "lot"
	| "item"
	| "customer"
	| "document"
	| "rows";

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
	future?: boolean;
	wide?: boolean;
	auto?: boolean;
	rows?: { noun: string; max: number; fields: readonly CaseField[] };
};

export type CaseRow = CaseValues & { key: string };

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
	"document",
]);

const TEXT_LIMIT = { text: 255, textarea: 2000 };

export const fieldLimit = (f: CaseField) =>
	f.max ?? (f.kind === "textarea" ? TEXT_LIMIT.textarea : TEXT_LIMIT.text);

export const mapOptions = (map: StatusMap<string>): SelectOption[] =>
	Object.entries(map).map(([value, { label }]) => ({ value, label }));

export const fieldsOf = (sections: readonly CaseSection[]) =>
	sections.flatMap((s) => s.fields);

export const inputsOf = (sections: readonly CaseSection[]) =>
	fieldsOf(sections).filter((f) => !f.auto);

export const isEmpty = (v: unknown) =>
	v === null ||
	v === undefined ||
	v === "" ||
	(Array.isArray(v) && v.length === 0);

export const newRow = (
	fields: readonly CaseField[],
	doc?: Record<string, unknown>,
): CaseRow => ({ ...toValues(fields, doc), key: crypto.randomUUID() });

export function toValues(
	fields: readonly CaseField[],
	doc: Record<string, unknown> = {},
): CaseValues {
	return Object.fromEntries(
		fields.map((f) => {
			const v = doc[f.name];
			if (f.kind === "lots") return [f.name, v ?? []];
			if (f.rows) {
				const { fields } = f.rows;
				const rows = (v ?? []) as Record<string, unknown>[];
				return [f.name, rows.map((r) => newRow(fields, r))];
			}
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
			if (f.rows) {
				const { fields } = f.rows;
				return [f.name, (v as CaseRow[]).map((r) => toContent(fields, r))];
			}
			if (REFS.has(f.kind))
				return [`${f.name}_id`, (v as { id: string } | null)?.id ?? null];
			const text = String(v ?? "").trim();
			if (!text) return [f.name, null];
			if (f.kind === "yesno") return [f.name, text === "true"];
			return [f.name, f.kind === "int" ? Number(text) : text];
		}),
	);
}

function fieldSchema(f: CaseField): z.ZodType {
	if (f.rows)
		return z
			.array(caseSchema(f.rows.fields))
			.max(f.rows.max, `Tối đa ${f.rows.max} ${f.rows.noun}`);
	if (f.kind === "lots" || REFS.has(f.kind)) return z.unknown();
	const base = z
		.string()
		.max(
			f.kind === "text" || f.kind === "textarea" ? fieldLimit(f) : 255,
			`${f.label} tối đa ${fieldLimit(f)} ký tự`,
		)
		.refine((v) => !f.required || !!v.trim(), `Vui lòng nhập ${lower(f)}`);
	if (f.kind === "int")
		return base.refine(
			(v) => !v.trim() || inRange(v, fieldLimit(f)),
			`${f.label} là số nguyên từ 1 đến ${fieldLimit(f)}`,
		);
	return f.kind === "date" && !f.future
		? base.refine((v) => !v || v <= todayVN(), `${f.label} không sau hôm nay`)
		: base;
}

const inRange = (v: string, max: number) =>
	/^\d{1,9}$/.test(v.trim()) && Number(v) >= 1 && Number(v) <= max;

const lower = (f: CaseField) => f.label[0].toLowerCase() + f.label.slice(1);

export const caseSchema = (fields: readonly CaseField[]): z.ZodObject =>
	z.object(Object.fromEntries(fields.map((f) => [f.name, fieldSchema(f)])));

export const missingFields = (
	fields: readonly CaseField[],
	doc: Record<string, unknown>,
): string[] =>
	fields.flatMap((f) => {
		const value = doc[f.name];
		if (f.needed && isEmpty(value)) return [lower(f)];
		if (!f.rows || !Array.isArray(value)) return [];
		const { noun, fields } = f.rows;
		const gaps = value.flatMap((row) => missingFields(fields, row));
		return [...new Set(gaps)].map((gap) => `${gap} của từng ${noun}`);
	});

type Ref = {
	code?: string;
	version?: number;
	title?: string;
	name?: string;
	lot_code?: string;
	order_number?: string;
};

export const documentName = (d: { code: string; version: number }) =>
	`${d.code} bản ${d.version}`;

const refText = (v: Ref) =>
	v.lot_code ??
	v.order_number ??
	[
		v.code && v.version
			? documentName({ code: v.code, version: v.version })
			: v.code,
		v.name ?? v.title,
	]
		.filter(Boolean)
		.join(" — ");

export function fieldText(f: CaseField, value: unknown): string {
	if (isEmpty(value)) return "";
	if (f.rows) return `${(value as unknown[]).length} ${f.rows.noun}`;
	if (Array.isArray(value)) return value.map(refText).join(", ");
	if (f.kind === "date") return formatPartialDate(String(value));
	if (f.kind === "yesno") return value ? "Có" : "Không";
	if (f.map) return f.map[String(value)]?.label ?? String(value);
	if (f.options)
		return f.options.find((o) => o.value === value)?.label ?? String(value);
	return typeof value === "object" ? refText(value as Ref) : String(value);
}
