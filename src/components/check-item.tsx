import { Checkbox } from "@/components/ui/checkbox";

type Props = { checked: boolean; disabled?: boolean; onChange: (checked: boolean) => void; children: React.ReactNode };

/** One point that readers tick when their answer had it. */
export const CheckItem = ({ checked, disabled, onChange, children }: Props) => (
  <label className="flex min-h-11 items-start gap-3 py-2.5 leading-snug">
    <Checkbox checked={checked} disabled={disabled} onCheckedChange={onChange} />
    <span data-read>{children}</span>
  </label>
);

/** The list of ticked places, with this one added or taken out. */
export const toggled = (all: number[], i: number, on: boolean) => (on ? [...all, i] : all.filter((x) => x !== i));
