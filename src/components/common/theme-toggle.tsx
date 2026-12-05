import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { type Theme, useTheme } from "#/components/context/theme-context";
import { Button } from "#/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuLabel,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";

export const themeOptions = [
	{ value: "light", label: "Sáng", icon: SunIcon },
	{ value: "dark", label: "Tối", icon: MoonIcon },
	{ value: "system", label: "Theo hệ thống", icon: MonitorIcon },
] as const satisfies readonly {
	value: Theme;
	label: string;
	icon: typeof SunIcon;
}[];

/** Nút đổi giao diện trên header: Sáng / Tối / Theo hệ thống */
export function ThemeToggle() {
	const { theme, setTheme } = useTheme();
	const current =
		themeOptions.find((o) => o.value === theme) ?? themeOptions[2];

	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				render={
					<Button
						variant="outline"
						size="icon-lg"
						aria-label={`Giao diện: ${current.label}`}
						title={`Giao diện: ${current.label}`}
					/>
				}
			>
				<current.icon />
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="w-44">
				<DropdownMenuGroup>
					<DropdownMenuLabel>Giao diện</DropdownMenuLabel>
					<DropdownMenuRadioGroup
						value={theme}
						onValueChange={(value) => setTheme(value as Theme)}
					>
						{themeOptions.map((o) => (
							<DropdownMenuRadioItem key={o.value} value={o.value}>
								<o.icon />
								{o.label}
							</DropdownMenuRadioItem>
						))}
					</DropdownMenuRadioGroup>
				</DropdownMenuGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
