import React from "react";

// Active Smartlink assigned to qscans.top in the Adsterra Publisher account.
// A Smartlink opens an ad experience only after a visitor clicks it.
const SMARTLINK = "https://directyp.org/4/a8b19e4692ff6ea002d1a96e512b3d89";

export default function AdSlot({ format = "rectangle", className = "" }) {
  const placement = String(format || "rectangle").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 32) || "rectangle";
  const href = SMARTLINK + "?psid=qscans_" + encodeURIComponent(placement);
  return <div className={"qscans-ad-slot " + className} aria-label="Advertisement">
    <span className="qscans-ad-label">ADVERTISEMENT · SPONSORED</span>
    <a className="qscans-ad-smartlink" href={href} target="_blank" rel="sponsored nofollow noopener noreferrer" aria-label="Open sponsored Adsterra offer">
      <span className="qscans-ad-mark" aria-hidden="true">Q</span>
      <span className="qscans-ad-copy"><strong>Discover sponsored offers</strong><small>Explore this sponsored link from QScans partners.</small></span>
      <span className="qscans-ad-action">Explore offer ↗</span>
    </a>
  </div>;
}
