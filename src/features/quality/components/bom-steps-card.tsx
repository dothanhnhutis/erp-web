import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { PencilIcon } from "lucide-react";
import type { Bom } from "#/api/bom-api";
import { buttonVariants } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { Skeleton } from "#/components/ui/skeleton";
import { criterionLimit, STEP_SECTIONS, stepSectionLabels } from "../constants";
import { bomStepsQueryOptions } from "../queries";

export function BomStepsCard({
	bom,
	editable,
}: {
	bom: Pick<Bom, "id">;
	editable: boolean;
}) {
	const { data: steps, isPending } = useQuery(bomStepsQueryOptions(bom.id));
	return (
		<Card>
			<CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
				<div className="space-y-1.5">
					<CardTitle>Các bước hồ sơ lô</CardTitle>
					<CardDescription>
						Việc phải ghi và kiểm khi sản xuất theo công thức này.
					</CardDescription>
				</div>
				{editable && (
					<Link
						to="/boms/$bomId/steps"
						params={{ bomId: bom.id }}
						className={buttonVariants({ variant: "outline" })}
					>
						<PencilIcon />
						Sửa các bước
					</Link>
				)}
			</CardHeader>
			<CardContent className="space-y-4">
				{isPending && <Skeleton className="h-16 w-full" />}
				{steps?.length === 0 && (
					<p className="text-sm text-muted-foreground">
						Chưa khai báo. Hồ sơ lô sẽ dùng các bước chung: kiểm tra trước khi
						sản xuất và từng pha.
					</p>
				)}
				{STEP_SECTIONS.map((section) => {
					const rows = steps?.filter((s) => s.section === section) ?? [];
					if (rows.length === 0) return null;
					return (
						<section key={section} className="space-y-2">
							<h3 className="text-sm font-medium">
								{stepSectionLabels[section]}
							</h3>
							<ol className="list-decimal space-y-1.5 pl-5 text-sm">
								{rows.map((s) => (
									<li key={`${s.name}:${criterionLimit(s)}:${s.method}`}>
										<span className="font-medium">{s.name}</span>:{" "}
										{criterionLimit(s)}
										{s.method && (
											<span className="text-muted-foreground">
												{" "}
												· {s.method}
											</span>
										)}
									</li>
								))}
							</ol>
						</section>
					);
				})}
			</CardContent>
		</Card>
	);
}
