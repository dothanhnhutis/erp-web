import { useQuery } from "@tanstack/react-query";
import type React from "react";
import type { User } from "#/api/user-api";
import { authQueryOptions } from "./queries";

export const PERMISSIONS = [
	"USER_VIEW",
	"USER_CREATE",
	"USER_UPDATE",
	"USER_ROLE_ASSIGN",
	"USER_DEACTIVATE",
	"USER_SESSION_REVOKE",
	"USER_DELETE",
	"ROLE_VIEW",
	"ROLE_CREATE",
	"ROLE_UPDATE",
	"ROLE_DELETE",
	"WAREHOUSE_VIEW",
	"WAREHOUSE_CREATE",
	"WAREHOUSE_UPDATE",
	"WAREHOUSE_DELETE",
	"ITEM_VIEW",
	"ITEM_CREATE",
	"ITEM_UPDATE",
	"ITEM_DELETE",
	"VENDOR_VIEW",
	"VENDOR_CREATE",
	"VENDOR_UPDATE",
	"VENDOR_DELETE",
	"PURCHASE_ORDER_VIEW",
	"PURCHASE_ORDER_CREATE",
	"PURCHASE_ORDER_UPDATE",
	"PURCHASE_ORDER_DELETE",
	"PURCHASE_ORDER_CONFIRM",
	"STOCK_VIEW",
	"LOT_UPDATE",
	"LOT_QC",
	"STOCK_OPENING_VIEW",
	"STOCK_OPENING_CREATE",
	"STOCK_OPENING_UPDATE",
	"STOCK_OPENING_DELETE",
	"STOCK_OPENING_POST",
	"GOODS_RECEIPT_VIEW",
	"GOODS_RECEIPT_CREATE",
	"GOODS_RECEIPT_UPDATE",
	"GOODS_RECEIPT_DELETE",
	"GOODS_RECEIPT_POST",
	"STOCK_TRANSFER_VIEW",
	"STOCK_TRANSFER_CREATE",
	"STOCK_TRANSFER_UPDATE",
	"STOCK_TRANSFER_DELETE",
	"STOCK_TRANSFER_POST",
	"STOCK_ISSUE_VIEW",
	"STOCK_ISSUE_CREATE",
	"STOCK_ISSUE_UPDATE",
	"STOCK_ISSUE_DELETE",
	"STOCK_ISSUE_POST",
	"STOCK_ISSUE_WEIGH",
	"STOCK_ADJUSTMENT_VIEW",
	"STOCK_ADJUSTMENT_CREATE",
	"STOCK_ADJUSTMENT_UPDATE",
	"STOCK_ADJUSTMENT_DELETE",
	"STOCK_ADJUSTMENT_POST",
	"STOCK_COUNT_VIEW",
	"STOCK_COUNT_CREATE",
	"STOCK_COUNT_UPDATE",
	"STOCK_COUNT_DELETE",
	"STOCK_COUNT_POST",
	"INVENTORY_PERIOD_CLOSE",
	"STOCK_ALERT_RECEIVE",
	"BOM_VIEW",
	"BOM_CREATE",
	"BOM_UPDATE",
	"BOM_DELETE",
	"BOM_APPROVE",
	"PRODUCTION_ORDER_VIEW",
	"PRODUCTION_ORDER_CREATE",
	"PRODUCTION_ORDER_UPDATE",
	"PRODUCTION_ORDER_DELETE",
	"PRODUCTION_ORDER_RELEASE",
	"PRODUCTION_ORDER_COMPLETE",
	"VENDOR_INVOICE_VIEW",
	"VENDOR_INVOICE_CREATE",
	"VENDOR_INVOICE_UPDATE",
	"VENDOR_INVOICE_DELETE",
	"VENDOR_INVOICE_POST",
	"VENDOR_INVOICE_APPROVE",
	"VENDOR_PAYMENT_VIEW",
	"VENDOR_PAYMENT_CREATE",
	"VENDOR_PAYMENT_UPDATE",
	"VENDOR_PAYMENT_DELETE",
	"VENDOR_PAYMENT_APPROVE",
	"CUSTOMER_VIEW",
	"CUSTOMER_CREATE",
	"CUSTOMER_UPDATE",
	"CUSTOMER_DELETE",
	"SALES_ORDER_VIEW",
	"SALES_ORDER_CREATE",
	"SALES_ORDER_UPDATE",
	"SALES_ORDER_DELETE",
	"SALES_ORDER_CONFIRM",
	"CUSTOMER_RETURN_VIEW",
	"CUSTOMER_RETURN_CREATE",
	"CUSTOMER_RETURN_UPDATE",
	"CUSTOMER_RETURN_DELETE",
	"CUSTOMER_RETURN_POST",
	"AUDIT_LOG_VIEW",
	"LABEL_PRINT",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export type PermissionRequirement = Permission | readonly Permission[];

export function hasPermission(
	user: User | null | undefined,
	required: PermissionRequirement,
): boolean {
	if (!user) return false;
	const codes: readonly Permission[] =
		typeof required === "string" ? [required] : required;
	return codes.some((code) => user.permissions.includes(code));
}

export function usePermission(required: PermissionRequirement): boolean {
	const { data: user } = useQuery(authQueryOptions);
	return hasPermission(user, required);
}

export function Can({
	perm,
	children,
	fallback = null,
}: {
	perm: PermissionRequirement;
	children: React.ReactNode;
	fallback?: React.ReactNode;
}) {
	return usePermission(perm) ? children : fallback;
}
