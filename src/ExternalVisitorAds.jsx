import React,{useEffect} from "react";

const SCRIPT_URL="https://bancadeltempoidea.org/21/acb0759cb52d9198edfaae26fecb09d0";
const CONTAINER_ID="container-acb0759cb52d9198edfaae26fecb09d0";
const DESTINATION="https://asiafilm.org/4/3f0c09eb4c71484f59282e4c4c11e188";

export default function ExternalVisitorAds({className=""}){
 useEffect(()=>{
  const root=document.getElementById(CONTAINER_ID);
  if(!root||root.dataset.loaded==="true")return;
  root.dataset.loaded="true";
  const script=document.createElement("script");
  script.async=true;
  script.fetchPriority="high";
  script.dataset.cfasync="false";
  script.src=SCRIPT_URL;
  root.parentNode?.insertBefore(script,root);
  return()=>{script.remove();delete root.dataset.loaded;};
 },[]);
 return <aside className={"qscans-external-visitor-ad "+className} aria-label="Advertisement">
  <span className="qscans-ad-label">ADVERTISEMENT · SPONSORED</span>
  <div id={CONTAINER_ID} className="qscans-external-ad-container"/>
  <a className="qscans-external-ad-link" href={DESTINATION} target="_blank" rel="sponsored noopener noreferrer">Sponsored link · Discover more</a>
 </aside>;
}
