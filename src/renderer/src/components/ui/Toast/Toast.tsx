import { useRef, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Info, CheckCircle, AlertTriangle, AlertCircle, Loader2, X } from 'lucide-react';
import { cn } from '@renderer/utils/cn';
import { $ } from '@renderer/utils/color';
import { toastService } from './toast.service';
import type { ToastProps, ToastVariant } from './type';

const variantConfig: Record<
  ToastVariant,
  { icon: ReactNode; badge: string; border: string; bar: string }
> = {
  info: {
    icon: <Info className="w-4 h-4" strokeWidth={2} />,
    badge: 'bg-[#3b82f6]/15 text-[#60a5fa]',
    border: 'border-[#3b82f6]/60',
    bar: 'bg-[#3b82f6]',
  },
  success: {
    icon: <CheckCircle className="w-4 h-4" strokeWidth={2} />,
    badge: 'bg-[#22c55e]/15 text-[#4ade80]',
    border: 'border-[#22c55e]/60',
    bar: 'bg-[#22c55e]',
  },
  error: {
    icon: <AlertCircle className="w-4 h-4" strokeWidth={2} />,
    badge: 'bg-[#ef4444]/15 text-[#f87171]',
    border: 'border-[#ef4444]/60',
    bar: 'bg-[#ef4444]',
  },
  warning: {
    icon: <AlertTriangle className="w-4 h-4" strokeWidth={2} />,
    badge: 'bg-[#f59e0b]/15 text-[#fbbf24]',
    border: 'border-[#f59e0b]/60',
    bar: 'bg-[#f59e0b]',
  },
  loading: {
    icon: <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2} />,
    badge: 'bg-[#f59e0b]/15 text-[#fbbf24]',
    border: 'border-[#f59e0b]/60',
    bar: 'bg-[#f59e0b]',
  },
};

const isTruncated = (el: HTMLElement | null) => !!el && el.scrollWidth > el.clientWidth;

export function Toast({ toast, onDismiss }: ToastProps) {
  const config = variantConfig[toast.variant || 'info'];
  const titleRef = useRef<HTMLParagraphElement>(null);
  const descriptionRef = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const duration = toastService.getDuration(toast);
  const textClass = expanded ? 'whitespace-pre-wrap break-words' : 'truncate';

  const handleClick = () => {
    if (expanded) {
      setExpanded(false);
      toastService.setExpanded(toast.id, false);
    } else if (isTruncated(titleRef.current) || isTruncated(descriptionRef.current)) {
      setExpanded(true);
      toastService.setExpanded(toast.id, true);
    } else {
      onDismiss(toast.id);
    }
  };

  return (
    <div
      role="status"
      onClick={handleClick}
      className={cn(
        'relative flex w-[320px] max-w-[calc(100vw-2rem)] cursor-pointer gap-3 overflow-hidden rounded-xl border border-dashed bg-background px-3 py-2.5 shadow-lg',
        expanded ? 'items-start' : 'items-center',
        config.border,
        toast.className,
      )}
    >
      <span
        className={cn(
          'flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md',
          config.badge,
        )}
      >
        {config.icon}
      </span>
      <div className={cn('min-w-0 flex-1', expanded && 'max-h-[50vh] overflow-y-auto')}>
        <p
          ref={titleRef}
          className={cn('m-0 text-[13px] font-semibold', textClass)}
          style={{ color: $('--text-primary') }}
        >
          {toast.title}
        </p>
        {toast.description && (
          <p
            ref={descriptionRef}
            className={cn('m-0 mt-0.5 text-xs', textClass)}
            style={{ color: $('--text-secondary') }}
          >
            {toast.description}
          </p>
        )}
      </div>
      <button
        type="button"
        aria-label="Close"
        onClick={(e) => {
          e.stopPropagation();
          onDismiss(toast.id);
        }}
        className="flex h-6 w-6 flex-shrink-0 cursor-pointer items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-card-hover hover:text-text-primary"
      >
        <X className="w-3.5 h-3.5" strokeWidth={2} />
      </button>
      {duration > 0 && (
        <motion.span
          key={toast.revision}
          className={cn('absolute bottom-0 left-0 h-0.5 w-full origin-left', config.bar)}
          initial={{ scaleX: 1 }}
          animate={{ scaleX: 0 }}
          transition={{ duration: duration / 1000, ease: 'linear' }}
        />
      )}
    </div>
  );
}

export default Toast;