import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { PencilIcon, PlusIcon, XIcon } from "lucide-react";
import { useMemo, useState } from "react";
import type { VendorItem } from "#/api/vendor-api";
import { ConfirmDialog } from "#/components/common/confirm-dialog";
import {
	copyAction,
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
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { itemTypeLabels } from "#/features/items/constants";
import { getErrorMessage } from "#/lib/form-errors";
import { useVendorItemMutations } from "../hooks";
import { vendorItemsQueryOptions } from "../queries";
import { VendorItemDialog } from "./vendor-item-dialog";

const col = createDataTableColumns<VendorItem>();

/** Hàng NCC cung cấp: phiếu mua hàng chỉ đặt được hàng có trong danh sách này */
export function VendorItemsCard({ vendorId }: { vendorId: string }) {
	const canEdit = usePermission("VENDOR_UPDATE");
	const canViewItems = usePermission("ITEM_VIEW");
	const [q, setQ] = useState<string>();
	const [page, setPage] = useState(1);
	// Hộp thoại thêm (`"new"`) / sửa (dòng đang sửa); dòng đang chờ xác nhận bỏ
	const [editing, setEditing] = useState<VendorItem | "new" | null>(null);
	const [removing, setRemoving] = useState<VendorItem | null>(null);

	const list = useQuery(
		vendorItemsQueryOptions(vendorId, { q, page, page_size: 20 }),
	);
	const { remove } = useVendorItemMutations(vendorId);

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
				col.accessor((row) => row.vendor_item_code ?? "—", {
					id: "vendor_item_code",
					header: "Mã của NCC",
					meta: { className: "font-mono text-xs" },
				}),
				col.accessor((row) => row.vendor_item_name ?? "—", {
					id: "vendor_item_name",
					header: "Tên của NCC",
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
								meta: { className: "w-20 text-right" },
								cell: ({ row: { original: row } }) => (
									<div className="flex justify-end">
										<Button
											variant="ghost"
											size="icon-sm"
											aria-label={`Sửa ${row.item.code}`}
											title="Sửa mã / tên của NCC"
											onClick={() => setEditing(row)}
										>
											<PencilIcon />
										</Button>
										<Button
											variant="ghost"
											size="icon-sm"
											aria-label={`Bỏ ${row.item.code}`}
											title="Bỏ khỏi danh sách"
											onClick={() => setRemoving(row)}
										>
											<XIcon />
										</Button>
									</div>
								),
							}),
						]
					: []),
			]),
		[canViewItems, canEdit],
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
						<Button className="sm:ml-auto" onClick={() => setEditing("new")}>
							<PlusIcon />
							Thêm hàng
						</Button>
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
					rowActions={(row) => [
						copyAction("mã hàng", row.item.code),
						!!row.vendor_item_code &&
							copyAction("mã của NCC", row.vendor_item_code),
						canEdit && {
							label: "Sửa mã / tên của NCC",
							icon: PencilIcon,
							onSelect: () => setEditing(row),
							separated: true,
						},
						canEdit && {
							label: "Bỏ khỏi danh sách",
							icon: XIcon,
							variant: "destructive",
							onSelect: () => setRemoving(row),
						},
					]}
					emptyMessage={q ? "Không có hàng nào khớp" : "Chưa khai báo hàng nào"}
				/>
			</CardContent>

			{editing && (
				<VendorItemDialog
					// key: mở dòng khác → form nạp lại giá trị
					key={editing === "new" ? "new" : editing.item.id}
					open
					onOpenChange={(open) => !open && setEditing(null)}
					vendorId={vendorId}
					row={editing === "new" ? undefined : editing}
				/>
			)}

			<ConfirmDialog
				open={!!removing}
				onOpenChange={(open) => !open && setRemoving(null)}
				title={`Bỏ ${removing?.item.code ?? ""} khỏi danh sách hàng của NCC?`}
				description="Phiếu mua hàng của NCC này sẽ không đặt được hàng này nữa, và phiếu nháp đang có hàng này sẽ không xác nhận được. Phiếu đã xác nhận không bị ảnh hưởng."
				confirmLabel="Bỏ khỏi danh sách"
				destructive
				onConfirm={async () => {
					if (!removing) return;
					try {
						await remove.mutateAsync(removing.item.id);
						toast.add({
							type: "success",
							title: `Đã bỏ ${removing.item.code} khỏi danh sách`,
						});
					} catch (error) {
						toast.add({ type: "error", title: getErrorMessage(error) });
						throw error;
					}
				}}
			/>
		</Card>
	);
}
