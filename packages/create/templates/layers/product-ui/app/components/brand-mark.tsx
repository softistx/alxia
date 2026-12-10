import { cn } from "@softistx/material/lib";
import { useTranslation } from "../i18n";

type Props = {
  className?: string;
  /** Beside the product's name: hidden from assistive technology. */
  decorative?: boolean;
};

/**
 * The product's mark, an inline SVG painted with `currentColor` under
 * `text-primary`, so a theme change repaints it. Replace the shapes with the
 * product's own logo and keep the colours as they are.
 */
export function BrandMark({ className, decorative = false }: Props) {
  const { t } = useTranslation();
  const a11y = decorative
    ? ({ "aria-hidden": true } as const)
    : ({ role: "img" } as const);
  return (
    <svg
      viewBox="0 0 512 512"
      className={cn("size-8 shrink-0 text-primary", className)}
      {...a11y}
    >
      <title>{t("app.name")}</title>
      <rect width="512" height="512" rx="112" fill="currentColor" />
      <path
        className="text-primary-foreground"
        fill="currentColor"
        d="M150 132h212a22 22 0 0 1 22 22v204a22 22 0 0 1-22 22H150a22 22 0 0 1-22-22V154a22 22 0 0 1 22-22Zm40 70v28h132v-28H190Zm0 68v28h132v-28H190Zm0 68v28h84v-28h-84Z"
      />
    </svg>
  );
}
