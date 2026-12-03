export const ACTION_ERROR_EVENT = "ramu:action-error";

export function notifyActionError(message: string) {
	if (typeof window !== "undefined") {
		window.dispatchEvent(new CustomEvent(ACTION_ERROR_EVENT, { detail: message }));
	}
}
