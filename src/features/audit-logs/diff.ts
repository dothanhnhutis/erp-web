import type { AuditData, AuditLogDetail } from "#/api/audit-log-api";

const TECHNICAL_FIELDS = new Set([
	"id",
	"created_at",
	"updated_at",
	"revision",
]);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DATE_TIME =
	/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}(:?\d{2})?)$/;

const momentFormat = new Intl.DateTimeFormat("vi-VN", {
	day: "2-digit",
	month: "2-digit",
	year: "numeric",
	hour: "2-digit",
	minute: "2-digit",
	second: "2-digit",
	hourCycle: "h23",
});

export const formatMoment = (value: string) =>
	momentFormat.format(new Date(value));

export type FieldChange = { field: string; before: unknown; after: unknown };

const readField = (data: AuditData | null, field: string) =>
	data && Object.hasOwn(data, field) ? data[field] : null;

export function fieldChanges({
	action,
	old_data,
	new_data,
}: Pick<AuditLogDetail, "action" | "old_data" | "new_data">): FieldChange[] {
	const fields = new Set([
		...Object.keys(old_data ?? {}),
		...Object.keys(new_data ?? {}),
	]);
	return [...fields]
		.map((field) => ({
			field,
			before: readField(old_data, field),
			after: readField(new_data, field),
		}))
		.filter((c) => action === "UPDATE" || c.before !== null || c.after !== null)
		.sort(
			(a, b) =>
				Number(TECHNICAL_FIELDS.has(a.field)) -
					Number(TECHNICAL_FIELDS.has(b.field)) ||
				a.field.localeCompare(b.field),
		);
}

export function formatAuditValue(value: unknown): string {
	if (value === null || value === undefined) return "—";
	if (value === "") return "(chuỗi rỗng)";
	if (typeof value === "boolean") return value ? "Có" : "Không";
	if (typeof value === "string") {
		if (DATE.test(value)) return value.split("-").reverse().join("/");
		if (DATE_TIME.test(value)) return formatMoment(value);
		return value;
	}
	if (typeof value === "object") return JSON.stringify(value, null, 2);
	return String(value);
}
