import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Lock,
  ShieldCheck,
  Truck,
  UserCheck,
  Wrench,
} from 'lucide-react';

const VARIANTS = {
  Good: { className: 'chip-good', Icon: CheckCircle2 },
  Fixed: { className: 'chip-good', Icon: CheckCircle2 },
  Delivered: { className: 'chip-good', Icon: CheckCircle2 },
  Alert: { className: 'chip-alert', Icon: AlertTriangle },
  'Not Fixed': { className: 'chip-alert', Icon: AlertTriangle },
  'Replacement Needed': { className: 'chip-amber', Icon: AlertTriangle },
  New: { className: 'chip-amber', Icon: Wrench },
  Low: { className: 'chip-alert', Icon: AlertTriangle },
  Denied: { className: 'chip-neutral', Icon: Lock },
  Access: { className: 'chip-teal', Icon: ShieldCheck },
  Assigned: { className: 'chip-blue', Icon: UserCheck },
  'In Repair': { className: 'chip-amber', Icon: Wrench },
  Ordered: { className: 'chip-amber', Icon: Truck },
  Skipped: { className: 'chip-neutral', Icon: Clock },
};

export function StatusChip({ status, label, variant }) {
  const config = VARIANTS[status] || { className: 'chip-neutral', Icon: Clock };
  const Icon = config.Icon;
  const chipClass = variant ? `chip-${variant}` : config.className;

  return (
    <span className={`chip ${chipClass}`}>
      <Icon size={14} aria-hidden="true" />
      <span>{label || status}</span>
    </span>
  );
}
