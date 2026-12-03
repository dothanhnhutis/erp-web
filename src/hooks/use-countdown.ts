import React from "react";

/**
 * Đếm ngược theo giây (vd chờ được gửi lại email).
 * `start(n)` bắt đầu đếm n giây; `remaining` về 0 khi xong.
 */
export function useCountdown() {
	const [deadline, setDeadline] = React.useState<number | null>(null);
	const [remaining, setRemaining] = React.useState(0);

	React.useEffect(() => {
		if (deadline === null) return;
		const tick = () => {
			const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
			setRemaining(left);
			if (left === 0) setDeadline(null);
		};
		tick();
		const timer = setInterval(tick, 1000);
		return () => clearInterval(timer);
	}, [deadline]);

	const start = React.useCallback((seconds: number) => {
		setDeadline(Date.now() + seconds * 1000);
	}, []);

	return { remaining, running: remaining > 0, start };
}
