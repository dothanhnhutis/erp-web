import { createFileRoute, redirect } from "@tanstack/react-router";
import * as z from "zod";
import { idSearchSchema } from "#/lib/list-search";

// Đường dẫn cũ: "Hàng chưa có hoá đơn" giờ là một tab của /vendor-invoices (giữ link cũ,
// bookmark, thông báo vẫn dùng được).
export const Route = createFileRoute(
	"/_adminLayout/vendor-invoices/uninvoiced",
)({
	validateSearch: z.object({
		q: z.string().max(100).optional().catch(undefined),
		vendor_id: idSearchSchema,
	}),
	beforeLoad: ({ search }) => {
		throw redirect({
			to: "/vendor-invoices",
			search: { view: "uninvoiced", q: search.q, vendor_id: search.vendor_id },
			replace: true,
		});
	},
});
