import { createFileRoute } from "@tanstack/react-router";
import { CheckIcon } from "lucide-react";
import { themeOptions } from "#/components/common/theme-toggle";
import { useTheme } from "#/components/context/theme-context";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { cn } from "#/lib/utils";

export const Route = createFileRoute("/_userLayout/settings/appearance")({
	component: AppearancePage,
});

/** Hình thu nhỏ của một giao diện (hệ thống = nửa sáng nửa tối) */
function Preview({ value }: { value: (typeof themeOptions)[number]["value"] }) {
	const pane = (dark: boolean) => (
		<div
			className={cn(
				"flex h-full flex-1 flex-col gap-1.5 p-2",
				dark ? "bg-zinc-900" : "bg-zinc-100",
			)}
		>
			<div
				className={cn(
					"h-2 w-2/3 rounded",
					dark ? "bg-zinc-600" : "bg-zinc-300",
				)}
			/>
			<div
				className={cn("flex-1 rounded-md", dark ? "bg-zinc-800" : "bg-white")}
			/>
		</div>
	);
	return (
		<div className="flex h-20 overflow-hidden rounded-xl ring-1 ring-foreground/10">
			{value === "system" ? (
				<>
					{pane(false)}
					{pane(true)}
				</>
			) : (
				pane(value === "dark")
			)}
		</div>
	);
}

function AppearancePage() {
	const { theme, setTheme } = useTheme();
	return (
		<Card>
			<CardHeader>
				<CardTitle>Giao diện</CardTitle>
				<CardDescription>
					Chọn sáng, tối hoặc theo cài đặt của hệ điều hành. Lựa chọn lưu trên
					trình duyệt này.
				</CardDescription>
			</CardHeader>
			<CardContent>
				<fieldset className="grid gap-3 sm:grid-cols-3">
					<legend className="sr-only">Giao diện</legend>
					{themeOptions.map((o) => {
						const active = theme === o.value;
						return (
							<label
								key={o.value}
								className={cn(
									"cursor-pointer space-y-2 rounded-2xl border p-2 transition-colors hover:bg-muted/50 has-focus-visible:ring-3 has-focus-visible:ring-ring/30",
									active && "border-primary ring-1 ring-primary",
								)}
							>
								<input
									type="radio"
									name="theme"
									value={o.value}
									checked={active}
									onChange={() => setTheme(o.value)}
									className="sr-only"
								/>
								<Preview value={o.value} />
								<span className="flex items-center gap-2 px-1 text-sm font-medium">
									<o.icon className="size-4" />
									{o.label}
									{active && <CheckIcon className="ml-auto size-4" />}
								</span>
							</label>
						);
					})}
				</fieldset>
			</CardContent>
		</Card>
	);
}
