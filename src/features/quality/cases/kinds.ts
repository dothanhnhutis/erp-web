import type { QueryKey } from "@tanstack/react-query";
import type { LinkProps } from "@tanstack/react-router";
import type {
	CaseApi,
	CaseDetail,
	CaseSeverity,
	DocumentCategory,
} from "#/api/case-api";
import globalServices from "#/api/global";
import type { DocStatus, QualityDoc } from "#/api/quality-api";
import type { SelectOption } from "#/components/common/form-fields";
import type { StatusMap } from "#/components/common/status-badge";
import type { PermissionRequirement } from "#/features/auth/permissions";
import { lotKeys } from "#/features/lots/queries";
import { reportStatusMap } from "../constants";
import { type DocKeys, docKeys } from "../queries";
import {
	type CaseSection,
	fieldsOf,
	mapOptions,
	missingFields,
} from "./fields";

export type CaseLink = Pick<LinkProps, "to" | "params">;

export type CaseFilter = {
	name: "severity" | "category" | "current";
	allLabel: string;
	options: readonly SelectOption[];
};

export type CaseKind = {
	doc: QualityDoc;
	title: string;
	noun: string;
	description: string;
	createLabel: string;
	paper: string;
	approveLabel: string;
	newHint: string;
	keys: DocKeys;
	api: CaseApi;
	write: PermissionRequirement;
	statusMap: StatusMap<DocStatus>;
	sections: readonly CaseSection[];
	columns: readonly string[];
	filters: readonly CaseFilter[];
	listTo: LinkProps["to"];
	newTo:
		| "/deviations/new"
		| "/complaints/new"
		| "/documents/new"
		| "/trainings/new"
		| "/internal-audits/new";
	detail: (id: string) => CaseLink;
	searchHint: string;
	filesHint: string;
	filesInDraftOnly?: boolean;
	missing?: (doc: CaseDetail) => string[];
	approveNote: (doc: CaseDetail) => string;
	notice?: (doc: CaseDetail) => string | null;
	also: QueryKey[];
};

export const CASE_STATUSES = [
	"DRAFT",
	"SUBMITTED",
	"APPROVED",
	"CANCELLED",
] as const satisfies readonly DocStatus[];

export const CASE_SEVERITIES = [
	"MINOR",
	"MAJOR",
	"CRITICAL",
] as const satisfies readonly CaseSeverity[];

export const DOCUMENT_CATEGORIES = [
	"SOP",
	"INSTRUCTION",
	"FORM",
	"POLICY",
	"OTHER",
] as const satisfies readonly DocumentCategory[];

export const severityMap: StatusMap<CaseSeverity> = {
	MINOR: { label: "Nhẹ", tone: "neutral" },
	MAJOR: { label: "Nặng", tone: "warning" },
	CRITICAL: { label: "Nghiêm trọng", tone: "danger" },
};

export const missingIn = (kind: CaseKind, doc: CaseDetail) => [
	...missingFields(fieldsOf(kind.sections), doc),
	...(kind.missing?.(doc) ?? []),
];

const severityFilter: CaseFilter = {
	name: "severity",
	allLabel: "Mọi mức độ",
	options: mapOptions(severityMap),
};

const CASE_HINT =
	"Ghi sự việc trước, phần điều tra có thể bổ sung sau. Số phiếu do hệ thống cấp.";

export const caseStatusMap: StatusMap<DocStatus> = {
	...reportStatusMap,
	DRAFT: { label: "Đang xử lý", tone: "info" },
	SUBMITTED: { label: "Chờ duyệt đóng", tone: "warning" },
	APPROVED: { label: "Đã đóng", tone: "success" },
};

export const deviationKind: CaseKind = {
	doc: "DEVIATION",
	title: "Phiếu sai lệch",
	noun: "phiếu sai lệch",
	description:
		"Ghi lại việc xảy ra khác quy định, tìm nguyên nhân, khắc phục rồi kết luận lô bị ảnh hưởng.",
	createLabel: "Báo sai lệch",
	paper: "phiếu",
	approveLabel: "Duyệt đóng",
	newHint: CASE_HINT,
	filters: [severityFilter],
	newTo: "/deviations/new",
	keys: docKeys("deviations"),
	api: globalServices.deviation,
	write: ["LOT_QC", "PRODUCTION_ORDER_UPDATE"],
	statusMap: caseStatusMap,
	columns: ["occurred_on", "title", "area", "severity", "lots"],
	listTo: "/deviations",
	detail: (id) => ({ to: "/deviations/$caseId", params: { caseId: id } }),
	searchHint: "Tìm số phiếu, tóm tắt...",
	filesHint: "Ảnh hiện trường, bản in thiết bị... Đính kèm rồi thì giữ lại.",
	approveNote: (d) =>
		d.disposition === "REJECT"
			? "Kết luận là loại bỏ: duyệt xong, các lô liên quan chuyển sang Không đạt và không dùng được nữa."
			: "Duyệt xong thì phiếu đóng lại, không sửa được nữa.",
	also: [lotKeys.all, ["stock"]],
	sections: [
		{
			title: "Sự việc",
			fields: [
				{
					name: "title",
					label: "Tóm tắt",
					kind: "text",
					required: true,
					placeholder: "Vd: Nhiệt độ kho vượt 30 °C",
				},
				{
					name: "occurred_on",
					label: "Ngày xảy ra",
					kind: "date",
					required: true,
				},
				{
					name: "area",
					label: "Khâu xảy ra",
					kind: "select",
					required: true,
					options: [
						{ value: "RECEIVING", label: "Nhập hàng" },
						{ value: "STORAGE", label: "Bảo quản, kho" },
						{ value: "PRODUCTION", label: "Sản xuất" },
						{ value: "TESTING", label: "Kiểm nghiệm" },
						{ value: "EQUIPMENT", label: "Thiết bị" },
						{ value: "OTHER", label: "Khác" },
					],
				},
				{
					name: "severity",
					label: "Mức độ",
					kind: "select",
					required: true,
					map: severityMap,
				},
				{
					name: "description",
					label: "Mô tả sự việc",
					kind: "textarea",
					required: true,
					placeholder:
						"Xảy ra lúc nào, ở đâu, ai phát hiện, khác quy định ra sao",
				},
				{
					name: "order",
					label: "Lệnh sản xuất",
					kind: "order",
					description: "Chọn lệnh thì các lô ra của lệnh cũng được tính.",
				},
				{ name: "lots", label: "Lô bị ảnh hưởng", kind: "lots" },
				{
					name: "containment",
					label: "Đã xử lý ngay",
					kind: "textarea",
					placeholder: "Vd: dừng mẻ, cách ly hàng",
				},
			],
		},
		{
			title: "Điều tra và khắc phục",
			fields: [
				{
					name: "impact",
					label: "Đánh giá ảnh hưởng",
					kind: "textarea",
					needed: true,
					placeholder: "Ảnh hưởng tới chất lượng, an toàn, lô khác",
				},
				{
					name: "root_cause",
					label: "Nguyên nhân",
					kind: "textarea",
					needed: true,
				},
				{
					name: "corrective_action",
					label: "Hành động khắc phục",
					kind: "textarea",
					needed: true,
				},
				{
					name: "preventive_action",
					label: "Hành động phòng ngừa",
					kind: "textarea",
				},
				{
					name: "disposition",
					label: "Kết luận xử lý lô",
					kind: "select",
					needed: true,
					options: [
						{ value: "ACCEPT", label: "Chấp nhận, dùng được" },
						{ value: "REWORK", label: "Làm lại rồi dùng" },
						{ value: "REJECT", label: "Loại bỏ" },
						{ value: "NOT_APPLICABLE", label: "Không liên quan lô nào" },
					],
				},
			],
		},
	],
};

export const complaintKind: CaseKind = {
	doc: "COMPLAINT",
	title: "Khiếu nại",
	noun: "khiếu nại",
	description:
		"Ghi phản ánh của khách về hàng đã bán, điều tra, trả lời khách rồi đóng.",
	createLabel: "Ghi khiếu nại",
	paper: "phiếu",
	approveLabel: "Duyệt đóng",
	newHint: CASE_HINT,
	filters: [severityFilter],
	newTo: "/complaints/new",
	keys: docKeys("complaints"),
	api: globalServices.complaint,
	write: "LOT_QC",
	statusMap: caseStatusMap,
	columns: ["received_on", "title", "customer", "item", "severity"],
	listTo: "/complaints",
	detail: (id) => ({ to: "/complaints/$caseId", params: { caseId: id } }),
	searchHint: "Tìm số phiếu, tóm tắt, người khiếu nại...",
	filesHint: "Ảnh khách gửi, thư trả lời... Đính kèm rồi thì giữ lại.",
	approveNote: (d) =>
		d.recall_needed
			? "Khiếu nại này cần thu hồi hàng. Duyệt xong thì phiếu đóng lại; nhớ lập danh sách thu hồi ở trang lô."
			: "Duyệt xong thì phiếu đóng lại, không sửa được nữa.",
	notice: (d) =>
		d.recall_needed && d.status !== "CANCELLED"
			? "Khiếu nại này cần thu hồi hàng: mở trang lô, bấm Thu hồi để lấy danh sách khách đã mua."
			: null,
	also: [],
	sections: [
		{
			title: "Phản ánh của khách",
			fields: [
				{
					name: "title",
					label: "Tóm tắt",
					kind: "text",
					required: true,
					placeholder: "Vd: Kem bị tách lớp",
				},
				{
					name: "received_on",
					label: "Ngày nhận",
					kind: "date",
					required: true,
				},
				{ name: "customer", label: "Khách hàng", kind: "customer" },
				{
					name: "contact",
					label: "Người khiếu nại",
					kind: "text",
					max: 500,
					placeholder: "Tên, số điện thoại",
					description: "Bắt buộc khi không chọn khách hàng.",
				},
				{ name: "item", label: "Hàng hoá", kind: "item" },
				{ name: "lot", label: "Lô", kind: "lot" },
				{
					name: "qty_text",
					label: "Số lượng bị phản ánh",
					kind: "text",
					max: 100,
				},
				{
					name: "severity",
					label: "Mức độ",
					kind: "select",
					required: true,
					map: severityMap,
				},
				{
					name: "description",
					label: "Nội dung khiếu nại",
					kind: "textarea",
					required: true,
				},
			],
		},
		{
			title: "Điều tra và trả lời",
			fields: [
				{
					name: "investigation",
					label: "Kết quả điều tra",
					kind: "textarea",
					needed: true,
					placeholder: "Đã xem hồ sơ lô, mẫu lưu, các khiếu nại khác cùng lô",
				},
				{
					name: "justified",
					label: "Khiếu nại đúng",
					kind: "yesno",
					needed: true,
				},
				{
					name: "recall_needed",
					label: "Cần thu hồi hàng",
					kind: "yesno",
					needed: true,
				},
				{ name: "root_cause", label: "Nguyên nhân", kind: "textarea" },
				{
					name: "corrective_action",
					label: "Cách xử lý",
					kind: "textarea",
					needed: true,
				},
				{
					name: "reply",
					label: "Nội dung trả lời khách",
					kind: "textarea",
					needed: true,
				},
				{
					name: "replied_on",
					label: "Ngày trả lời khách",
					kind: "date",
					needed: true,
				},
			],
		},
	],
};
