export const DOMICILE_TIME_ZONE = "Asia/Makassar";

export function localDate(value = new Date(), timeZone = DOMICILE_TIME_ZONE) {
	return new Intl.DateTimeFormat("en-CA", {
		timeZone,
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	}).format(value);
}
