import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import * as z from "zod";
import { LoadError } from "#/components/common/load-error";
import { PageHeader } from "#/components/common/page-header";
import { WarningBox } from "#/components/common/warning-box";
import { Spinner } from "#/components/ui/spinner";
import { requirePermission } from "#/features/auth/guards";
import { NewReturnForm } from "#/features/customer-returns/components/new-return-form";
import { issueDetailQueryOptions } from "#/features/stock-issues/queries";
import { idSearchSchema } from "#/lib/list-search";

export const Route = createFileRoute("/_adminLayout/customer-returns/new")({
	validateSearch: z.object({ issue_id: idSearchSchema }),
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "CUSTOMER_RETURN_CREATE"),
	component: NewCustomerReturnPage,
});

function NewCustomerReturnPage() {
	const { issue_id } = Route.useSearch();
	const issue = useQuery({
		...issueDetailQueryOptions(issue_id ?? ""),
		enabled: !!issue_id,
	});
	const returnable =
		issue.data?.issue_type === "SALE" &&
		issue.data.status === "POSTED" &&
		!!issue.data.customer;

	return (
		<div className="mx-auto w-full max-w-4xl space-y-6 p-4 md:p-6">
			<PageHeader
				back={{ to: "/customer-returns", label: "Khách trả hàng" }}
				title="Tạo phiếu khách trả hàng"
				description="Chọn phiếu xuất bán, nhập số lượng khách trả rồi ghi sổ."
			/>
			{issue.data && !returnable && (
				<WarningBox>
					Phiếu {issue.data.issue_number} không phải phiếu xuất bán đã ghi sổ
					cho khách trong danh mục. Chọn phiếu khác.
				</WarningBox>
			)}
			{issue_id && issue.isPending ? (
				<Spinner />
			) : issue_id && !issue.data ? (
				<LoadError
					error={issue.error}
					fallback="Không tải được phiếu xuất"
					onRetry={() => issue.refetch()}
				/>
			) : (
				<NewReturnForm
					key={issue_id ?? "new"}
					issue={returnable ? issue.data : undefined}
				/>
			)}
		</div>
	);
}
