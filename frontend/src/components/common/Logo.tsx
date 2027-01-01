/** The mark is a network port: socket, latch notch and contact pins. */
export default function Logo({ size = 40 }: { size?: number }) {
  return <svg className="logo-mark" width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
    <rect width="40" height="40" rx="10" fill="#2563EB" />
    <path d="M9 11.5A2.5 2.5 0 0 1 11.5 9h17a2.5 2.5 0 0 1 2.5 2.5v13a2 2 0 0 1-2 2h-3V29a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2v-2.5h-3a2 2 0 0 1-2-2z" fill="#fff" />
    <path d="M14 9v6.5M18 9v6.5M22 9v6.5M26 9v6.5" stroke="#F26B1D" strokeWidth="2" />
  </svg>;
}
