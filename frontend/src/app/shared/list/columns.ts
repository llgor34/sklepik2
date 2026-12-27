/** A status, always with icon and text (spec §07). */
export interface Mark {
  readonly icon: string;
  readonly tone: 'success' | 'muted';
}

export interface Column<T> {
  readonly header: string;
  readonly text: (row: T) => string;
  /** The sort field of the backend, if the column can be sorted. */
  readonly sort?: string;
  readonly mark?: (row: T) => Mark;
  /** Numbers stand on the right. */
  readonly number?: boolean;
}

/** A filter shown over the list; its `name` is a key of the list's `filters`. */
export interface FilterControl {
  readonly name: string;
  readonly label: string;
  readonly kind: 'search' | 'select';
  readonly options?: readonly { readonly value: string; readonly label: string }[];
}
