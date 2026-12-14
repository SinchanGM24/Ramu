import { useEffect, useState } from "react";
import { Clock3 } from "lucide-react";

export function SchoolZoneClock({ timeZone }: { timeZone: string }) {
	const [now, setNow] = useState<Date | null>(null);
	useEffect(() => {
		setNow(new Date());
		const timer = window.setInterval(() => setNow(new Date()), 1000);
		return () => window.clearInterval(timer);
	}, []);

	const time = now
		? new Intl.DateTimeFormat("id-ID", {
				timeZone,
				hour: "2-digit",
				minute: "2-digit",
				second: "2-digit",
				hourCycle: "h23",
			}).format(now)
		: "--.--.--";

	return (
		<div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[#526456]">
			<Clock3 size={16} aria-hidden="true" className="text-brand-700" />
			<span>Waktu pada zona yang dipilih:</span>
			<time className="font-semibold tabular-nums text-brand-900" dateTime={now?.toISOString()}>
				{time}
			</time>
			<span className="text-xs text-[#68746a]">(mengikuti jam perangkat)</span>
		</div>
	);
}
