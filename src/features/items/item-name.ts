type NamedItem = { name: string; alias?: string | null };

export const itemName = (item: NamedItem) => item.alias?.trim() || item.name;

export const originalItemName = (item: NamedItem) =>
	itemName(item) === item.name ? null : item.name;
