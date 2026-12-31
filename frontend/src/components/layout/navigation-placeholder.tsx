import { Skeleton } from "@/components/ui/states";

const widths = ["w-24", "w-20", "w-28", "w-24", "w-20"];

/**
 * The empty place of an account or workspace navigation while the session is checked. As a rail on
 * small screens it is exactly as high as the links that replace it. It names no destination.
 */
export function NavigationPlaceholder() {
  return <div className="flex gap-1 overflow-hidden px-4 py-2.5 sm:px-6 lg:block lg:space-y-2 lg:px-3 lg:py-4">
    {widths.map((width, index) => <Skeleton still key={index} className={`h-10 shrink-0 rounded-full lg:h-8 lg:w-full lg:rounded-lg ${width}`} />)}
  </div>;
}
