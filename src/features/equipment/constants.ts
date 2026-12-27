import type {
	Equipment,
	EquipmentKind,
	EquipmentLogKind,
} from "#/api/equipment-api";
import type { StatusMap } from "#/components/common/status-badge";
import type { CaseField } from "#/features/quality/cases/fields";
import { formatPartialDate } from "#/lib/partial-date";

export const EQUIPMENT_KINDS = [
	"MACHINE",
	"INSTRUMENT",
	"ROOM",
	"UTILITY",
	"OTHER",
] as const satisfies readonly EquipmentKind[];

export const LOG_KINDS = [
	"CLEANING",
	"MONITORING",
	"CALIBRATION",
	"MAINTENANCE",
	"REPAIR",
] as const satisfies readonly EquipmentLogKind[];

export const equipmentKindLabels: Record<EquipmentKind, string> = {
	MACHINE: "Máy sản xuất",
	INSTRUMENT: "Dụng cụ đo, cân",
	ROOM: "Phòng, kho",
	UTILITY: "Phụ trợ (nước, khí, điện)",
	OTHER: "Khác",
};

export const logKindLabels: Record<EquipmentLogKind, string> = {
	CLEANING: "Vệ sinh",
	MONITORING: "Theo dõi (nhiệt độ, ẩm, áp suất...)",
	CALIBRATION: "Hiệu chuẩn",
	MAINTENANCE: "Bảo trì",
	REPAIR: "Sửa chữa",
};

export const equipmentKindOptions = EQUIPMENT_KINDS.map((value) => ({
	value,
	label: equipmentKindLabels[value],
}));

export const logKindOptions = LOG_KINDS.map((value) => ({
	value,
	label: logKindLabels[value],
}));

export type EquipmentState = "OFF" | "FAULTY" | "OVERDUE" | "OK";

export const equipmentStateMap: StatusMap<EquipmentState> = {
	OFF: { label: "Ngưng dùng", tone: "neutral" },
	FAULTY: { label: "Không đạt", tone: "danger" },
	OVERDUE: { label: "Quá hạn", tone: "warning" },
	OK: { label: "Dùng được", tone: "success" },
};

type Condition = Pick<Equipment, "is_active" | "faulty" | "overdue">;

export const equipmentState = (e: Condition): EquipmentState => {
	if (!e.is_active) return "OFF";
	if (e.faulty) return "FAULTY";
	return e.overdue ? "OVERDUE" : "OK";
};

type Due = Pick<Equipment, "calibration_due_on" | "maintenance_due_on">;

export function equipmentNotice(e: Condition & Due, today: string) {
	if (!e.is_active) return null;
	const late = (what: string, on: string | null) =>
		on && on < today && `Quá hạn ${what} từ ${formatPartialDate(on)}.`;
	const parts = [
		e.faulty &&
			"Lần ghi gần nhất có kết quả không đạt: chưa nên dùng cho tới khi ghi lại kết quả đạt cùng loại việc.",
		late("hiệu chuẩn", e.calibration_due_on),
		late("bảo trì", e.maintenance_due_on),
	].filter(Boolean);
	return parts.length > 0 ? parts.join(" ") : null;
}

export const isPeriodic = (kind: string) =>
	kind === "CALIBRATION" || kind === "MAINTENANCE";

export const equipmentFields: readonly CaseField[] = [
	{
		name: "code",
		label: "Mã",
		kind: "text",
		required: true,
		max: 50,
		placeholder: "Vd: CAN-01",
	},
	{
		name: "kind",
		label: "Loại",
		kind: "select",
		required: true,
		options: equipmentKindOptions,
	},
	{
		name: "name",
		label: "Tên",
		kind: "text",
		required: true,
		wide: true,
		placeholder: "Vd: Cân bàn 30 kg, Phòng pha chế",
	},
	{ name: "location", label: "Nơi đặt", kind: "text" },
	{ name: "model", label: "Hãng, model", kind: "text" },
	{ name: "serial_no", label: "Số máy", kind: "text", max: 100 },
	{ name: "is_active", label: "Đang sử dụng", kind: "yesno", required: true },
	{
		name: "limits",
		label: "Giới hạn cho phép",
		kind: "text",
		max: 500,
		wide: true,
		placeholder: "Vd: sai số ±5 g; phòng 18–26 °C, độ ẩm dưới 60%",
	},
	{
		name: "calibration_days",
		label: "Hiệu chuẩn mỗi (ngày)",
		kind: "int",
		max: 3650,
		placeholder: "Vd: 365",
		description: "Để trống nếu không cần.",
	},
	{
		name: "maintenance_days",
		label: "Bảo trì mỗi (ngày)",
		kind: "int",
		max: 3650,
		placeholder: "Vd: 90",
		description: "Để trống nếu không cần.",
	},
	{ name: "notes", label: "Ghi chú", kind: "textarea" },
];
