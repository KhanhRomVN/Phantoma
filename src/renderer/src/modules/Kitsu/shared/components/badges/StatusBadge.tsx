import { Icon } from '../icons/Icon';

const STATUS: Record<string, [string, string]> = {
  Ongoing: ['play', 'text-sky-500'],
  Completed: ['check', 'text-success'],
  Hiatus: ['pause', 'text-warn'],
  Dropped: ['x', 'text-error'],
};

export const StatusBadge = ({ status }: { status: string }) => {
  const [icon, color] = STATUS[status] || ['file', 'text-text-secondary'];
  return (
    <span className="inline-flex items-center gap-1.5 rounded-[4px] bg-text-secondary/10 px-2 py-0.5 text-xs">
      <Icon n={icon} s={12} className={color} />
      {status}
    </span>
  );
};