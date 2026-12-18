import React,{useEffect} from "react";
import AdSlot from "./AdSlot.jsx";

const SOCIAL_BAR_SCRIPT = "https://bancadeltempoidea.org/14/e03b190ccbe0497a03448b91fe320dd5";
export default function ExternalVisitorAds({className=""}) {
  useEffect(()=>{
    if(document.getElementById("qscans-adsterra-socialbar")) return;
    const script=document.createElement("script");
    script.id="qscans-adsterra-socialbar";
    script.async=true;
    script.setAttribute("data-cfasync","false");
    script.src=SOCIAL_BAR_SCRIPT;
    document.body.appendChild(script);
  },[]);
  return <AdSlot format="banner" className={"external-visitor-banner "+className}/>;
}
