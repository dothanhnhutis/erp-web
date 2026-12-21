import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import * as z from "zod";
import { LoadError } from "#/components/common/load-error";
import { PageHeader } from "#/components/common/page-header";
import { WarningBox } from "#/components/common/warning-box";
import { Skeleton } from "#/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { requirePermission } from "#/features/auth/guards";
import { CiCreateForm } from "#/features/customer-invoices/components/ci-create-form";
import { CiCreditForm } from "#/features/customer-invoices/components/ci-credit-form";
import {
	CUSTOMER_INVOICE_KINDS,
	kindLabels,
} from "#/features/customer-invoices/constants";
import { ciDetailQueryOptions } from "#/features/customer-invoices/queries";
import { customerQueryOptions } from "#/features/customers/queries";
import { enumSearch, idSearchSchema } from "#/lib/list-search";

export const Route = createFileRoute("/_adminLayout/customer-invoices/new")({
	validateSearch: z.object({
		kind: enumSearch(CUSTOMER_INVOICE_KINDS),
		customer_id: idSearchSchema,
		original_id: idSearchSchema,
	}),
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "CUSTOMER_INVOICE_CREATE"),
	component: NewCustomerInvoicePage,
});

const descriptions = {
	INVOICE:
		"Lập hoá đơn cho hàng đã giao theo phiếu xuất bán; ký hiệu / số hoá đơn lấy từ phần mềm hoá đơn điện tử.",
	OPENING:
		"Nhập khoản khách còn nợ từ trước khi dùng phần mềm để theo dõi thu tiền và tuổi nợ.",
	CREDIT_NOTE:
		"Giảm trừ cho hoá đơn bán đã ghi sổ khi khách trả hàng hoặc được giảm giá.",
};

function NewCustomerInvoicePage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const kind = search.kind ?? "INVOICE";

	return (
		<div className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-6">
			<PageHeader
				back={{ to: "/customer-invoices", label: "Hoá đơn bán" }}
				title={`Tạo ${kindLabels[kind].toLocaleLowerCase("vi-VN")}`}
				description={descriptions[kind]}
			/>
			{kind === "CREDIT_NOTE" ? (
				<NewCreditNote originalId={search.original_id} />
			) : (
				<>
					<Tabs
						value={kind}
						onValueChange={(next) =>
							navigate({
								search: {
									kind: next === "OPENING" ? "OPENING" : undefined,
									customer_id: search.customer_id,
								},
								replace: true,
							})
						}
					>
						<TabsList>
							<TabsTrigger value="INVOICE">{kindLabels.INVOICE}</TabsTrigger>
							<TabsTrigger value="OPENING">{kindLabels.OPENING}</TabsTrigger>
						</TabsList>
					</Tabs>
					<NewDebtDoc kind={kind} customerId={search.customer_id} />
				</>
			)}
		</div>
	);
}

function NewDebtDoc({
	kind,
	customerId,
}: {
	kind: "INVOICE" | "OPENING";
	customerId: string | undefined;
}) {
	const customer = useQuery({
		...customerQueryOptions(customerId ?? ""),
		enabled: !!customerId,
		retry: false,
	});
	if (customerId && customer.isPending)
		return <Skeleton className="h-96 w-full rounded-2xl" />;
	return (
		<CiCreateForm
			key={`${kind}-${customer.data?.id ?? "blank"}`}
			kind={kind}
			initialCustomer={customer.data}
		/>
	);
}

function NewCreditNote({ originalId }: { originalId: string | undefined }) {
	const original = useQuery({
		...ciDetailQueryOptions(originalId ?? ""),
		enabled: !!originalId,
	});
	if (!originalId)
		return (
			<WarningBox>
				Mở hoá đơn bán đã ghi sổ rồi bấm “Lập điều chỉnh giảm”.
			</WarningBox>
		);
	if (original.isPending)
		return <Skeleton className="h-96 w-full rounded-2xl" />;
	if (!original.data)
		return (
			<LoadError
				error={original.error}
				fallback="Không tải được hoá đơn gốc"
				onRetry={() => original.refetch()}
			/>
		);
	if (original.data.kind !== "INVOICE" || original.data.status !== "POSTED")
		return (
			<WarningBox>
				Chỉ lập điều chỉnh giảm cho hoá đơn bán đã ghi sổ.
			</WarningBox>
		);
	return <CiCreditForm original={original.data} />;
}
