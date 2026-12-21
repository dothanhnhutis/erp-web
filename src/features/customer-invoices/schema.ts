import * as z from "zod";
import { refineRate } from "#/features/customer-receipts/schema";
import { AMOUNT_LIMIT } from "#/features/vendor-payments/constants";
import { todayVN } from "#/lib/format";
import { isValidDecimal, optionalTextSchema } from "#/lib/master-data";
import { ORDER_CURRENCY } from "./ci-form";

export const ciHeaderFields = {
	series: optionalTextSchema(20, "Ký hiệu hoá đơn"),
	number: optionalTextSchema(50, "Số hoá đơn"),
	invoice_date: z
		.string()
		.min(1, "Vui lòng chọn ngày")
		.refine((v) => v <= todayVN(), "Ngày không được sau hôm nay"),
	due_date: z.string(),
	currency: z.string(),
	exchange_rate: z.string(),
	amount: z.string(),
	notes: optionalTextSchema(2000, "Ghi chú"),
};

type HeaderCheck = {
	series: string;
	number: string;
	invoice_date: string;
	due_date: string;
	currency: string;
	exchange_rate: string;
	amount: string;
};

export function refineCiHeader(
	v: HeaderCheck,
	ctx: z.RefinementCtx,
	{ opening = false }: { opening?: boolean } = {},
) {
	if (v.due_date && v.invoice_date && v.due_date < v.invoice_date)
		ctx.addIssue({
			code: "custom",
			path: ["due_date"],
			message: "Hạn thanh toán không được trước ngày chứng từ",
		});
	if (v.series.trim() && !v.number.trim())
		ctx.addIssue({
			code: "custom",
			path: ["number"],
			message: "Nhập số hoá đơn khi đã có ký hiệu",
		});
	if (opening && !isValidDecimal(v.amount, AMOUNT_LIMIT))
		ctx.addIssue({
			code: "custom",
			path: ["amount"],
			message: v.amount.trim()
				? "Số tiền phải lớn hơn 0, tối đa 13 chữ số phần nguyên và 2 chữ số thập phân"
				: "Vui lòng nhập số tiền nợ",
		});
	if (v.currency !== ORDER_CURRENCY) refineRate(v, ctx, "chứng từ");
}
