export type SearchParamsRecord = Record<string, string | string[] | undefined>;

export type ServerPagination = {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
};

export function readSearchParam(
  searchParams: SearchParamsRecord,
  key: string,
): string {
  const raw = searchParams[key];
  if (Array.isArray(raw)) return (raw[0] ?? "").trim();
  return typeof raw === "string" ? raw.trim() : "";
}

export function parsePaginationParams(
  searchParams: SearchParamsRecord,
  defaultPageSize = 10,
): { page: number; pageSize: number } {
  const rawPage = Number.parseInt(readSearchParam(searchParams, "page"), 10);
  const rawSize = Number.parseInt(readSearchParam(searchParams, "pageSize"), 10);

  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const pageSize =
    Number.isFinite(rawSize) && rawSize >= 5 && rawSize <= 100
      ? rawSize
      : defaultPageSize;

  return { page, pageSize };
}

export function paginateItems<T>(
  allItems: T[],
  requestedPage: number,
  pageSize: number,
): { items: T[]; pagination: ServerPagination } {
  const totalItems = allItems.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const page = Math.min(Math.max(1, requestedPage), totalPages);
  const start = (page - 1) * pageSize;
  const items = allItems.slice(start, start + pageSize);

  return {
    items,
    pagination: {
      page,
      pageSize,
      totalItems,
      totalPages,
    },
  };
}
