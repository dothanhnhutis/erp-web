import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type {
	ItemSpecListQuery,
	QualityDoc,
	TestReportListQuery,
} from "#/api/quality-api";

export const docKeys = (root: string) => ({
	all: [root] as const,
	lists: () => [root, "list"] as const,
	list: (query: object) => [root, "list", query] as const,
	detail: (id: string) => [root, "detail", id] as const,
});

export type DocKeys = ReturnType<typeof docKeys>;

export const releaseCheckKeys = {
	all: ["release-check"] as const,
	lot: (id: string) => [...releaseCheckKeys.all, id] as const,
};

export const qualityFileKeys = {
	doc: (doc: QualityDoc, id: string) => ["quality-files", doc, id] as const,
};

export const specKeys = docKeys("item-specs");
export const reportKeys = docKeys("test-reports");

export const companyQueryOptions = queryOptions({
	queryKey: ["company"],
	queryFn: async () => (await globalServices.company.get()).data,
	staleTime: Number.POSITIVE_INFINITY,
});

export const releaseCheckQueryOptions = (lotId: string) =>
	queryOptions({
		queryKey: releaseCheckKeys.lot(lotId),
		queryFn: async () => (await globalServices.lot.releaseCheck(lotId)).data,
	});

export const qualityFilesQueryOptions = (doc: QualityDoc, id: string) =>
	queryOptions({
		queryKey: qualityFileKeys.doc(doc, id),
		queryFn: async () => (await globalServices.qualityFile.list(doc, id)).data,
	});

export const specListQueryOptions = (query: ItemSpecListQuery) =>
	queryOptions({
		queryKey: specKeys.list(query),
		queryFn: async () => (await globalServices.itemSpec.list(query)).data,
		placeholderData: keepPreviousData,
	});

export const specDetailQueryOptions = (id: string) =>
	queryOptions({
		queryKey: specKeys.detail(id),
		queryFn: async () => (await globalServices.itemSpec.get(id)).data,
	});

export const reportListQueryOptions = (query: TestReportListQuery) =>
	queryOptions({
		queryKey: reportKeys.list(query),
		queryFn: async () => (await globalServices.testReport.list(query)).data,
		placeholderData: keepPreviousData,
	});

export const reportDetailQueryOptions = (id: string) =>
	queryOptions({
		queryKey: reportKeys.detail(id),
		queryFn: async () => (await globalServices.testReport.get(id)).data,
	});
