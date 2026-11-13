/** What `fetchPage` answers: the rows it read and the connection they came from. */
export type ConnectionSlice<Row> = {
	rows: readonly Row[];
	connection: {
		totalCount: number;
		pageInfo: { hasNextPage: boolean; endCursor?: string | null };
	};
};

/** Reads at most `first` rows after the cursor `after` (`null` for the start). */
export type FetchConnectionPage<Row> = (
	first: number,
	after: string | null,
) => Promise<ConnectionSlice<Row>>;

/** The options of {@link connectionPage}. */
export type ConnectionPageOptions = {
	/** The API's cap on `first`; no call asks for more. Default `100`. */
	maxFirst?: number;
};

/** One numbered page of a cursor-paged connection. */
export type ConnectionPage<Row> = {
	/** The rows of `page` alone, at most `pageSize`. */
	rows: Row[];
	/** The connection's `totalCount`, from its last answer. */
	total: number;
	/** The page served: the one wanted, or the last when it was past it. */
	page: number;
	/**
	 * `ceil(total / pageSize)`, at least `1`; counted from the rows read when
	 * the connection ended before `totalCount` said it would.
	 */
	pageCount: number;
	/** How many rows come before `page`: `(page - 1) * pageSize`. */
	skip: number;
};

/** The default cap on `first`. */
export const DEFAULT_MAX_FIRST = 100;

function positiveInteger(name: string, value: number): void {
	if (!Number.isInteger(value) || value < 1)
		throw new RangeError(
			`connectionPage(): ${name} must be an integer of at least 1; got ${value}`,
		);
}

/**
 * Serves numbered pages (`?page=3`) over a connection paged by cursor
 * (`first`/`after`, `pageInfo.endCursor`, `totalCount`): calls
 * `fetchPage(first, after)` from the start, following `endCursor`, until
 * `wanted` is filled or the connection ends, never asking more than
 * `maxFirst` rows at once. A `wanted` page past the last one gives the last
 * page; when the connection ends before `totalCount` says it should, the
 * last page is counted from the rows read. `fetchPage`'s errors pass through.
 *
 * Throws a `RangeError` when `wanted`, `pageSize` or `maxFirst` is not an
 * integer of at least 1.
 */
export async function connectionPage<Row>(
	wanted: number,
	pageSize: number,
	fetchPage: FetchConnectionPage<Row>,
	options: ConnectionPageOptions = {},
): Promise<ConnectionPage<Row>> {
	const maxFirst = options.maxFirst ?? DEFAULT_MAX_FIRST;
	positiveInteger('wanted', wanted);
	positiveInteger('pageSize', pageSize);
	positiveInteger('maxFirst', maxFirst);

	let end = wanted * pageSize;
	const rows: Row[] = [];
	let after: string | null = null;
	let total = 0;
	for (;;) {
		const result: ConnectionSlice<Row> = await fetchPage(
			Math.min(maxFirst, end - rows.length),
			after,
		);
		rows.push(...result.rows);
		const count = result.connection.totalCount;
		total = Number.isFinite(count) && count >= 0 ? count : rows.length;
		// a page past the last: read no further than the last page
		end = Math.min(end, Math.max(Math.ceil(total / pageSize), 1) * pageSize);
		const next: string | null = result.connection.pageInfo.endCursor ?? null;
		if (
			rows.length >= end ||
			!result.connection.pageInfo.hasNextPage ||
			!next ||
			next === after ||
			result.rows.length === 0
		)
			break;
		after = next;
	}

	// a walk that ended before the page was filled read every row there is,
	// so the pages are counted from those rows, whatever totalCount claimed
	const known = rows.length < end ? rows.length : total;
	const pageCount = Math.max(Math.ceil(known / pageSize), 1);
	const page = Math.min(wanted, pageCount);
	const skip = (page - 1) * pageSize;
	return {
		rows: rows.slice(skip, skip + pageSize),
		total,
		page,
		pageCount,
		skip,
	};
}
