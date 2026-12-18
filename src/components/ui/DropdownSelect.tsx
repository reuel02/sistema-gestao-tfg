import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  description?: string;
  badge?: string;
  disabled?: boolean;
}

export interface DropdownSelectProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  error?: boolean;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  ariaDescribedBy?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyMessage?: string;
  className?: string;
}

interface PopoverPosition {
  left: number;
  width: number;
  maxHeight: number;
  top?: number;
  bottom?: number;
}

function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function DropdownSelect({
  id,
  value,
  onChange,
  options,
  placeholder = 'Selecione uma opção',
  disabled = false,
  error = false,
  ariaLabel,
  ariaLabelledBy,
  ariaDescribedBy,
  searchable,
  searchPlaceholder = 'Filtrar opções...',
  emptyMessage = 'Nenhuma opção encontrada.',
  className = '',
}: DropdownSelectProps) {
  const autoId = useId();
  const controlId = id ?? autoId;
  const listboxId = `${controlId}-listbox`;

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [position, setPosition] = useState<PopoverPosition | null>(null);

  const showSearch = searchable ?? options.length >= 8;

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value],
  );

  const filteredOptions = useMemo(() => {
    const query = normalizeSearchText(search);
    if (!query) return options;
    return options.filter((opt) => {
      const haystack = normalizeSearchText(
        [opt.label, opt.description ?? '', opt.badge ?? ''].join(' '),
      );
      return haystack.includes(query);
    });
  }, [options, search]);

  const findNextEnabledIndex = useCallback(
    (start: number, step: 1 | -1): number => {
      const len = filteredOptions.length;
      if (len === 0) return -1;
      for (let i = 0; i < len; i += 1) {
        const idx = (start + step * i + len * 2) % len;
        if (!filteredOptions[idx]?.disabled) return idx;
      }
      return -1;
    },
    [filteredOptions],
  );

  const closeMenu = useCallback((restoreFocus: boolean) => {
    setOpen(false);
    setSearch('');
    setActiveIndex(-1);
    if (restoreFocus) {
      window.requestAnimationFrame(() => {
        triggerRef.current?.focus();
      });
    }
  }, []);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return false;

    const rect = trigger.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) {
      return false;
    }

    const padding = 12;
    const maxAllowedWidth = Math.max(160, window.innerWidth - padding * 2);
    const width = Math.min(Math.max(rect.width, 220), maxAllowedWidth);
    const left = Math.min(Math.max(rect.left, padding), window.innerWidth - padding - width);

    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUpward = spaceBelow < 220 && spaceAbove > spaceBelow;
    const availableSpace = openUpward ? spaceAbove : spaceBelow;
    const maxHeight = Math.min(300, Math.max(140, Math.floor(availableSpace - 16)));

    setPosition({
      left,
      width,
      maxHeight,
      top: openUpward ? undefined : Math.round(rect.bottom + 6),
      bottom: openUpward ? Math.round(window.innerHeight - rect.top + 6) : undefined,
    });
    return true;
  }, []);

  const openMenu = useCallback(() => {
    if (disabled) return;
    setSearch('');
    const selectedIdx = options.findIndex((opt) => opt.value === value && !opt.disabled);
    const firstEnabled = options.findIndex((opt) => !opt.disabled);
    setActiveIndex(selectedIdx >= 0 ? selectedIdx : firstEnabled);
    updatePosition();
    setOpen(true);
  }, [disabled, options, updatePosition, value]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition, filteredOptions.length]);

  useEffect(() => {
    if (!open) return;
    window.requestAnimationFrame(() => {
      if (showSearch && searchInputRef.current) {
        searchInputRef.current.focus();
      } else if (activeIndex >= 0 && optionRefs.current[activeIndex]) {
        optionRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' });
      }
    });
  }, [open, showSearch, activeIndex]);

  useEffect(() => {
    if (!open || activeIndex < 0) return;
    optionRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' });
  }, [open, activeIndex]);

  useEffect(() => {
    if (!open) return;

    const handleResize = () => {
      if (!updatePosition()) closeMenu(false);
    };

    const handleScroll = (event: Event) => {
      const target = event.target;
      if (target instanceof Node && popoverRef.current?.contains(target)) {
        return;
      }
      if (!updatePosition()) closeMenu(false);
    };

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) {
        return;
      }
      closeMenu(false);
    };

    const handleEscapeCapture = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeMenu(true);
      }
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleScroll, true);
    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('keydown', handleEscapeCapture, true);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleScroll, true);
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('keydown', handleEscapeCapture, true);
    };
  }, [open, updatePosition, closeMenu]);

  function handleSelectOption(opt: SelectOption) {
    if (opt.disabled) return;
    onChange(opt.value);
    closeMenu(true);
  }

  function handleMenuNavigation(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const next = findNextEnabledIndex(activeIndex < 0 ? 0 : activeIndex + 1, 1);
      setActiveIndex(next);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      const next = findNextEnabledIndex(
        activeIndex < 0 ? filteredOptions.length - 1 : activeIndex - 1,
        -1,
      );
      setActiveIndex(next);
    } else if (event.key === 'Home') {
      event.preventDefault();
      setActiveIndex(findNextEnabledIndex(0, 1));
    } else if (event.key === 'End') {
      event.preventDefault();
      setActiveIndex(findNextEnabledIndex(filteredOptions.length - 1, -1));
    } else if (event.key === 'Enter') {
      if (activeIndex >= 0 && filteredOptions[activeIndex]) {
        event.preventDefault();
        handleSelectOption(filteredOptions[activeIndex]);
      }
    } else if (event.key === 'Tab') {
      closeMenu(false);
    }
  }

  function handleTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;
    if (!open) {
      if (
        event.key === 'ArrowDown' ||
        event.key === 'ArrowUp' ||
        event.key === 'Enter' ||
        event.key === ' '
      ) {
        event.preventDefault();
        openMenu();
      }
      return;
    }

    if (event.key === ' ') {
      if (activeIndex >= 0 && filteredOptions[activeIndex]) {
        event.preventDefault();
        handleSelectOption(filteredOptions[activeIndex]);
      }
      return;
    }

    handleMenuNavigation(event);
  }

  const listMaxHeight = showSearch
    ? Math.max(96, (position?.maxHeight ?? 280) - 52)
    : (position?.maxHeight ?? 280);

  return (
    <>
      <button
        ref={triggerRef}
        id={controlId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        aria-invalid={error || undefined}
        disabled={disabled}
        onClick={() => {
          if (open) closeMenu(false);
          else openMenu();
        }}
        onKeyDown={handleTriggerKeyDown}
        className={`w-full min-h-[44px] rounded-lg bg-surface-raised border px-3.5 py-2.5 text-sm text-left flex items-center justify-between gap-2 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
          error
            ? 'border-danger'
            : open
              ? 'border-primary ring-2 ring-primary/20'
              : 'border-outline-strong hover:border-muted'
        } ${className}`}
      >
        <span className="min-w-0 flex items-center gap-2">
          <span className={`truncate ${selectedOption ? 'text-on-surface' : 'text-muted'}`}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          {selectedOption?.badge && (
            <span className="shrink-0 rounded-md border border-outline-strong bg-surface px-1.5 py-0.5 text-[11px] font-medium text-muted">
              {selectedOption.badge}
            </span>
          )}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180 text-primary' : 'text-muted'
          }`}
          aria-hidden="true"
        />
      </button>

      {open &&
        position &&
        createPortal(
          <div
            ref={popoverRef}
            onKeyDown={handleMenuNavigation}
            style={{
              left: `${position.left}px`,
              width: `${position.width}px`,
              maxHeight: `${position.maxHeight}px`,
              top: position.top !== undefined ? `${position.top}px` : undefined,
              bottom: position.bottom !== undefined ? `${position.bottom}px` : undefined,
            }}
            className="fixed z-[70] rounded-xl border border-outline-strong bg-surface-raised shadow-[var(--shadow-elevated)] overflow-hidden flex flex-col"
          >
            {showSearch && (
              <div className="p-2 border-b border-outline bg-surface shrink-0">
                <div className="relative">
                  <Search
                    className="h-3.5 w-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setActiveIndex(0);
                    }}
                    placeholder={searchPlaceholder}
                    aria-label={searchPlaceholder}
                    className="w-full rounded-lg bg-surface-raised border border-outline-strong pl-8 pr-2.5 py-1.5 text-sm text-on-surface placeholder:text-muted min-h-[38px]"
                  />
                </div>
              </div>
            )}

            <ul
              ref={listRef}
              id={listboxId}
              role="listbox"
              aria-label={ariaLabel ?? placeholder}
              style={{ maxHeight: `${listMaxHeight}px` }}
              className="overflow-y-auto overscroll-contain py-1 divide-y divide-outline/40"
            >
              {filteredOptions.length === 0 ? (
                <li className="px-3.5 py-4 text-center text-sm text-muted">{emptyMessage}</li>
              ) : (
                filteredOptions.map((opt, index) => {
                  const isSelected = opt.value === value;
                  const isActive = index === activeIndex;
                  return (
                    <li key={`${opt.value}-${index}`} role="presentation">
                      <button
                        ref={(el) => {
                          optionRefs.current[index] = el;
                        }}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        disabled={opt.disabled}
                        onMouseEnter={() => {
                          if (!opt.disabled) setActiveIndex(index);
                        }}
                        onClick={() => handleSelectOption(opt)}
                        className={`w-full min-h-[44px] px-3.5 py-2 text-sm text-left flex items-center justify-between gap-3 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                          isSelected
                            ? 'bg-primary/15 text-primary font-medium'
                            : isActive
                              ? 'bg-surface-hover text-on-surface'
                              : 'text-on-surface hover:bg-surface-hover'
                        }`}
                      >
                        <span className="min-w-0 flex-1 space-y-0.5">
                          <span className="block truncate">{opt.label}</span>
                          {opt.description && (
                            <span
                              className={`block truncate text-xs ${
                                isSelected ? 'text-primary/80' : 'text-muted'
                              }`}
                            >
                              {opt.description}
                            </span>
                          )}
                        </span>

                        <span className="shrink-0 flex items-center gap-2">
                          {opt.badge && (
                            <span className="rounded-md border border-outline-strong bg-surface px-2 py-0.5 text-[11px] font-medium text-muted">
                              {opt.badge}
                            </span>
                          )}
                          {isSelected && (
                            <Check className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>,
          document.body,
        )}
    </>
  );
}
