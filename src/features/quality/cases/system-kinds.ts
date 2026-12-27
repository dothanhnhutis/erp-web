import type { CaseDetail, CaseRecord, DocumentCategory } from "#/api/case-api";
import globalServices from "#/api/global";
import type { DocStatus } from "#/api/quality-api";
import type { StatusMap } from "#/components/common/status-badge";
import { todayVN } from "#/lib/format";
import { formatPartialDate } from "#/lib/partial-date";
import { reportStatusMap } from "../constants";
import { docKeys } from "../queries";
import type { CaseValues } from "./fields";
import {
	type CaseKind,
	caseStatusMap,
	DOCUMENT_CATEGORIES,
	severityMap,
} from "./kinds";

const categoryLabels: Record<DocumentCategory, string> = {
	SOP: "Quy trình (SOP)",
	INSTRUCTION: "Hướng dẫn",
	FORM: "Biểu mẫu",
	POLICY: "Chính sách, sổ tay",
	OTHER: "Khác",
};

const categoryOptions = DOCUMENT_CATEGORIES.map((value) => ({
	value,
	label: categoryLabels[value],
}));

const documentStatusMap: StatusMap<DocStatus> = {
	...reportStatusMap,
	DRAFT: { label: "Đang soạn", tone: "info" },
	APPROVED: { label: "Đang dùng", tone: "success" },
};

export const inUse = (doc: CaseRecord) =>
	doc.status === "APPROVED" && !doc.superseded_at;

const day = (doc: CaseRecord, name: string) => {
	const value = doc[name];
	return typeof value === "string" ? value : null;
};

function documentNotice(doc: CaseDetail) {
	if (doc.superseded_at)
		return "Bản này đã được thay bằng bản mới, không dùng nữa.";
	if (!inUse(doc)) return null;
	const review = day(doc, "review_on");
	const effective = day(doc, "effective_on");
	return (
		[
			effective &&
				effective > todayVN() &&
				`Tài liệu có hiệu lực từ ${formatPartialDate(effective)}.`,
			review &&
				review <= todayVN() &&
				`Đã tới ngày xem xét lại (${formatPartialDate(review)}): đọc lại, còn đúng thì lập bản mới với ngày xem xét mới.`,
			doc.training_required &&
				doc.training_count === 0 &&
				"Tài liệu này cần đào tạo nhưng chưa có hồ sơ đào tạo nào.",
		]
			.filter(Boolean)
			.join(" ") || null
	);
}

export const documentKind: CaseKind = {
	doc: "CONTROLLED_DOCUMENT",
	title: "Tài liệu",
	noun: "tài liệu",
	description:
		"Quy trình, hướng dẫn, biểu mẫu có số bản, người duyệt và ngày hiệu lực. Mỗi mã chỉ một bản đang dùng.",
	createLabel: "Thêm tài liệu",
	paper: "bản thảo",
	approveLabel: "Duyệt ban hành",
	newHint:
		"Nhập mã đã có thì thành bản mới của tài liệu đó. Lưu xong mới đính kèm được file.",
	keys: docKeys("documents"),
	api: globalServices.controlledDocument,
	write: "LOT_QC",
	statusMap: documentStatusMap,
	columns: [
		"code",
		"version",
		"title",
		"category",
		"effective_on",
		"review_on",
	],
	filters: [
		{ name: "category", allLabel: "Mọi loại", options: categoryOptions },
		{
			name: "current",
			allLabel: "Mọi bản",
			options: [{ value: "true", label: "Chỉ bản đang dùng" }],
		},
	],
	listTo: "/documents",
	newTo: "/documents/new",
	detail: (id) => ({ to: "/documents/$caseId", params: { caseId: id } }),
	searchHint: "Tìm mã, tên tài liệu...",
	filesHint:
		"File tài liệu của bản này. Gửi duyệt rồi thì không thêm được nữa; cần đổi thì lập bản mới.",
	filesInDraftOnly: true,
	missing: (doc) => (doc.file_count === 0 ? ["file tài liệu đính kèm"] : []),
	approveNote: () =>
		"Duyệt xong thì bản này được dùng ngay và bản cũ cùng mã bị thay thế.",
	notice: documentNotice,
	also: [["trainings"]],
	sections: [
		{
			title: "Thông tin tài liệu",
			fields: [
				{
					name: "code",
					label: "Mã tài liệu",
					kind: "text",
					required: true,
					max: 50,
					placeholder: "Vd: SOP-VS-01",
				},
				{
					name: "version",
					label: "Bản",
					kind: "int",
					auto: true,
				},
				{
					name: "category",
					label: "Loại",
					kind: "select",
					required: true,
					options: categoryOptions,
				},
				{
					name: "title",
					label: "Tên tài liệu",
					kind: "text",
					required: true,
					wide: true,
					placeholder: "Vd: Vệ sinh phòng pha chế",
				},
				{ name: "owner", label: "Bộ phận phụ trách", kind: "text" },
				{
					name: "training_required",
					label: "Phải đào tạo trước khi áp dụng",
					kind: "yesno",
					required: true,
				},
				{
					name: "effective_on",
					label: "Ngày hiệu lực",
					kind: "date",
					future: true,
					needed: true,
					description:
						"Duyệt là bản cũ bị thay ngay, nên duyệt sát ngày hiệu lực.",
				},
				{
					name: "review_on",
					label: "Ngày xem xét lại",
					kind: "date",
					future: true,
				},
				{
					name: "change_summary",
					label: "Nội dung thay đổi",
					kind: "textarea",
					needed: true,
					placeholder:
						"Vd: Ban hành lần đầu; đổi nồng độ cồn lau từ 70 lên 75%",
				},
			],
		},
	],
};

export const nextVersion = (doc: CaseRecord): CaseValues => ({
	code: doc.code,
	category: doc.category,
	title: doc.title,
	owner: doc.owner,
	training_required: doc.training_required,
});

export const trainingKind: CaseKind = {
	doc: "TRAINING",
	title: "Hồ sơ đào tạo",
	noun: "hồ sơ đào tạo",
	description:
		"Ai được đào tạo việc gì, ngày nào, đạt hay chưa. Gắn với tài liệu để biết quy trình nào đã được học.",
	createLabel: "Ghi đào tạo",
	paper: "hồ sơ",
	approveLabel: "Duyệt",
	newHint:
		"Ghi buổi đào tạo và danh sách người dự; kết quả từng người có thể bổ sung sau.",
	keys: docKeys("trainings"),
	api: globalServices.training,
	write: "LOT_QC",
	statusMap: { ...documentStatusMap, APPROVED: reportStatusMap.APPROVED },
	columns: ["held_on", "title", "document", "trainer", "attendees"],
	filters: [],
	listTo: "/trainings",
	newTo: "/trainings/new",
	detail: (id) => ({ to: "/trainings/$caseId", params: { caseId: id } }),
	searchHint: "Tìm số phiếu, chủ đề, tên người dự...",
	filesHint: "Danh sách ký tên, bài kiểm tra, ảnh buổi học...",
	approveNote: () => "Duyệt xong thì hồ sơ đóng lại, không sửa được nữa.",
	also: [["documents"]],
	sections: [
		{
			title: "Buổi đào tạo",
			fields: [
				{ name: "title", label: "Chủ đề", kind: "text", required: true },
				{
					name: "held_on",
					label: "Ngày đào tạo",
					kind: "date",
					required: true,
				},
				{ name: "document", label: "Tài liệu được học", kind: "document" },
				{
					name: "trainer",
					label: "Người đào tạo",
					kind: "text",
					needed: true,
				},
				{
					name: "content",
					label: "Nội dung đào tạo",
					kind: "textarea",
					needed: true,
				},
				{
					name: "assessment",
					label: "Cách đánh giá",
					kind: "textarea",
					max: 1000,
					placeholder: "Vd: làm thử tại chỗ, bài kiểm tra 10 câu",
				},
			],
		},
		{
			title: "Người dự",
			fields: [
				{
					name: "attendees",
					label: "Danh sách người dự",
					kind: "rows",
					needed: true,
					rows: {
						noun: "người dự",
						max: 200,
						fields: [
							{ name: "name", label: "Họ tên", kind: "text", required: true },
							{ name: "department", label: "Bộ phận", kind: "text" },
							{
								name: "passed",
								label: "Kết quả đạt",
								kind: "yesno",
								needed: true,
							},
							{ name: "notes", label: "Ghi chú", kind: "text", max: 500 },
						],
					},
				},
			],
		},
	],
};

export const auditKind: CaseKind = {
	doc: "INTERNAL_AUDIT",
	title: "Tự kiểm tra",
	noun: "phiếu tự kiểm tra",
	description:
		"Lên lịch tự kiểm tra nội bộ, ghi điểm chưa phù hợp, theo dõi tới khi khắc phục xong rồi đóng.",
	createLabel: "Lập đợt kiểm tra",
	paper: "phiếu",
	approveLabel: "Duyệt đóng",
	newHint:
		"Lập trước theo kế hoạch cũng được; ngày kiểm tra và các điểm phát hiện ghi sau.",
	keys: docKeys("internal-audits"),
	api: globalServices.internalAudit,
	write: "LOT_QC",
	statusMap: {
		...caseStatusMap,
		DRAFT: { label: "Đang thực hiện", tone: "info" },
	},
	columns: ["planned_on", "title", "held_on", "auditors", "findings"],
	filters: [],
	listTo: "/internal-audits",
	newTo: "/internal-audits/new",
	detail: (id) => ({ to: "/internal-audits/$caseId", params: { caseId: id } }),
	searchHint: "Tìm số phiếu, tên đợt...",
	filesHint: "Bảng kiểm, ảnh trước và sau khi khắc phục...",
	approveNote: () => "Duyệt xong thì phiếu đóng lại, không sửa được nữa.",
	notice: (doc) => {
		const planned = day(doc, "planned_on");
		return doc.status === "DRAFT" &&
			!doc.held_on &&
			planned &&
			planned < todayVN()
			? `Đã qua ngày dự kiến ${formatPartialDate(planned)} mà chưa ghi ngày kiểm tra.`
			: null;
	},
	also: [],
	sections: [
		{
			title: "Đợt kiểm tra",
			fields: [
				{
					name: "title",
					label: "Tên đợt",
					kind: "text",
					required: true,
					placeholder: "Vd: Tự kiểm tra quý 1/2027",
				},
				{
					name: "planned_on",
					label: "Ngày dự kiến",
					kind: "date",
					future: true,
					required: true,
				},
				{
					name: "scope",
					label: "Phạm vi kiểm tra",
					kind: "textarea",
					required: true,
					placeholder: "Vd: kho, phòng cân, pha chế, hồ sơ lô",
				},
				{
					name: "held_on",
					label: "Ngày kiểm tra",
					kind: "date",
					needed: true,
				},
				{
					name: "auditors",
					label: "Người kiểm tra",
					kind: "text",
					max: 500,
					needed: true,
				},
				{
					name: "conclusion",
					label: "Kết luận",
					kind: "textarea",
					needed: true,
				},
			],
		},
		{
			title: "Điểm phát hiện",
			fields: [
				{
					name: "findings",
					label: "Điểm phát hiện",
					kind: "rows",
					description: "Không có điểm nào chưa phù hợp thì để trống.",
					rows: {
						noun: "điểm phát hiện",
						max: 200,
						fields: [
							{
								name: "description",
								label: "Nội dung",
								kind: "textarea",
								required: true,
								max: 1000,
							},
							{
								name: "severity",
								label: "Mức độ",
								kind: "select",
								required: true,
								map: severityMap,
							},
							{
								name: "responsible",
								label: "Người phụ trách",
								kind: "text",
								needed: true,
							},
							{
								name: "action",
								label: "Cách khắc phục",
								kind: "textarea",
								needed: true,
								max: 1000,
							},
							{
								name: "due_on",
								label: "Hạn xong",
								kind: "date",
								future: true,
							},
							{
								name: "done_on",
								label: "Ngày xong",
								kind: "date",
								needed: true,
							},
						],
					},
				},
			],
		},
	],
};
