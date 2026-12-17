import { useQuery } from "@tanstack/react-query";
import { PencilIcon, PlusIcon } from "lucide-react";
import type { CustomerAddress } from "#/api/customer-api";
import { DeleteAction } from "#/components/common/delete-action";
import { LoadError } from "#/components/common/load-error";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { Skeleton } from "#/components/ui/skeleton";
import { usePermission } from "#/features/auth/permissions";
import { useDialogState } from "#/hooks/use-dialog-state";
import { useAddressMutations } from "../hooks";
import { customerAddressesQueryOptions } from "../queries";
import { AddressDialog } from "./address-dialog";

export function AddressesCard({ customerId }: { customerId: string }) {
	const canEdit = usePermission("CUSTOMER_UPDATE");
	const addresses = useQuery(customerAddressesQueryOptions(customerId));
	const { remove } = useAddressMutations(customerId);
	const dialog = useDialogState<CustomerAddress>();

	return (
		<Card>
			<CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
				<div className="space-y-1.5">
					<CardTitle>Địa chỉ giao hàng</CardTitle>
					<CardDescription>
						Chọn nhanh khi lập đơn bán; đơn giữ bản chụp địa chỉ lúc lập.
					</CardDescription>
				</div>
				{canEdit && (
					<Button
						variant="outline"
						disabled={!addresses.data}
						onClick={dialog.openCreate}
					>
						<PlusIcon />
						Thêm địa chỉ
					</Button>
				)}
			</CardHeader>
			<CardContent>
				{addresses.isPending ? (
					<Skeleton className="h-20 w-full rounded-2xl" />
				) : !addresses.data ? (
					<LoadError
						error={addresses.error}
						fallback="Không tải được địa chỉ giao"
						onRetry={() => addresses.refetch()}
					/>
				) : addresses.data.length === 0 ? (
					<p className="text-sm text-muted-foreground">
						Chưa có địa chỉ giao nào; đơn bán lấy địa chỉ của khách.
					</p>
				) : (
					<ul className="divide-y">
						{addresses.data.map((a) => (
							<li
								key={a.id}
								className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
							>
								<div className="min-w-0 text-sm">
									<div className="flex flex-wrap items-center gap-2 font-medium">
										{a.label}
										{a.is_default && <Badge variant="outline">Mặc định</Badge>}
									</div>
									<div className="break-words">{a.address}</div>
									{(a.contact_name || a.phone) && (
										<div className="text-xs text-muted-foreground">
											{[a.contact_name, a.phone].filter(Boolean).join(" · ")}
										</div>
									)}
								</div>
								{canEdit && (
									<div className="flex shrink-0">
										<Button
											variant="ghost"
											size="icon-sm"
											aria-label={`Sửa địa chỉ ${a.label}`}
											onClick={() => dialog.openEdit(a)}
										>
											<PencilIcon />
										</Button>
										<DeleteAction
											size="sm"
											iconOnly
											label="Xoá địa chỉ"
											title={`Xoá địa chỉ ${a.label}?`}
											description="Đơn đã lập vẫn giữ địa chỉ cũ."
											successMessage="Đã xoá địa chỉ"
											onDelete={() => remove.mutateAsync(a.id)}
										/>
									</div>
								)}
							</li>
						))}
					</ul>
				)}
			</CardContent>
			<AddressDialog
				key={dialog.key}
				open={dialog.open}
				onOpenChange={dialog.onOpenChange}
				customerId={customerId}
				address={dialog.target ?? undefined}
				defaultChecked={addresses.data?.length === 0}
			/>
		</Card>
	);
}
