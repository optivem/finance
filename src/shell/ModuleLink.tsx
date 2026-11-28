import type { ComponentProps } from "react";
import { Link } from "react-router-dom";
import { isLegacy } from "@/registry/modules";

type Props = { slug: string; hash?: string } & Omit<ComponentProps<"a">, "href">;

/** Link to a module: a plain <a href> while the module is still a vanilla page, a router Link once it is React. */
export function ModuleLink({ slug, hash = "", children, ...rest }: Props) {
  const to = `/${slug}/${hash}`;
  if (isLegacy(slug)) return <a href={to} {...rest}>{children}</a>;
  return <Link to={to} {...rest}>{children}</Link>;
}
