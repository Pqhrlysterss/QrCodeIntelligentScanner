import React from "react";

const BANNER_KEY = "2aaee91b36a146c418e5a530cb11e874";
const BANNER_SCRIPT = "https://bancadeltempoidea.org/22/" + BANNER_KEY;
const ZONE_SCRIPT = "https://bancadeltempoidea.org/21/acb0759cb52d9198edfaae26fecb09d0";
const ZONE_ID = "container-acb0759cb52d9198edfaae26fecb09d0";
const SOCIAL_SCRIPT = "https://bancadeltempoidea.org/14/e03b190ccbe0497a03448b91fe320dd5";

export default function AdSlot({ format = "banner", className = "" }) {
  const type = String(format || "banner").toLowerCase();
  const zone = type === "zone";
  const social = type === "social";
  const source = zone
    ? `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;padding:0;width:100%;min-height:90px;overflow:hidden;background:transparent}#${ZONE_ID}{width:100%;min-height:90px;display:flex;justify-content:center;align-items:center}#${ZONE_ID} iframe{border:0;max-width:100%}</style></head><body><div id="${ZONE_ID}"></div><script async fetchpriority="high" data-cfasync="false" src="${ZONE_SCRIPT}"><\\/script></body></html>`
    : social
      ? `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:transparent"><script data-cfasync="false" src="${SOCIAL_SCRIPT}"><\\/script></body></html>`
      : `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;padding:0;width:100%;height:60px;overflow:hidden;background:transparent}body{display:flex;align-items:center;justify-content:center}iframe{border:0;max-width:100%}</style><script>window.atOptions={key:"${BANNER_KEY}",format:"iframe",height:60,width:468,params:{}};</script></head><body><script async data-cfasync="false" src="${BANNER_SCRIPT}"><\\/script></body></html>`;
  return <div className={"qscans-ad-slot qscans-ad-" + type + " " + className} aria-label="Advertisement">
    <span className="qscans-ad-label">ADVERTISEMENT</span>
    <div className="qscans-ad-render" data-ad-placement={type}>
      <iframe title={"Adsterra " + type + " advertisement"} width="468" height={zone ? "90" : "60"} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" srcDoc={source} />
    </div>
  </div>;
}
