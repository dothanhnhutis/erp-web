import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { PrinterIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import * as z from "zod";
import globalServices from "#/api/global";
import { PartySummary } from "#/components/common/code-name";
import { DateRangePicker } from "#/components/common/date-pickers";
import { ExportButton } from "#/components/common/export-button";
import { LoadError } from "#/components/common/load-error";
import { PageHeader } from "#/components/common/page-header";
import { Button } from "#/components/ui/button";
import { Skeleton } from "#/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { requirePermission } from "#/features/auth/guards";
import { usePermission } from "#/features/auth/permissions";
import { StatementSheet } from "#/features/customer-statement/components/statement-sheet";
import {
	resolvePeriod,
	STATEMENT_CURRENCIES,
} from "#/features/customer-statement/statement";
import { statementQueryOptions } from "#/features/receivables/queries";
import { todayVN } from "#/lib/format";
import { enumSearch } from "#/lib/list-search";
import { getPrintRoot } from "#/lib/print-root";

const dateSchema = z.iso.date().optional().catch(undefined);

export const Route = createFileRoute(
	"/_adminLayout/customers/$customerId_/statement",
)({
	validateSearch: z.object({
		from: dateSchema,
		to: dateSchema,
		currency: enumSearch(STATEMENT_CURRENCIES),
	}),
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "CUSTOMER_RECEIPT_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, params, deps }) => {
		void context.queryClient.prefetchQuery(
			statementQueryOptions(params.customerId, {
				...resolvePeriod(deps, todayVN()),
				currency: deps.currency ?? "VND",
			}),
		);
	},
	component: CustomerStatementPage,
});

function CustomerStatementPage() {
	const { customerId } = Route.useParams();
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const canViewCustomer = usePermission("CUSTOMER_VIEW");
	const today = todayVN();
	const period = resolvePeriod(search, today);
	const currency = search.currency ?? "VND";
	const query = { ...period, currency };
	const statement = useQuery(statementQueryOptions(customerId, query));
	const data = statement.data;
	const [printing, setPrinting] = useState(false);

	useEffect(() => {
		if (!printing) return;
		const done = () => setPrinting(false);
		window.addEventListener("afterprint", done, { once: true });
		const timer = window.setTimeout(() => window.print(), 50);
		return () => {
			window.clearTimeout(timer);
			window.removeEventListener("afterprint", done);
		};
	}, [printing]);

	const setSearch = (patch: Partial<typeof search>) =>
		navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true });

	return (
		<div className="mx-auto w-full max-w-5xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb="Đối chiếu công nợ"
				back={
					canViewCustomer
						? {
								to: "/customers/$customerId",
								params: { customerId },
								search: { tab: "receivables" },
								label: data?.customer.name ?? "Khách hàng",
							}
						: { to: "/receivables", label: "Công nợ khách hàng" }
				}
				title="Biên bản đối chiếu công nợ"
				description={
					data ? (
						<PartySummary name={data.customer.name} code={data.customer.code} />
					) : (
						"Đối chiếu phát sinh nợ, có và số dư với khách hàng trong kỳ."
					)
				}
				actions={
					<>
						<ExportButton
							fallbackName="doi-chieu-cong-no.xlsx"
							fetchFile={() =>
								globalServices.customer.exportStatement(customerId, query)
							}
						/>
						<Button disabled={!data} onClick={() => setPrinting(true)}>
							<PrinterIcon />
							In biên bản
						</Button>
					</>
				}
			/>

			<div className="flex flex-wrap items-center gap-2">
				<DateRangePicker
					aria-label="Kỳ đối chiếu"
					className="w-full sm:w-64"
					from={period.from}
					to={period.to}
					requireBoth
					onChange={({ from, to }) => setSearch({ from, to })}
				/>
				<Tabs
					value={currency}
					onValueChange={(next) =>
						setSearch({ currency: next === "VND" ? undefined : "USD" })
					}
				>
					<TabsList>
						{STATEMENT_CURRENCIES.map((c) => (
							<TabsTrigger key={c} value={c}>
								{c}
							</TabsTrigger>
						))}
					</TabsList>
				</Tabs>
				{data && data.currencies.length > 0 && (
					<span className="text-xs text-muted-foreground">
						Khách có phát sinh: {data.currencies.join(", ")}
					</span>
				)}
			</div>

			{statement.isPending ? (
				<Skeleton className="h-[60vh] w-full rounded-2xl" />
			) : !data ? (
				<LoadError
					error={statement.error}
					fallback="Không tải được biên bản đối chiếu"
					onRetry={() => statement.refetch()}
				/>
			) : (
				<div className="overflow-x-auto rounded-2xl border bg-muted/40 p-4">
					<div className="mx-auto w-[210mm] min-w-[210mm] bg-white px-[15mm] py-[12mm] shadow-sm">
						<StatementSheet statement={data} />
					</div>
				</div>
			)}

			{printing &&
				data &&
				createPortal(
					<>
						<style>
							{"@page { size: A4 portrait; margin: 12mm 12mm 14mm; }"}
						</style>
						<StatementSheet statement={data} />
					</>,
					getPrintRoot(),
				)}
		</div>
	);
}
