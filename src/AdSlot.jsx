import React, { useId } from "react";

const SMARTLINK = "https://directyp.org/4/a8b19e4692ff6ea002d1a96e512b3d89";
const ZONE_SRC = "https://bancadeltempoidea.org/21/acb0759cb52d9198edfaae26fecb09d0";
const ZONE_ID = "container-acb0759cb52d9198edfaae26fecb09d0";
const DISPLAY = {
  leaderboard: { key: "e007f50396df01794ec43a4768994745", width: 728, height: 90 },
  banner: { key: "2aaee91b36a146c418e5a530cb11e874", width: 468, height: 60 },
  mobile: { key: "1cfab5211c0612470db95279fc2407ba", width: 320, height: 50 },
  rectangle: { key: "efa30965966bac7936cecb7b5d5bbed6", width: 300, height: 250 },
  medium: { key: "a00951d2bc7bfbfd598c88d322af0de7", width: 160, height: 300 },
  skyscraper: { key: "b28b09dc6484fe7788d44430b53f0191", width: 160, height: 600 }
};

export default function AdSlot({ format = "rectangle", className = "" }) {
  const reactId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const type = String(format || "rectangle").toLowerCase();
  const zone = type === "zone";
  const config = DISPLAY[type] || DISPLAY.rectangle;
  const frameWidth = zone ? 320 : config.width;
  const frameHeight = zone ? 90 : config.height;
  const source = zone
    ? `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;padding:0;width:100%;min-height:90px;overflow:hidden;background:transparent}#${ZONE_ID}{width:100%;min-height:90px}</style></head><body><div id="${ZONE_ID}"></div><script async data-cfasync="false" src="${ZONE_SRC}"></script></body></html>`
    : `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:transparent}body{display:flex;align-items:center;justify-content:center}iframe{max-width:100%;border:0}</style><script>window.atOptions={key:"${config.key}",format:"iframe",height:${config.height},width:${config.width},params:{}};</script><script async data-cfasync="false" src="https://bancadeltempoidea.org/22/${config.key}"></script></head><body></body></html>`;
  const href = SMARTLINK + "?psid=qscans_" + encodeURIComponent(type) + "&placement=" + encodeURIComponent(reactId);

  return <div className={"qscans-ad-slot qscans-ad-" + type + " " + className} aria-label="Advertisement">
    <span className="qscans-ad-label">ADVERTISEMENT · SPONSORED</span>
    <div className="qscans-ad-render" data-ad-placement={type}>
      <iframe
        title={"Adsterra " + type + " advertisement"}
        width={frameWidth}
        height={frameHeight}
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation"
        srcDoc={source}
      />
    </div>
    <a className="qscans-ad-smartlink" href={href} target="_blank" rel="sponsored nofollow noopener noreferrer" aria-label="Open sponsored offer">
      <span className="qscans-ad-mark" aria-hidden="true">Q</span>
      <span className="qscans-ad-copy"><strong>Discover sponsored offers</strong><small>Explore this sponsored link from QScans partners.</small></span>
      <span className="qscans-ad-action">Explore offer ↗</span>
    </a>
  </div>;
}
