// ─── Imports ─────────────────────────────────────────────────────────────────
// ── React ──
import { useEffect, useState } from 'react';

// ── UI ──
import { ChevronDown } from 'lucide-react';
import { Modal, ModalHeader, ModalBody, ModalFooter } from '@renderer/components/ui/Modal';
import { Button } from '@renderer/components/ui/Button';
import { Dropdown, DropdownTrigger, DropdownContent, DropdownItem } from '@renderer/components/ui/Dropdown';

// ── Components ──
import { ProviderFaviconBadge } from './ProviderBadge';
import { Field, FIELD, LABEL } from './parts';

// ── Utils ──
import { cn } from '@renderer/utils/cn';
import {
  PROVIDERS,
  PROVIDER_IDS,
  endpointUrl,
  isValidPort,
  type EndpointDraft,
  type HostEndpoint,
  type VpnProvider,
} from '../data/devices.types';

// ─── Types ───────────────────────────────────────────────────────────────────
interface EndpointModalProps {
  isOpen: boolean;
  onClose: () => void;
  initial: HostEndpoint | null;
  defaultProvider?: VpnProvider;
  onSave: (draft: EndpointDraft) => void;
}

interface FormState {
  label: string;
  provider: VpnProvider;
  address: string;
  port: string;
  networkId: string;
}

const EMPTY: FormState = { label: '', provider: 'tailscale', address: '', port: '3001', networkId: '' };

// ─── Component ───────────────────────────────────────────────────────────────
export function EndpointModal({ isOpen, onClose, initial, defaultProvider, onSave }: EndpointModalProps) {
  const [form, setForm] = useState<FormState>(EMPTY);

  useEffect(() => {
    if (!isOpen) return;
    setForm(
      initial
        ? {
            label: initial.label,
            provider: initial.provider,
            address: initial.address,
            port: String(initial.port),
            networkId: initial.networkId ?? '',
          }
        : { ...EMPTY, provider: defaultProvider ?? EMPTY.provider },
    );
  }, [isOpen, initial, defaultProvider]);

  const patch = (p: Partial<FormState>) => setForm((f) => ({ ...f, ...p }));
  const port = Number(form.port);
  const address = form.address.trim();
  const valid = Boolean(form.label.trim()) && /^\S+$/.test(address) && isValidPort(port);

  const submit = () => {
    if (!valid) return;
    onSave({
      label: form.label.trim(),
      provider: form.provider,
      address,
      port,
      networkId: form.networkId.trim() || undefined,
      enabled: initial?.enabled ?? true,
    });
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} className={'max-w-[420px]'}>
      <ModalHeader
        title={initial ? 'Edit endpoint' : 'Add endpoint'}
        description={'An address of this laptop on a VPN network'}
        onClose={onClose}
      />
      <ModalBody className={'flex flex-col gap-4 overflow-y-auto px-5 py-4'}>
        <Field label={'Provider'}>
          <Dropdown className={'block w-full'} align={'start'} sideOffset={4}>
            <DropdownTrigger asChild>
              <button
                type={'button'}
                className={'flex h-11 w-full items-center gap-2.5 rounded-lg bg-input-background px-3 text-left outline-none'}
              >
                <ProviderFaviconBadge provider={form.provider} />
                <span className={'flex min-w-0 flex-col gap-0.5'}>
                  <span className={'truncate text-xs font-semibold text-text-primary'}>{PROVIDERS[form.provider].label}</span>
                  <span className={'truncate text-[10px] text-text-secondary'}>{PROVIDERS[form.provider].domain}</span>
                </span>
                <ChevronDown className={'ml-auto h-3.5 w-3.5 shrink-0 text-text-secondary'} />
              </button>
            </DropdownTrigger>
            <DropdownContent className={'gap-0.5'}>
              {PROVIDER_IDS.map((id) => (
                <DropdownItem
                  key={id}
                  noPadding
                  onClick={() => patch({ provider: id })}
                  className={cn('h-auto gap-2.5 px-2 py-2', form.provider === id && 'bg-primary/10')}
                >
                  <ProviderFaviconBadge provider={id} />
                  <span className={'flex min-w-0 flex-col gap-1'}>
                    <span className={'truncate text-xs font-semibold text-text-primary'}>{PROVIDERS[id].label}</span>
                    <span className={'truncate text-[10px] text-text-secondary'}>{PROVIDERS[id].domain}</span>
                  </span>
                </DropdownItem>
              ))}
            </DropdownContent>
          </Dropdown>
        </Field>

        <Field label={'Label'}>
          <input
            autoFocus
            value={form.label}
            placeholder={'e.g. Home, Office'}
            onChange={(e) => patch({ label: e.target.value })}
            onKeyDown={(e) => e.key === 'Enter' && submit()}
            className={FIELD}
          />
        </Field>

        <div className={'grid grid-cols-3 gap-2'}>
          <Field label={'Address'} className={'col-span-2'}>
            <input
              value={form.address}
              placeholder={'100.x.x.x'}
              onChange={(e) => patch({ address: e.target.value })}
              onKeyDown={(e) => e.key === 'Enter' && submit()}
              className={cn(FIELD, 'font-mono')}
            />
          </Field>
          <Field label={'Port'}>
            <input
              value={form.port}
              inputMode={'numeric'}
              onChange={(e) => patch({ port: e.target.value.replace(/\D/g, '').slice(0, 5) })}
              onKeyDown={(e) => e.key === 'Enter' && submit()}
              className={cn(FIELD, 'font-mono')}
            />
          </Field>
        </div>

        <Field label={'Network ID'} hint={'Optional. Network or tailnet identifier.'}>
          <input
            value={form.networkId}
            placeholder={'e.g. 8056c2e21c000001'}
            onChange={(e) => patch({ networkId: e.target.value })}
            className={cn(FIELD, 'font-mono')}
          />
        </Field>

        <div className={'flex flex-col gap-1 rounded-lg bg-card-background px-3 py-2.5'}>
          <span className={LABEL}>Mobile app connects to</span>
          <span className={'truncate font-mono text-xs text-text-primary'}>
            {address ? endpointUrl({ address, port: isValidPort(port) ? port : 0 }) : '—'}
          </span>
        </div>
      </ModalBody>
      <ModalFooter>
        <Button
          className={'h-8 rounded-lg bg-text-secondary/10 px-4 text-xs font-medium text-text-secondary hover:bg-text-secondary/20 hover:text-text-primary'}
          onClick={onClose}
        >
          Cancel
        </Button>
        <Button
          className={'h-8 rounded-lg bg-primary/10 px-4 text-xs font-semibold text-primary hover:bg-primary/20'}
          disabled={!valid}
          onClick={submit}
        >
          {initial ? 'Save' : 'Add'}
        </Button>
      </ModalFooter>
    </Modal>
  );
}