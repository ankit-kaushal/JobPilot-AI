export interface Pagination {
  page: number;
  limit: number;
  skip: number;
}

export function parsePagination(
  input: { page?: string | number | null; limit?: string | number | null },
  defaultLimit = 20,
): Pagination {
  const pageNumber = Math.floor(Number(input.page));
  const limitNumber = Math.floor(Number(input.limit));
  const page = Number.isFinite(pageNumber) && pageNumber > 0 ? pageNumber : 1;
  const unbounded =
    Number.isFinite(limitNumber) && limitNumber > 0 ? limitNumber : defaultLimit;
  const limit = Math.min(50, unbounded);
  return { page, limit, skip: (page - 1) * limit };
}
