import type { ComponentProps } from "react";
import { Link } from "react-router-dom";

type Props = { slug: string; hash?: string } & Omit<ComponentProps<"a">, "href">;

/** Link to a module: a router Link. */
export function ModuleLink({ slug, hash = "", children, ...rest }: Props) {
  const to = `/${slug}/${hash}`;
  return <Link to={to} {...rest}>{children}</Link>;
}
