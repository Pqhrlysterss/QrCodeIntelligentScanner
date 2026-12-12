import React, { useEffect, useId, useRef } from "react";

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
// The publisher's embed snippets rely on window.atOptions. Queue them so two
// placements never overwrite one another while their external scripts load.
let scriptQueue = Promise.resolve();

export default function AdSlot({ format = "rectangle", className = "" }) {
  const reactId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const hostRef = useRef(null);
  const type = String(format || "rectangle").toLowerCase();
  const zone = type === "zone";
  const config = DISPLAY[type] || DISPLAY.rectangle;
  const href = SMARTLINK + "?psid=qscans_" + encodeURIComponent(type);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    let cancelled = false;
    const load = async () => {
      if (zone) {
        const container = document.createElement("div");
        container.id = ZONE_ID;
        host.appendChild(container);
        const script = document.createElement("script");
        script.async = true;
        script.fetchPriority = "high";
        script.dataset.cfasync = "false";
        script.src = ZONE_SRC;
        script.onload = () => {};
        if (!cancelled) host.appendChild(script);
        return;
      }
      scriptQueue = scriptQueue.then(() => new Promise(resolve => {
        if (cancelled) return resolve();
        window.atOptions = { key: config.key, format: "iframe", height: config.height, width: config.width, params: {} };
        const script = document.createElement("script");
        script.dataset.cfasync = "false";
        script.src = "https://bancadeltempoidea.org/22/" + config.key;
        script.onload = () => resolve();
        script.onerror = () => resolve();
        host.appendChild(script);
      }));
      await scriptQueue;
    };
    load();
    return () => { cancelled = true; };
  }, [config.key, config.height, config.width, reactId, zone]);

  return <div className={"qscans-ad-slot qscans-ad-" + type + " " + className} aria-label="Advertisement">
    <span className="qscans-ad-label">ADVERTISEMENT · SPONSORED</span>
    <div className="qscans-ad-render" ref={hostRef} data-ad-placement={type}/>
    <a className="qscans-ad-smartlink" href={href} target="_blank" rel="sponsored nofollow noopener noreferrer" aria-label="Open sponsored offer">
      <span className="qscans-ad-mark" aria-hidden="true">Q</span>
      <span className="qscans-ad-copy"><strong>Discover sponsored offers</strong><small>Explore this sponsored link from QScans partners.</small></span>
      <span className="qscans-ad-action">Explore offer ↗</span>
    </a>
  </div>;
}
