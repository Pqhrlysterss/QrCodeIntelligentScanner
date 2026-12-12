import React, { useId } from "react";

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
  const fallback = `<a class="house-ad" href="https://www.qscans.top/plans-and-billing" target="_top" rel="noopener"><span class="house-mark">Q</span><span class="house-copy"><b>Make more of your digital workspace</b><small>Discover QScans tools for documents, QR codes and productivity.</small></span><span class="house-cta">Explore QScans</span></a>`;
  const source = zone
    ? `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;padding:0;width:100%;min-height:90px;overflow:hidden;background:transparent}.house-ad{box-sizing:border-box;display:flex;align-items:center;gap:9px;width:100%;height:90px;padding:10px 12px;border-radius:8px;background:linear-gradient(110deg,#102d5b,#1763a6);color:#fff;text-decoration:none;font:13px Arial,sans-serif}.house-mark{display:grid;place-items:center;flex:0 0 36px;height:36px;border-radius:9px;background:#fff;color:#16447c;font-weight:900;font-size:20px}.house-copy{display:grid;gap:4px;min-width:0;flex:1}.house-copy b{font-size:13px}.house-copy small{font-size:10px;line-height:1.25;color:#e3efff}.house-cta{padding:8px 9px;border-radius:6px;background:#fff;color:#16447c;font-weight:800;font-size:10px;white-space:nowrap}#${ZONE_ID}{width:100%;min-height:90px;position:relative}#${ZONE_ID} iframe{position:absolute;inset:0;z-index:2;border:0;max-width:100%}</style></head><body><div id="${ZONE_ID}">${fallback}</div><script>const root=document.getElementById("${ZONE_ID}");new MutationObserver(()=>{if(root.children.length>1||root.querySelector("iframe")){const house=root.querySelector(".house-ad");if(house)house.remove();}}).observe(root,{childList:true,subtree:true});</script><script async data-cfasync="false" src="${ZONE_SRC}"></script></body></html>`
    : `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:transparent}.house-ad{box-sizing:border-box;position:absolute;inset:0;z-index:1;display:flex;align-items:center;justify-content:center;gap:10px;width:100%;height:100%;padding:10px;border-radius:8px;background:linear-gradient(110deg,#102d5b,#1763a6);color:#fff;text-decoration:none;font:13px Arial,sans-serif}.house-mark{display:grid;place-items:center;flex:0 0 36px;height:36px;border-radius:9px;background:#fff;color:#16447c;font-weight:900;font-size:20px}.house-copy{display:grid;gap:4px;min-width:0;flex:1}.house-copy b{font-size:13px}.house-copy small{font-size:10px;line-height:1.25;color:#e3efff}.house-cta{padding:8px 9px;border-radius:6px;background:#fff;color:#16447c;font-weight:800;font-size:10px;white-space:nowrap}body>iframe{position:absolute;inset:0;z-index:2;border:0;max-width:100%}</style><script>window.atOptions={key:"${config.key}",format:"iframe",height:${config.height},width:${config.width},params:{}};</script></head><body>${fallback}<script>const house=document.querySelector(".house-ad");new MutationObserver(()=>{if(document.querySelector("body>iframe")){if(house)house.remove();}}).observe(document.body,{childList:true,subtree:true});</script><script async data-cfasync="false" src="https://bancadeltempoidea.org/22/${config.key}"></script></body></html>`;

  return <div className={"qscans-ad-slot qscans-ad-" + type + " " + className} aria-label="Advertisement">
    <span className="qscans-ad-label">ADVERTISEMENT · SPONSORED</span>
    <div className="qscans-ad-render" data-ad-placement={type}>
      <iframe
        title={"Adsterra " + type + " display banner"}
        width={frameWidth}
        height={frameHeight}
        loading="eager"
        referrerPolicy="strict-origin-when-cross-origin"
        srcDoc={source}
      />
    </div>
  </div>;
}
