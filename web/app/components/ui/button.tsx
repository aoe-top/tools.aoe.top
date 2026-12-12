// shadcn/ui (New York), adapted to the Stitch palette and touch targets.
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "../../lib/utils";

export const buttonVariants = cva(
  "disabled:pointer-events-none focus-visible:outline-offset-3 [&_svg]:pointer-events-none",
  {
    variants: {
      variant: {
        default: "btn primary",
        outline: "btn",
        ghost: "quiet",
        link: "link underline-offset-4 hover:underline",
      },
      size: { default: "", icon: "size-11", sm: "text-sm" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);
export function Button({
  asChild = false,
  variant,
  size,
  className,
  ...props
}: ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Element = asChild ? Slot : "button";
  return (
    <Element
      data-slot="button"
      data-variant={variant || "default"}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
