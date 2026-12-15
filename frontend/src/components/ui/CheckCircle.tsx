import { Check } from "lucide-react";
import s from "./ui.module.css";

/** The round "Mark done" checkbox on follow-ups. */
export function DoneCheckbox({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      title={label}
      disabled={disabled}
      className={s.check}
      data-state={checked ? "checked" : "unchecked"}
      onClick={(e) => {
        e.stopPropagation();
        onChange(!checked);
      }}
    >
      <Check aria-hidden />
    </button>
  );
}
