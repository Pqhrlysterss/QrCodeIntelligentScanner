import React from "react";

const units = {
  zone: {
    width: 300, height: 250,
    html: '<script async fetchpriority="high" data-cfasync="false" src="https://bancadeltempoidea.org/21/acb0759cb52d9198edfaae26fecb09d0"><\/script><div id="container-acb0759cb52d9198edfaae26fecb09d0"></div>'
  },
  leaderboard: {
    width: 728, height: 90, key: "e007f50396df01794ec43a4768994745"
  },
  rectangle: {
    width: 300, height: 250, key: "efa30965966bac7936cecb7b5d5bbed6"
  },
  skyscraper: {
    width: 160, height: 600, key: "b28b09dc6484fe7788d44430b53f0191"
  },
  halfPage: {
    width: 160, height: 300, key: "a00951d2bc7bfbfd598c88d322af0de7"
  },
  banner: {
    width: 468, height: 60, key: "2aaee91b36a146c418e5a530cb11e874"
  },
  mobile: {
    width: 320, height: 50, key: "1cfab5211c0612470db95279fc2407ba"
  }
};

function makeDocument(unit) {
  if (unit.html) return '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;display:grid;place-items:center;overflow:hidden">'+unit.html+'</body></html>';
  const options = "var atOptions = { 'key': '"+unit.key+"', 'format': 'iframe', 'height': "+unit.height+", 'width': "+unit.width+", 'params': {} };";
  return '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;overflow:hidden"><script>'+options+'<\/script><script data-cfasync="false" src="https://bancadeltempoidea.org/22/'+unit.key+'"><\/script></body></html>';
}

export default function AdSlot({ format = "rectangle", className = "" }) {
  const unit = units[format] || units.rectangle;
  return <div className={"qscans-ad-slot "+className} aria-label="Advertisement">
    <span className="qscans-ad-label">ADVERTISEMENT</span>
    <iframe
      title={"Advertisement "+format}
      width={unit.width}
      height={unit.height}
      loading="lazy"
      referrerPolicy="strict-origin"
      sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
      srcDoc={makeDocument(unit)}
    />
  </div>;
}
