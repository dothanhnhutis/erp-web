import { Label } from "#/components/ui/label";
import { Switch } from "#/components/ui/switch";
import { useWithVat } from "../vat";

export function VatSwitch({ id = "price-with-vat" }: { id?: string }) {
	const [withVat, setWithVat] = useWithVat();
	return (
		<div className="flex items-center gap-2">
			<Switch id={id} checked={withVat} onCheckedChange={setWithVat} />
			<Label htmlFor={id} className="font-normal">
				{withVat ? "Giá đã có VAT" : "Giá chưa VAT"}
			</Label>
		</div>
	);
}
