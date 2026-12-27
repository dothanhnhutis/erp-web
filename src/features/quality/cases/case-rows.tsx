import { type AnyFormApi, Field } from "@tanstack/react-form";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { Button } from "#/components/ui/button";
import { CaseFieldInput } from "./case-field-input";
import { type CaseField, type CaseRow, newRow } from "./fields";

export function CaseRows({ def, form }: { def: CaseField; form: AnyFormApi }) {
	if (!def.rows) return null;
	const { noun, max, fields } = def.rows;
	return (
		<Field form={form} name={def.name} mode="array">
			{(list) => {
				const rows = list.state.value as CaseRow[];
				return (
					<div className="space-y-3 sm:col-span-2">
						{rows.length === 0 && (
							<p className="text-sm text-muted-foreground">
								{def.description ?? `Chưa có ${noun} nào.`}
							</p>
						)}
						{rows.map((row, i) => (
							<div key={row.key} className="space-y-3 rounded-2xl border p-3">
								<div className="flex items-center justify-between gap-2">
									<span className="text-sm font-medium first-letter:uppercase">
										{noun} {i + 1}
									</span>
									<Button
										type="button"
										variant="ghost"
										size="icon-sm"
										aria-label={`Xoá ${noun} ${i + 1}`}
										onClick={() => list.removeValue(i)}
									>
										<Trash2Icon />
									</Button>
								</div>
								<div className="grid gap-4 sm:grid-cols-2">
									{fields.map((f) => (
										<Field
											key={f.name}
											form={form}
											name={`${def.name}[${i}].${f.name}`}
										>
											{(field) => (
												<CaseFieldInput def={f} field={field} form={form} />
											)}
										</Field>
									))}
								</div>
							</div>
						))}
						<Button
							type="button"
							variant="outline"
							disabled={rows.length >= max}
							onClick={() => list.pushValue(newRow(fields))}
						>
							<PlusIcon />
							Thêm {noun}
						</Button>
					</div>
				);
			}}
		</Field>
	);
}
