export default function VipMark({ variant = "sm" }: { variant?: "sm" | "lg" | "hint" }) {
  return (
    <span className={`vip-mark ${variant}`} aria-label="VIP 会员">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M2.8 7.4a.7.7 0 0 1 1.13-.55l4.3 3.37 3.06-6.03a.8.8 0 0 1 1.42 0l3.06 6.03 4.3-3.37A.7.7 0 0 1 21.2 7.4l-1.9 9.1H4.7L2.8 7.4z" />
        <path d="M4.9 18.1h14.2a.95.95 0 0 1 0 1.9H4.9a.95.95 0 0 1 0-1.9z" />
      </svg>
      <b>VIP</b>
    </span>
  );
}
