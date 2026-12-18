import React from "react";

const SCRIPT_URL="https://bancadeltempoidea.org/21/acb0759cb52d9198edfaae26fecb09d0";
const CONTAINER_ID="container-acb0759cb52d9198edfaae26fecb09d0";
const DESTINATION="https://asiafilm.org/4/3f0c09eb4c71484f59282e4c4c11e188";
const AD_DOCUMENT='<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;padding:0;background:transparent;overflow:hidden}#'+CONTAINER_ID+'{width:100%;min-height:90px;display:grid;place-items:center}</style></head><body><script async fetchpriority="high" data-cfasync="false" src="'+SCRIPT_URL+'"><\/script><div id="'+CONTAINER_ID+'"></div></body></html>';

export default function ExternalVisitorAds({className=""}){
 return <aside className={"qscans-external-visitor-ad "+className} aria-label="Advertisement">
  <span className="qscans-ad-label">ADVERTISEMENT · SPONSORED</span>
  <iframe title="Sponsored advertisement" className="qscans-external-ad-frame" srcDoc={AD_DOCUMENT} loading="lazy" sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox" referrerPolicy="strict-origin-when-cross-origin"/>
  <a className="qscans-external-ad-link" href={DESTINATION} target="_blank" rel="sponsored noopener noreferrer">Sponsored link · Discover more</a>
 </aside>;
}
