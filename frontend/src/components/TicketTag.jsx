// A small torn-ticket-shaped tag, echoing the repair-ticket motif that
// runs through the whole site (nav dividers, section labels, status flow).
export default function TicketTag({ children, active = false }) {
  return (
    <span
      className={`relative inline-flex items-center gap-1 px-3 py-1 font-mono text-xs tracking-wide
        ${active ? 'bg-gold text-deep' : 'bg-panel2 text-muted'}
        before:content-[''] before:absolute before:-right-1.5 before:top-1/2 before:-translate-y-1/2
        before:w-3 before:h-3 before:rounded-full before:bg-deep
        after:content-[''] after:absolute after:-left-1.5 after:top-1/2 after:-translate-y-1/2
        after:w-3 after:h-3 after:rounded-full after:bg-deep`}
      style={{ clipPath: 'inset(0)' }}
    >
      {children}
    </span>
  );
}
