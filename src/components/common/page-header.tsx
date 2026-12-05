import { Link, type LinkProps } from "@tanstack/react-router";
import { ArrowLeftIcon } from "lucide-react";
import type React from "react";
import { buttonVariants } from "#/components/ui/button";
import { useSetDocCrumb } from "#/hooks/use-doc-crumb";

/** Tiêu đề trang: nút quay lại (tuỳ chọn) + tiêu đề + mô tả + các nút hành động bên phải */
export function PageHeader({
	title,
	description,
	actions,
	back,
	crumb,
}: {
	title: React.ReactNode;
	/** Trang chi tiết: tên ngắn thay chữ "Chi tiết" ở cuối breadcrumb (vd số chứng từ) */
	crumb?: string;
	description?: React.ReactNode;
	actions?: React.ReactNode;
	back?: { to: LinkProps["to"]; label: string };
}) {
	useSetDocCrumb(crumb);
	return (
		<div className="space-y-2">
			{back && (
				<Link
					to={back.to}
					className={buttonVariants({
						variant: "link",
						size: "sm",
						className: "h-auto px-0 text-muted-foreground",
					})}
				>
					<ArrowLeftIcon />
					{back.label}
				</Link>
			)}
			<div className="flex flex-wrap items-start justify-between gap-4">
				<div className="min-w-0 space-y-1">
					<h1 className="text-2xl font-bold">{title}</h1>
					{description && (
						<div className="text-sm text-muted-foreground">{description}</div>
					)}
				</div>
				{actions && (
					<div className="flex flex-wrap items-center gap-2">{actions}</div>
				)}
			</div>
		</div>
	);
}
