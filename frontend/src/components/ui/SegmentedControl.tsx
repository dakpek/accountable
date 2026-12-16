import { ToggleGroup } from "radix-ui";
import s from "./ui.module.css";

interface Segment<T extends string> {
  value: T;
  label: string;
  count?: number;
}

interface SegmentedControlProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  segments: Segment<T>[];
  label: string;
}

export function SegmentedControl<T extends string>({
  value,
  onChange,
  segments,
  label,
}: SegmentedControlProps<T>) {
  return (
    <ToggleGroup.Root
      type="single"
      value={value}
      onValueChange={(v) => v && onChange(v as T)}
      className={s.segmented}
      aria-label={label}
    >
      {segments.map((seg) => (
        <ToggleGroup.Item key={seg.value} value={seg.value} className={s.segment}>
          {seg.label}
          {seg.count !== undefined && <span className={s.segmentCount}>{seg.count}</span>}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}
