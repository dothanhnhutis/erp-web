import * as z from "zod";
import { RATE_LIMIT } from "#/features/purchase-orders/constants";
import { todayVN } from "#/lib/format";
import {
	isValidDecimal,
	normalizeDecimal,
	optionalTextSchema,
} from "#/lib/master-data";

/** Các trường đầu hoá đơn dùng chung cho form tạo và form sửa */
export const invoiceHeaderFields = {
	series: optionalTextSchema(20, "Ký hiệu hoá đơn"),
	number: z
		.string()
		.trim()
		.min(1, "Vui lòng nhập số hoá đơn")
		.max(50, "Số hoá đơn tối đa 50 ký tự"),
	invoice_date: z
		.string()
		.min(1, "Vui lòng nhập ngày hoá đơn")
		.refine((v) => v <= todayVN(), "Ngày hoá đơn không được sau hôm nay"),
	received_date: z.string(),
	due_date: z.string(),
	currency: z.string(),
	exchange_rate: z.string(),
	notes: optionalTextSchema(2000, "Ghi chú"),
};

type HeaderValues = {
	invoice_date: string;
	due_date: string;
	currency: string;
	exchange_rate: string;
};

/** Hạn thanh toán ≥ ngày hoá đơn; hoá đơn USD cần tỉ giá */
export function refineInvoiceHeader(v: HeaderValues, ctx: z.RefinementCtx) {
	if (v.due_date && v.invoice_date && v.due_date < v.invoice_date)
		ctx.addIssue({
			code: "custom",
			path: ["due_date"],
			message: "Hạn thanh toán không được trước ngày hoá đơn",
		});
	if (v.currency !== "USD") return;
	const rate = normalizeDecimal(v.exchange_rate);
	if (!rate || !isValidDecimal(rate, RATE_LIMIT))
		ctx.addIssue({
			code: "custom",
			path: ["exchange_rate"],
			message: rate
				? "Tỉ giá phải lớn hơn 0, tối đa 9 chữ số phần nguyên và 6 chữ số thập phân"
				: "Vui lòng nhập tỉ giá cho hoá đơn USD",
		});
}
