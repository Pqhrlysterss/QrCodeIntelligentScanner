import React from "react";
import AdSlot from "./AdSlot.jsx";

// Use the configured graphical Adsterra banner inventory in public header
// and in-content placements. Never render a text-only promotional link as an advert.
export default function ExternalVisitorAds({className=""}) {
  return <AdSlot format="leaderboard" className={"external-visitor-banner "+className}/>;
}
