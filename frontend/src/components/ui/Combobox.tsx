import { Command } from "cmdk";
import { Check, ChevronsUpDown } from "lucide-react";
import { Popover } from "radix-ui";
import { useId, useState } from "react";
import s from "./ui.module.css";

export interface Option {
  value: number;
  label: string;
  hint?: string;
}

interface ComboboxProps {
  id: string;
  value: number | null;
  options: Option[];
  onChange: (value: number | null) => void;
  placeholder: string;
  searchPlaceholder?: string;
  emptyText?: string;
  allowClear?: boolean;
  clearLabel?: string;
  invalid?: boolean;
  disabled?: boolean;
}

/** A searchable picker for organizations and contacts. */
export function Combobox({
  id,
  value,
  options,
  onChange,
  placeholder,
  searchPlaceholder = "Search",
  emptyText = "Nothing matches.",
  allowClear,
  clearLabel = "None",
  invalid,
  disabled,
}: ComboboxProps) {
  const [open, setOpen] = useState(false);
  const popoverId = useId();
  const selected = options.find((o) => o.value === value);

  function choose(next: number | null) {
    onChange(next);
    setOpen(false);
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild disabled={disabled}>
        <button
          id={id}
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-controls={open ? popoverId : undefined}
          aria-invalid={invalid || undefined}
          className={`${s.input} ${s.comboTrigger}`}
          data-placeholder={!selected}
        >
          <span>{selected ? selected.label : placeholder}</span>
          <ChevronsUpDown aria-hidden />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content id={popoverId} className={s.comboPopover} align="start" sideOffset={4}>
          <Command label={placeholder}>
            <Command.Input className={s.comboInput} placeholder={searchPlaceholder} />
            <Command.List className={s.comboList}>
              <Command.Empty className={s.comboEmpty}>{emptyText}</Command.Empty>
              {allowClear && (
                <Command.Item
                  className={s.comboItem}
                  value={`__none__ ${clearLabel}`}
                  onSelect={() => choose(null)}
                >
                  <span>{clearLabel}</span>
                  {value === null && <Check size={14} aria-hidden />}
                </Command.Item>
              )}
              {options.map((o) => (
                <Command.Item
                  key={o.value}
                  className={s.comboItem}
                  value={`${o.label} ${o.hint ?? ""} #${o.value}`}
                  onSelect={() => choose(o.value)}
                >
                  <span>
                    {o.label} {o.hint && <small>{o.hint}</small>}
                  </span>
                  {o.value === value && <Check size={14} aria-hidden />}
                </Command.Item>
              ))}
            </Command.List>
          </Command>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
