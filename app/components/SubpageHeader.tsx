"use client";

import SitePortalHeader, { type PortalRouteKey } from "./SitePortalHeader";

export type SubpageRouteKey = Extract<
  PortalRouteKey,
  "cases" | "academy" | "profile" | "vip" | "play" | "chemistry"
>;

export default function SubpageHeader({
  title,
  activeKey,
  useHeading = false,
}: {
  title: string;
  activeKey: SubpageRouteKey;
  useHeading?: boolean;
}) {
  return (
    <SitePortalHeader
      activeKey={activeKey}
      pageTitle={title}
      useHeading={useHeading}
      className="unified-sub-header"
    />
  );
}
