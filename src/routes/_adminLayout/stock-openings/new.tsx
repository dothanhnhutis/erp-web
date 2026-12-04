import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "#/components/common/page-header";
import { requirePermission } from "#/features/auth/guards";
import { OpeningHeaderForm } from "#/features/stock-openings/components/opening-header-form";

export const Route = createFileRoute("/_adminLayout/stock-openings/new")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_OPENING_CREATE"),
	component: NewStockOpeningPage,
});

function NewStockOpeningPage() {
	return (
		<div className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-6">
			<PageHeader
				back={{ to: "/stock-openings", label: "Tồn đầu kỳ" }}
				title="Tạo phiếu tồn đầu kỳ"
				description="Tạo phiếu nháp trước, sau đó thêm các dòng tồn và ghi sổ."
			/>
			<OpeningHeaderForm />
		</div>
	);
}
