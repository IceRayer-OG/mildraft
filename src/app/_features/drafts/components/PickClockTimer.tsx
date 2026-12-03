"use client";

import { useState, useEffect } from "react";
import { calculateTimeLeft } from "../utils/draft";

interface CountdownTimerProps {
  targetDate: Date | string | null | undefined;
}

const INITIAL_IDLE_TIME = {
  state: { active: false },
  dateData: { D: 0, H: 0, M: 0, S: 0 },
};

export default function DraftCountdownTimer({
  targetDate,
}: CountdownTimerProps) {
  const [mounted, setMounted] = useState(false);
  const [timeLeft, setTimeLeft] = useState(INITIAL_IDLE_TIME);

  useEffect(() => {
    setMounted(true);
    const update = () => {
      const nextDate = targetDate ? new Date(targetDate) : new Date();
      setTimeLeft(calculateTimeLeft(nextDate));
    };
    update();

    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [targetDate]);

  if (!mounted) {
    return <div className="flex gap-1 text-muted-foreground">--:--:--</div>;
  }

  const timerComponents = Object.entries(timeLeft.dateData).map(
    ([unit, value]) => (
      <div key={unit} className="flex items-center">
        {`${value.toString().padStart(2, "0")}${unit.toLowerCase()}`}
      </div>
    ),
  );

  return (
    <div className="flex gap-1">
      {timeLeft.state.active && timerComponents.length ? (
        timerComponents
      ) : (
        <span>Time&apos;s up!</span>
      )}
    </div>
  );
}

export function PickCountdownTimer({ targetDate }: CountdownTimerProps) {
  const [mounted, setMounted] = useState(false);
  const [timeLeft, setTimeLeft] = useState(INITIAL_IDLE_TIME);

  useEffect(() => {
    setMounted(true);
    const update = () => {
      const nextDate = targetDate ? new Date(targetDate) : new Date();
      setTimeLeft(calculateTimeLeft(nextDate));
    };
    update();

    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [targetDate]);

  if (!mounted) {
    return (
      <span className="text-xs text-muted-foreground font-mono">--:--</span>
    );
  }

  const timerComponents = Object.entries(timeLeft.dateData)
    .filter(([unit]) => unit !== "D")
    .map(([unit, value]) => (
      <div key={unit} className="flex text-xs text-green-500 font-mono">
        {`${value.toString().padStart(2, "0")}${unit.toLowerCase()}`}
      </div>
    ));

  return (
    <div className="flex gap-1">
      {timeLeft.state.active && timerComponents.length ? (
        timerComponents
      ) : (
        <span className="text-xs text-stone-400">Time&apos;s up!</span>
      )}
    </div>
  );
}
