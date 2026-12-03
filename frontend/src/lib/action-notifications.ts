export const ACTION_ERROR_EVENT = "ramu:action-error";
export const ACTION_SUCCESS_EVENT = "ramu:action-success";

export function notifyActionError(message: string) {
	if (typeof window !== "undefined") {
		window.dispatchEvent(new CustomEvent(ACTION_ERROR_EVENT, { detail: message }));
	}
}

export function notifyActionSuccess(message: string) {
	if (typeof window !== "undefined") {
		window.dispatchEvent(new CustomEvent(ACTION_SUCCESS_EVENT, { detail: message }));
	}
}
