"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverTrigger,
} from "@/components/ui/popover";
import { features, type FeatureId } from "@/config/features";

/**
 * A button for a feature that comes later. It is `aria-disabled` rather than
 * `disabled`, so that it keeps keyboard focus and can explain itself on click.
 */
export function SoonButton({ feature }: { feature: FeatureId }) {
  const { label, icon: Icon } = features[feature];
  return (
    <Popover>
      <PopoverTrigger render={<Button variant="soon" aria-disabled="true" />}>
        <Icon aria-hidden />
        {label}
        <Badge variant="secondary">Soon</Badge>
      </PopoverTrigger>
      <PopoverContent className="w-auto">
        <PopoverDescription>{label} is coming later.</PopoverDescription>
      </PopoverContent>
    </Popover>
  );
}
