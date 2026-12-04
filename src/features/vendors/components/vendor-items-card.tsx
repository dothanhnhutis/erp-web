import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { PlusIcon, XIcon } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import type { VendorItem } from "#/api/vendor-api";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { SearchInput } from "#/components/common/search-input";
import { ActiveBadge } from "#/components/common/status-badge";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { Spinner } from "#/components/ui/spinner";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import {
	ItemCombobox,
	type ItemOption,
} from "#/features/items/components/item-combobox";
import { itemTypeLabels } from "#/features/items/constants";
import { getErrorMessage } from "#/lib/form-errors";
import { useVendorItemMutations } from "../hooks";
import { vendorItemsQueryOptions } from "../queries";

const col = createDataTableColumns<VendorItem>();

/** Hàng NCC cung cấp: phiếu mua hàng chỉ đặt được hàng có trong danh sách này */
export function VendorItemsCard({ vendorId }: { vendorId: string }) {
	const canEdit = usePermission("VENDOR_UPDATE");
	const canViewItems = usePermission("ITEM_VIEW");
	const [q, setQ] = useState<string>();
	const [page, setPage] = useState(1);
	const [picked, setPicked] = useState<ItemOption | null>(null);

	const list = useQuery(
		vendorItemsQueryOptions(vendorId, { q, page, page_size: 20 }),
	);
	const { add, remove } = useVendorItemMutations(vendorId);

	const addItem = async () => {
		if (!picked) return;
		try {
			const { status } = await add.mutateAsync(picked.id);
			toast.add({
				type: status === 201 ? "success" : "info",
				title:
					status === 201
						? `Đã thêm ${picked.code}`
						: `${picked.code} đã có trong danh sách`,
			});
			setPicked(null);
		} catch (error) {
			toast.add({ type: "error", title: getErrorMessage(error) });
		}
	};

	const { mutateAsync: removeMutate } = remove;
	const removeItem = useCallback(
		async (row: VendorItem) => {
			try {
				await removeMutate(row.item.id);
				toast.add({
					type: "success",
					title: `Đã bỏ ${row.item.code} khỏi danh sách`,
				});
			} catch (error) {
				toast.add({ type: "error", title: getErrorMessage(error) });
			}
		},
		[removeMutate],
	);

	const columns = useMemo(
		() =>
			col.columns([
				col.display({
					id: "code",
					header: "Mã hàng",
					meta: { className: "font-mono text-xs" },
					cell: ({ row: { original: row } }) =>
						canViewItems ? (
							<Link
								to="/items/$itemId"
								params={{ itemId: row.item.id }}
								className="hover:underline"
							>
								{row.item.code}
							</Link>
						) : (
							row.item.code
						),
				}),
				col.accessor((row) => row.item.name, {
					id: "name",
					header: "Tên hàng",
				}),
				col.accessor((row) => itemTypeLabels[row.item.item_type], {
					id: "type",
					header: "Loại",
				}),
				col.accessor((row) => row.item.base_uom_code, {
					id: "uom",
					header: "ĐV chính",
				}),
				col.display({
					id: "status",
					header: "Trạng thái",
					cell: ({ row: { original: row } }) => (
						<ActiveBadge active={row.item.is_active} />
					),
				}),
				...(canEdit
					? [
							col.display({
								id: "actions",
								header: "",
								meta: { className: "w-10 text-right" },
								cell: ({ row: { original: row } }) => (
									<Button
										variant="ghost"
										size="icon-sm"
										aria-label={`Bỏ ${row.item.code}`}
										title="Bỏ khỏi danh sách"
										disabled={remove.isPending}
										onClick={() => removeItem(row)}
									>
										<XIcon />
									</Button>
								),
							}),
						]
					: []),
			]),
		[canViewItems, canEdit, remove.isPending, removeItem],
	);

	return (
		<Card>
			<CardHeader>
				<CardTitle>Hàng cung cấp</CardTitle>
				<CardDescription>
					Phiếu mua hàng của NCC này chỉ đặt được các hàng trong danh sách.
				</CardDescription>
			</CardHeader>
			<CardContent className="space-y-4">
				<div className="flex flex-wrap items-center gap-2">
					<SearchInput
						className="w-full sm:w-64"
						value={q}
						onChange={(next) => {
							setQ(next);
							setPage(1);
						}}
						placeholder="Tìm hàng trong danh sách..."
					/>
					{canEdit && canViewItems && (
						<div className="flex w-full gap-2 sm:ml-auto sm:w-auto">
							<ItemCombobox
								value={picked}
								onChange={setPicked}
								// Hàng không quản lý tồn kho không mua được
								filter={{ is_stock_tracked: true }}
								placeholder="Chọn hàng để thêm..."
								className="sm:w-72"
							/>
							<Button disabled={!picked || add.isPending} onClick={addItem}>
								{add.isPending ? <Spinner /> : <PlusIcon />}
								Thêm
							</Button>
						</div>
					)}
				</div>
				<DataTable
					columns={columns}
					data={list.data?.items}
					getRowId={(row) => row.item.id}
					isLoading={list.isPending}
					isFetching={list.isFetching}
					error={list.error}
					onRetry={() => list.refetch()}
					pagination={list.data?.pagination}
					onPageChange={setPage}
					emptyMessage={q ? "Không có hàng nào khớp" : "Chưa khai báo hàng nào"}
				/>
			</CardContent>
		</Card>
	);
}
