import { useRef, useState } from 'react';
import { Check, ChevronDown, Copy, Eye, EyeOff, Mail, RefreshCw, X } from 'lucide-react';
import { Dropdown, DropdownTrigger, DropdownContent, DropdownItem } from '@renderer/components/ui/Dropdown';
import { cn } from '@renderer/utils/cn';
import { Button } from '@renderer/components/ui/Button';
import { Modal } from '@renderer/components/ui/Modal/Modal';
import { ModalBody } from '@renderer/components/ui/Modal/ModalBody';
import { ModalFooter } from '@renderer/components/ui/Modal/ModalFooter';
import { TONE_CLASS } from '../../../../shared/constants/tone.constants';
import { CANCEL_BTN, CONFIRM_BTN, Field, generatePassword } from '../../../../shared/components/FormBits';
import { INPUT, ICON_BTN } from './CreateProfileModal/create-profile-modal.constants';
import {
  COUNTRIES,
  DEFAULT_COUNTRY,
  countryFlag,
  emailKey,
  generateEmail,
  generateIdentity,
  type CountryCode,
  type EmailIdentity,
} from '../../utils/email-generator.util';

interface GenerateEmailModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingEmails: string[];
}

const COUNTRY_KEY = 'phantoma.generateEmail.country';

function loadCountry(): CountryCode {
  try {
    const saved = localStorage.getItem(COUNTRY_KEY);
    return COUNTRIES.some((c) => c.code === saved) ? (saved as CountryCode) : DEFAULT_COUNTRY;
  } catch {
    return DEFAULT_COUNTRY;
  }
}

function saveCountry(code: CountryCode): void {
  try {
    localStorage.setItem(COUNTRY_KEY, code);
  } catch {
    return;
  }
}

export function GenerateEmailModal({ isOpen, onClose, existingEmails }: GenerateEmailModalProps) {
  const taken = useRef<Set<string>>(new Set(existingEmails.map(emailKey)));
  const [country, setCountry] = useState<CountryCode>(loadCountry);
  const [identity, setIdentity] = useState<EmailIdentity>(() => generateIdentity(loadCountry()));

  const make = (code: CountryCode, id = identity): string => {
    const email = generateEmail(code, taken.current, id);
    taken.current.add(emailKey(email));
    return email;
  };

  const [email, setEmail] = useState(() => make(country));
  const [password, setPassword] = useState(() => generatePassword());
  const [showPw, setShowPw] = useState(true);
  const [copied, setCopied] = useState<string | null>(null);

  const copy = (key: string, text: string): void => {
    void navigator.clipboard.writeText(text).then(() => {
      setCopied(key);
      window.setTimeout(() => setCopied((c) => (c === key ? null : c)), 1200);
    });
  };

  const refreshAll = (): void => {
    const next = generateIdentity(country);
    setIdentity(next);
    setEmail(make(country, next));
    setPassword(generatePassword());
  };

  const CopyIcon = ({ id }: { id: string }) =>
    copied === id ? <Check className='h-3.5 w-3.5 text-success' /> : <Copy className='h-3.5 w-3.5' />;

  return (
    <Modal isOpen={isOpen} onClose={onClose} className='max-w-[480px]'>
      <div className='flex shrink-0 items-center gap-3 border-b border-border px-5 py-3'>
        <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', TONE_CLASS.primary.icon)}>
          <Mail className='h-4 w-4' />
        </span>
        <div className='min-w-0 flex-1'>
          <h3 className='text-base font-bold text-text-primary'>Generate email</h3>
          <p className='mt-0.5 truncate text-xs text-text-secondary'>Random Gmail address and password, unique per country</p>
        </div>
        <button
          type='button'
          title='Refresh all'
          onClick={refreshAll}
          className='shrink-0 cursor-pointer rounded-md bg-card-background p-1.5 text-text-secondary transition-colors hover:bg-primary/15 hover:text-primary'
        >
          <RefreshCw className='h-4 w-4' />
        </button>
        <button
          type='button'
          onClick={onClose}
          className='shrink-0 cursor-pointer rounded-md bg-card-background p-1.5 text-text-secondary transition-colors hover:bg-error/15 hover:text-error'
        >
          <X className='h-4 w-4' />
        </button>
      </div>
      <ModalBody className='flex flex-col gap-4 py-4'>
        <Field label='Country' hint='Each country uses its own name pool and email pattern'>
          <Dropdown strategy='fixed' align='start'>
            <DropdownTrigger asChild>
              <button type='button' className={cn(INPUT, 'flex cursor-pointer items-center justify-between text-left')}>
                <span>
                  {countryFlag(country)} {COUNTRIES.find((c) => c.code === country)?.name}
                </span>
                <ChevronDown className='h-4 w-4 text-text-secondary' />
              </button>
            </DropdownTrigger>
            <DropdownContent className='max-h-[240px] overflow-y-auto'>
              {COUNTRIES.map((c) => (
                <DropdownItem
                  key={c.code}
                  onClick={() => {
                    const next = generateIdentity(c.code);
                    setCountry(c.code);
                    saveCountry(c.code);
                    setIdentity(next);
                    setEmail(make(c.code, next));
                  }}
                >
                  {countryFlag(c.code)} {c.name}
                </DropdownItem>
              ))}
            </DropdownContent>
          </Dropdown>
        </Field>

        <div className='grid grid-cols-2 gap-3'>
          <Field label='First name' optional>
            <input
              value={identity.first ?? ''}
              onChange={(e) => {
                const next = { ...identity, first: e.target.value };
                setIdentity(next);
                setEmail(make(country, next));
              }}
              className={INPUT}
            />
          </Field>
          <Field label='Last name' optional>
            <input
              value={identity.last ?? ''}
              onChange={(e) => {
                const next = { ...identity, last: e.target.value };
                setIdentity(next);
                setEmail(make(country, next));
              }}
              className={INPUT}
            />
          </Field>
        </div>

        <Field label='Date of birth' optional>
          <input
            type='date'
            value={identity.birth ?? ''}
            onChange={(e) => {
              const next = { ...identity, birth: e.target.value };
              setIdentity(next);
              setEmail(make(country, next));
            }}
            className={INPUT}
          />
        </Field>

        <Field label='Email'>
          <div className='relative'>
            <input readOnly value={email} className={cn(INPUT, 'pr-[40px] font-mono')} />
            <div className='absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-0.5'>
              <button type='button' title='Copy email' className={ICON_BTN} onClick={() => copy('email', email)}>
                <CopyIcon id='email' />
              </button>
            </div>
          </div>
        </Field>

        <Field label='Password'>
          <div className='relative'>
            <input readOnly type={showPw ? 'text' : 'password'} value={password} className={cn(INPUT, 'pr-[72px] font-mono')} />
            <div className='absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-0.5'>
              <button type='button' title={showPw ? 'Hide' : 'Reveal'} className={ICON_BTN} onClick={() => setShowPw((v) => !v)}>
                {showPw ? <EyeOff className='h-3.5 w-3.5' /> : <Eye className='h-3.5 w-3.5' />}
              </button>
              <button type='button' title='Copy password' className={ICON_BTN} onClick={() => copy('password', password)}>
                <CopyIcon id='password' />
              </button>
            </div>
          </div>
        </Field>
      </ModalBody>
      <ModalFooter>
        <Button onClick={onClose} className={cn(CANCEL_BTN, 'h-10 px-5 text-sm')}>
          Close
        </Button>
        <Button onClick={() => copy('both', `${email}:${password}`)} className={cn(CONFIRM_BTN, 'h-10 px-5 text-sm')}>
          {copied === 'both' ? 'Copied' : 'Copy'}
        </Button>
      </ModalFooter>
    </Modal>
  );
}

export default GenerateEmailModal;