import type { Criterion, ItemSpecDetail } from "#/api/quality-api";
import { InfoCard } from "#/components/common/info-list";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "#/components/ui/table";
import { criterionLimit } from "../constants";
import {
	createdSignature,
	QualitySheet,
	SheetSection,
	SheetTable,
} from "./quality-sheet";

export function CriteriaTable({ criteria }: { criteria: Criterion[] }) {
	return (
		<Table>
			<TableHeader>
				<TableRow>
					<TableHead className="w-10">#</TableHead>
					<TableHead>Chỉ tiêu</TableHead>
					<TableHead>Yêu cầu</TableHead>
					<TableHead>Phương pháp thử</TableHead>
				</TableRow>
			</TableHeader>
			<TableBody>
				{criteria.map((c, i) => (
					<TableRow key={c.name}>
						<TableCell>{i + 1}</TableCell>
						<TableCell className="font-medium whitespace-normal">
							{c.name}
						</TableCell>
						<TableCell className="whitespace-normal">
							{criterionLimit(c)}
						</TableCell>
						<TableCell className="whitespace-normal text-muted-foreground">
							{c.method ?? "—"}
						</TableCell>
					</TableRow>
				))}
			</TableBody>
		</Table>
	);
}

export function SpecView({ spec }: { spec: ItemSpecDetail }) {
	return (
		<div className="space-y-6">
			<InfoCard
				title="Thông tin chung"
				items={[
					{ label: "Cách lấy mẫu", value: spec.sampling, wide: true },
					{ label: "Ghi chú", value: spec.notes, wide: true },
				]}
			/>
			<Card>
				<CardHeader>
					<CardTitle>Chỉ tiêu</CardTitle>
					<CardDescription>
						Phiếu kiểm nghiệm của lô lấy đúng các chỉ tiêu này lúc lập phiếu.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<CriteriaTable criteria={spec.criteria} />
				</CardContent>
			</Card>
		</div>
	);
}

export function SpecSheet({ spec }: { spec: ItemSpecDetail }) {
	return (
		<QualitySheet
			title="Tiêu chuẩn chất lượng"
			number={`${spec.item.code} v${spec.version}`}
			info={[
				["Hàng hoá", spec.item.name],
				["Mã hàng", spec.item.code],
			]}
			signatures={[
				{ title: "Người lập", signature: createdSignature(spec) },
				{ title: "Người duyệt", signature: spec.approved },
			]}
		>
			{spec.sampling && (
				<SheetSection title="Cách lấy mẫu">{spec.sampling}</SheetSection>
			)}
			<SheetTable
				columns={[
					{ label: "STT", width: "10mm", align: "center" },
					{ label: "Chỉ tiêu" },
					{ label: "Yêu cầu" },
					{ label: "Phương pháp thử" },
				]}
				rows={spec.criteria.map((c, i) => ({
					key: i,
					cells: [i + 1, c.name, criterionLimit(c), c.method],
				}))}
			/>
			{spec.notes && <SheetSection title="Ghi chú">{spec.notes}</SheetSection>}
		</QualitySheet>
	);
}
