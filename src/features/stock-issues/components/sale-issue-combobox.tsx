import globalServices from "#/api/global";
import type { StockIssue } from "#/api/stock-issue-api";
import {
	EntityCombobox,
	type EntityComboboxProps,
} from "#/components/common/entity-combobox";
import { formatDateTime } from "#/lib/format";
import { issueKeys } from "../queries";

export type SaleIssueOption = Pick<StockIssue, "id" | "issue_number"> &
	Partial<StockIssue>;

export function SaleIssueCombobox({
	placeholder = "Chọn phiếu xuất bán đã ghi sổ...",
	...props
}: Pick<
	EntityComboboxProps<SaleIssueOption>,
	| "value"
	| "onChange"
	| "placeholder"
	| "disabled"
	| "clearable"
	| "id"
	| "invalid"
	| "className"
>) {
	return (
		<EntityCombobox<SaleIssueOption>
			{...props}
			placeholder={placeholder}
			queryKey={[...issueKeys.all, "picker", "posted-sale"]}
			queryFn={async (q) =>
				(
					await globalServices.stockIssue.list({
						q: q || undefined,
						issue_type: "SALE",
						status: "POSTED",
						page_size: 20,
					})
				).data.items
			}
			getId={(x) => x.id}
			getLabel={(x) => x.issue_number}
			isItemDisabled={(x) => !x.customer}
			renderItem={(x) => (
				<span className="flex w-full items-baseline justify-between gap-3">
					<span className="flex min-w-0 flex-col">
						<span className="font-mono text-sm">{x.issue_number}</span>
						<span className="text-xs break-words text-muted-foreground">
							{x.customer?.name ?? "Phiếu cũ chưa gắn khách hàng"}
						</span>
					</span>
					<span className="shrink-0 text-xs text-muted-foreground">
						{formatDateTime(x.issued_at)}
					</span>
				</span>
			)}
		/>
	);
}
