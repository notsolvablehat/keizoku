import { forwardRef, type AnchorHTMLAttributes } from "react";
import { Link as RouterLink } from "react-router";

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  href: string;
  replace?: boolean;
  prefetch?: boolean | null | "auto";
  scroll?: boolean;
};

/** next/link for the app: in-app paths go through react-router, others open outside. */
const Link = forwardRef<HTMLAnchorElement, Props>(function Link({ href, replace, prefetch: _p, scroll: _s, ...rest }, ref) {
  void _p;
  void _s;
  if (/^[a-z][a-z0-9+.-]*:/i.test(href)) return <a ref={ref} href={href} target="_blank" rel="noreferrer" {...rest} />;
  return <RouterLink ref={ref} to={href} replace={replace} {...rest} />;
});

export default Link;
