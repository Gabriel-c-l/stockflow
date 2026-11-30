/**
 * Parse API date values without shifting date-only values across time zones.
 * ISO instants (with a time component or timezone suffix) remain absolute.
 */
export function parseDateValue(value: string | Date): Date {
  if (value instanceof Date) return value;

  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
    const localDate = new Date(year, month - 1, day);

    // Reject impossible dates instead of allowing Date to roll them forward.
    if (
      localDate.getFullYear() !== year ||
      localDate.getMonth() !== month - 1 ||
      localDate.getDate() !== day
    ) {
      return new Date(Number.NaN);
    }

    return localDate;
  }

  return new Date(value);
}
