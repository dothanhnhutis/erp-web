import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
	BoxesIcon,
	ClipboardListIcon,
	FactoryIcon,
	FlaskConicalIcon,
} from "lucide-react";
import * as z from "zod";
import { DeleteAction } from "#/components/common/delete-action";
import { PageHeader } from "#/components/common/page-header";
import { ActiveBadge, StatusBadge } from "#/components/common/status-badge";
import { buttonVariants } from "#/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { requirePermission } from "#/features/auth/guards";
import { usePermission } from "#/features/auth/permissions";
import { PriceHistoryCard } from "#/features/item-prices/components/price-history-card";
import { ConversionsCard } from "#/features/items/components/conversions-card";
import { DocumentsCard } from "#/features/items/components/documents-card";
import { ImagesCard } from "#/features/items/components/images-card";
import { ItemForm } from "#/features/items/components/item-form";
import { itemTypeMap } from "#/features/items/constants";
import { useDeleteItem } from "#/features/items/hooks";
import { itemName, originalItemName } from "#/features/items/item-name";
import { itemDetailQueryOptions } from "#/features/items/queries";
import { formatDateTime } from "#/lib/format";

const TABS = ["info", "units", "images", "documents", "prices"] as const;
type Tab = (typeof TABS)[number];

export const Route = createFileRoute("/_adminLayout/items/$itemId")({
	validateSearch: z.object({
		tab: z.enum(TABS).optional().catch(undefined),
	}),
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "ITEM_VIEW"),
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(itemDetailQueryOptions(params.itemId)),
	component: ItemDetailPage,
});

function ItemDetailPage() {
	const { itemId } = Route.useParams();
	const { tab = "info" } = Route.useSearch();
	const navigate = useNavigate();
	const routeNavigate = Route.useNavigate();
	const { data: item } = useSuspenseQuery(itemDetailQueryOptions(itemId));
	const canDelete = usePermission("ITEM_DELETE");
	const canViewStock = usePermission("STOCK_VIEW");
	const canViewBom = usePermission("BOM_VIEW");
	const canViewOrders = usePermission("PRODUCTION_ORDER_VIEW");
	const canViewPrices = usePermission("PURCHASE_ORDER_VIEW");
	const producible = ["SEMI_FINISHED", "FINISHED_GOOD"].includes(
		item.item_type,
	);
	const bomSearch = producible
		? { item_id: item.id }
		: { component_item_id: item.id };
	const orderSearch = producible
		? { item_id: item.id }
		: { material_item_id: item.id };
	const remove = useDeleteItem();

	return (
		<div className="mx-auto w-full max-w-5xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb={item.code}
				back={{ to: "/items", label: "Hàng hoá" }}
				title={
					<span className="flex flex-wrap items-center gap-3">
						{itemName(item)}
						<StatusBadge status={item.item_type} map={itemTypeMap} />
						<ActiveBadge active={item.is_active} />
					</span>
				}
				description={
					<span>
						<span className="font-mono">{item.code}</span>
						{originalItemName(item) && ` · Tên gốc: ${originalItemName(item)}`}{" "}
						· Đơn vị chính {item.base_uom.code}
					</span>
				}
				actions={
					<>
						{canViewStock && item.is_stock_tracked && (
							<>
								<Link
									to="/stock/balances"
									search={{ item_id: item.id }}
									className={buttonVariants({ variant: "outline" })}
								>
									<BoxesIcon />
									Tồn kho
								</Link>
								<Link
									to="/stock/card"
									search={{ item_id: item.id }}
									className={buttonVariants({ variant: "outline" })}
								>
									<ClipboardListIcon />
									Thẻ kho
								</Link>
							</>
						)}
						{canViewBom && (
							<Link
								to="/boms"
								search={bomSearch}
								title={
									producible
										? "Công thức làm ra hàng này"
										: "Công thức dùng hàng này"
								}
								className={buttonVariants({ variant: "outline" })}
							>
								<FlaskConicalIcon />
								Công thức
							</Link>
						)}
						{canViewOrders && (
							<Link
								to="/production-orders"
								search={orderSearch}
								title={
									producible
										? "Lệnh sản xuất làm ra hàng này"
										: "Lệnh sản xuất dùng hàng này"
								}
								className={buttonVariants({ variant: "outline" })}
							>
								<FactoryIcon />
								Lệnh SX
							</Link>
						)}
						{canDelete && (
							<DeleteAction
								variant="outline"
								label="Xoá hàng hoá"
								title={`Xoá hàng hoá ${item.code}?`}
								description="Chỉ xoá được hàng chưa được sử dụng ở chứng từ nào. Hàng đã dùng hãy tắt thay vì xoá."
								successMessage="Đã xoá hàng hoá"
								onDelete={() => remove.mutateAsync(item.id)}
								onDeleted={() => navigate({ to: "/items", replace: true })}
							/>
						)}
					</>
				}
			/>

			<Tabs
				value={tab}
				onValueChange={(next) =>
					routeNavigate({
						search: { tab: next === "info" ? undefined : (next as Tab) },
						replace: true,
					})
				}
			>
				<TabsList>
					<TabsTrigger value="info">Thông tin</TabsTrigger>
					<TabsTrigger value="units">Đơn vị ({item.units.length})</TabsTrigger>
					<TabsTrigger value="images">Ảnh ({item.images.length})</TabsTrigger>
					<TabsTrigger value="documents">Tài liệu</TabsTrigger>
					{canViewPrices && <TabsTrigger value="prices">Giá</TabsTrigger>}
				</TabsList>
				<TabsContent value="info" className="pt-4">
					<ItemForm key={item.updated_at} item={item} />
				</TabsContent>
				<TabsContent value="units" className="pt-4">
					<ConversionsCard item={item} />
				</TabsContent>
				<TabsContent value="images" className="pt-4">
					<ImagesCard item={item} />
				</TabsContent>
				<TabsContent value="documents" className="pt-4">
					<DocumentsCard itemId={item.id} />
				</TabsContent>
				{canViewPrices && (
					<TabsContent value="prices" className="pt-4">
						<PriceHistoryCard itemId={item.id} />
					</TabsContent>
				)}
			</Tabs>

			<p className="text-xs text-muted-foreground">
				Tạo lúc {formatDateTime(item.created_at)} · Cập nhật lúc{" "}
				{formatDateTime(item.updated_at)}
			</p>
		</div>
	);
}
