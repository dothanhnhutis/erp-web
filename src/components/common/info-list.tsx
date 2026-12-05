import type React from "react";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { cn } from "#/lib/utils";

export type InfoItem = {
	label: string;
	value: React.ReactNode;
	/** Chiếm cả hàng (ghi chú, diễn giải dài) */
	wide?: boolean;
};

const empty = (v: React.ReactNode) => v == null || v === "" || v === false;

/** Danh sách nhãn – giá trị dạng lưới (xem thông tin, không sửa); giá trị trống → "—" */
export function InfoList({
	items,
	className,
}: {
	items: (InfoItem | null | false | undefined)[];
	className?: string;
}) {
	return (
		<dl
			className={cn(
				"grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3",
				className,
			)}
		>
			{items.filter(Boolean).map((item) => {
				const { label, value, wide } = item as InfoItem;
				return (
					<div
						key={label}
						className={cn("min-w-0", wide && "sm:col-span-2 lg:col-span-3")}
					>
						<dt className="text-xs text-muted-foreground">{label}</dt>
						<dd className="mt-0.5 text-sm break-words whitespace-pre-line">
							{empty(value) ? "—" : value}
						</dd>
					</div>
				);
			})}
		</dl>
	);
}

/** Thẻ thông tin phần đầu chứng từ khi không sửa được (đã ghi sổ / đã huỷ / không có quyền) */
export function InfoCard({
	title,
	description,
	items,
}: {
	title: string;
	description?: React.ReactNode;
	items: (InfoItem | null | false | undefined)[];
}) {
	return (
		<Card>
			<CardHeader>
				<CardTitle>{title}</CardTitle>
				{description && <CardDescription>{description}</CardDescription>}
			</CardHeader>
			<CardContent>
				<InfoList items={items} />
			</CardContent>
		</Card>
	);
}
