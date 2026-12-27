import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { PageHeader } from "#/components/common/page-header";
import { requirePermission } from "#/features/auth/guards";
import { bomDetailQueryOptions } from "#/features/boms/queries";
import { BomStepsEditor } from "#/features/quality/components/bom-steps-editor";
import { bomStepsQueryOptions } from "#/features/quality/queries";

export const Route = createFileRoute("/_adminLayout/boms/$bomId_/steps")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "BOM_UPDATE"),
	loader: async ({ context, params }) => {
		const { queryClient } = context;
		const bom = await queryClient.fetchQuery({
			...bomDetailQueryOptions(params.bomId),
			staleTime: 0,
		});
		if (bom.status !== "DRAFT" || bom.submitted)
			throw redirect({ to: "/boms/$bomId", params });
		await queryClient.fetchQuery({
			...bomStepsQueryOptions(params.bomId),
			staleTime: 0,
		});
	},
	component: BomStepsPage,
});

function BomStepsPage() {
	const { bomId } = Route.useParams();
	const { data: bom } = useSuspenseQuery(bomDetailQueryOptions(bomId));
	const { data: steps } = useSuspenseQuery(bomStepsQueryOptions(bomId));
	const label = `${bom.item.code} v${bom.version}`;

	return (
		<div className="mx-auto w-full max-w-4xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb={`Các bước ${label}`}
				back={{ to: "/boms", label: "Công thức" }}
				title={`Các bước hồ sơ lô — ${label}`}
				description={bom.item.name}
			/>
			<BomStepsEditor key={bom.id} bom={bom} steps={steps} />
		</div>
	);
}
