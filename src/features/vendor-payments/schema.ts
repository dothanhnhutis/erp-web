import * as z from "zod";
import { RATE_LIMIT } from "#/features/purchase-orders/constants";
import { todayVN } from "#/lib/format";
import {
	decimalSchema,
	isValidDecimal,
	normalizeDecimal,
	optionalTextSchema,
} from "#/lib/master-data";
import { AMOUNT_LIMIT, PAYMENT_METHODS } from "./constants";

export const paymentHeaderFields = {
	payment_date: z
		.string()
		.min(1, "Vui lòng chọn ngày chi")
		.refine((v) => v <= todayVN(), "Ngày chi không được sau hôm nay"),
	method: z.enum(PAYMENT_METHODS, "Vui lòng chọn hình thức chi"),
	reference_no: optionalTextSchema(100, "Số tham chiếu"),
	currency: z.string(),
	exchange_rate: z.string(),
	amount: decimalSchema(
		AMOUNT_LIMIT,
		"Số tiền phải lớn hơn 0, tối đa 13 chữ số phần nguyên và 2 chữ số thập phân",
	),
	notes: optionalTextSchema(2000, "Ghi chú"),
};

export function refinePaymentRate(
	v: { currency: string; exchange_rate: string },
	ctx: z.RefinementCtx,
) {
	if (v.currency !== "USD") return;
	const rate = normalizeDecimal(v.exchange_rate);
	if (!rate || !isValidDecimal(rate, RATE_LIMIT))
		ctx.addIssue({
			code: "custom",
			path: ["exchange_rate"],
			message: rate
				? "Tỉ giá phải lớn hơn 0, tối đa 9 chữ số phần nguyên và 6 chữ số thập phân"
				: "Vui lòng nhập tỉ giá cho phiếu chi USD",
		});
}
