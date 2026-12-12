export interface StreakBadgeProps {
  days: number;
}

export function StreakBadge({ days }: StreakBadgeProps) {
  const text = days > 0 ? `🔥 ${days}-day streak` : "🌱 A fresh start";
  return <p className="text-[15px] text-muted">{text}</p>;
}
