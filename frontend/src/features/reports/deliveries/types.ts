export type Delivery = {
	id: string;
	recipient_phone: string;
	status: "QUEUED" | "SENT" | "DELIVERED" | "READ" | "FAILED";
	attempt_count: number;
	failure_reason?: string | null;
	queued_at: string;
	created_at: string;
	whatsapp_opened_at?: string | null;
	guardian_name: string;
	relationship: string;
	version_number: number;
};

export type DeliveryList = { items: Delivery[]; total: number; page: number; limit: number };

export type Recipient = {
	id: string;
	name: string;
	relationship: string;
	phone: string;
	is_primary: boolean;
	student_lifecycle_status: "ACTIVE" | "GRADUATED";
};
