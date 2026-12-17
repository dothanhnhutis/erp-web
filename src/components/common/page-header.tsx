import { Link, type LinkProps } from "@tanstack/react-router";
import { ArrowLeftIcon } from "lucide-react";
import type React from "react";
import { buttonVariants } from "#/components/ui/button";
import { useSetDocCrumb } from "#/hooks/use-doc-crumb";

export function PageHeader({
	title,
	description,
	actions,
	back,
	crumb,
}: {
	title: React.ReactNode;
	crumb?: string;
	description?: React.ReactNode;
	actions?: React.ReactNode;
	back?: Pick<LinkProps, "to" | "params" | "search"> & { label: string };
}) {
	useSetDocCrumb(crumb);
	return (
		<div className="space-y-2">
			{back && (
				<Link
					to={back.to}
					params={back.params}
					search={back.search}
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
