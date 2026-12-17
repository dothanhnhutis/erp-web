import type { AuditAction } from "#/api/audit-log-api";
import type { StatusMap } from "#/components/common/status-badge";

export const AUDIT_ACTIONS = ["INSERT", "UPDATE", "DELETE"] as const;

export const SYSTEM_ACTOR = "SYSTEM";

export const auditActionMap: StatusMap<AuditAction> = {
	INSERT: { label: "Thêm", tone: "success" },
	UPDATE: { label: "Sửa", tone: "info" },
	DELETE: { label: "Xoá", tone: "danger" },
};

export const auditActionOptions = AUDIT_ACTIONS.map((value) => ({
	value,
	label: auditActionMap[value].label,
}));

const fieldLabels: Record<string, string> = {
	allocated_amount: "Đã phân bổ",
	amount: "Số tiền",
	approved_at: "Thời điểm duyệt",
	approved_by: "Người duyệt",
	base_uom_id: "Đơn vị cơ sở",
	bin_type: "Loại vị trí",
	bom_id: "Công thức",
	cancel_reason: "Lý do huỷ",
	cancelled_at: "Thời điểm huỷ",
	cancelled_by: "Người huỷ",
	code: "Mã",
	confirmed_at: "Thời điểm xác nhận",
	confirmed_by: "Người xác nhận",
	created_at: "Thời điểm tạo",
	created_by: "Người tạo",
	currency: "Loại tiền",
	customer_id: "Khách hàng",
	description: "Mô tả",
	discount_amount: "Chiết khấu",
	due_date: "Hạn trả",
	email: "Email",
	exchange_rate: "Tỉ giá",
	expected_delivery_date: "Giao dự kiến",
	expiry_date: "Hạn dùng",
	invoice_date: "Ngày hoá đơn",
	is_active: "Đang dùng",
	item_id: "Hàng hoá",
	item_type: "Loại hàng",
	line_no: "Số dòng",
	location_id: "Kho",
	lot_code: "Mã lô",
	lot_id: "Lô",
	name: "Tên",
	notes: "Ghi chú",
	order_date: "Ngày đặt",
	ordered_qty: "Số lượng đặt",
	payment_date: "Ngày chi",
	phone: "Điện thoại",
	posted_at: "Thời điểm ghi sổ",
	posted_by: "Người ghi sổ",
	qty: "Số lượng",
	qty_base: "Số lượng cơ sở",
	received_qty: "Đã nhận",
	reference_no: "Số tham chiếu",
	reject_reason: "Lý do trả lại",
	rejected_at: "Thời điểm trả lại",
	rejected_by: "Người trả lại",
	revision: "Phiên bản dữ liệu",
	role_id: "Vai trò",
	shipping_fee: "Phí vận chuyển",
	status: "Trạng thái",
	storage_bin_id: "Vị trí kho",
	submitted_at: "Thời điểm gửi duyệt",
	submitted_by: "Người gửi duyệt",
	subtotal: "Tiền hàng",
	tax_amount: "Tiền thuế",
	tax_code: "Mã số thuế",
	total_amount: "Tổng tiền",
	unit_price: "Đơn giá",
	uom_id: "Đơn vị tính",
	updated_at: "Thời điểm sửa",
	user_id: "Người dùng",
	username: "Tên người dùng",
	vat_rate_pct: "Thuế suất (%)",
	vendor_id: "Nhà cung cấp",
	zone_id: "Khu vực",
};

export const fieldLabel = (name: string) =>
	Object.hasOwn(fieldLabels, name) ? fieldLabels[name] : undefined;
