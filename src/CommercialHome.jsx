import React from "react";
import {ArrowUpRight,ScanLine,QrCode,FileText,FileSpreadsheet,Presentation,PenTool,Layers,FolderKanban,Users,ShieldCheck,Image,Workflow,Globe2,Search,FileCheck2,AudioLines,Camera,Building2,ChartNoAxesCombined} from "lucide-react";

const workspaces=[
 {eyebrow:"OFFICE & DOCUMENTS",title:"Office Suite",description:"Create and manage business documents, spreadsheets and presentations in one connected workspace.",icon:FileText,tone:"violet",items:["Word Studio","Excel Studio","PowerPoint Studio"]},
 {eyebrow:"PDF & PAPERWORK",title:"PDF Studio",description:"Prepare, review, combine, resize, convert and sign supported documents.",icon:FileCheck2,tone:"blue",items:["PDF Studio","Document Converter","Electronic Signature"]},
 {eyebrow:"DESIGN & BRAND",title:"Creative Studio",description:"Build brand identities, marketing artwork, multi-page layouts and reusable design assets.",icon:Layers,tone:"amber",items:["Creative Studio","Vecta Studio","Template Library"]},
 {eyebrow:"SCAN & CAPTURE",title:"Intelligent Scanning",description:"Create QR experiences, scan codes and documents, and organise captured information.",icon:ScanLine,tone:"green",items:["QR & Barcode Studio","Smart Scanner","Document Scanner"]},
 {eyebrow:"BUSINESS OPERATIONS",title:"Business Workspaces",description:"Organise team projects, business files, reusable templates and shared working processes.",icon:Building2,tone:"slate",items:["Business Workspaces","Template Library","Documents"]}
];
const quickActions=[
 {title:"Create a document",detail:"Start a proposal, report or business letter.",page:"Word Studio",icon:FileText},
 {title:"Build a spreadsheet",detail:"Work with tables, calculations and business data.",page:"Excel Studio",icon:FileSpreadsheet},
 {title:"Prepare a presentation",detail:"Structure a pitch, company profile or training deck.",page:"PowerPoint Studio",icon:Presentation},
 {title:"Design brand artwork",detail:"Create editable visual assets and brand materials.",page:"Creative Studio",icon:PenTool},
 {title:"Scan a document",detail:"Capture pages and work with supported OCR tools.",page:"Document Scanner",icon:Camera},
 {title:"Create a QR code",detail:"Generate a code for a link, message or identifier.",page:"QR & Barcode Studio",icon:QrCode}
];
export default function CommercialHome({setActive,user,hasPaidAccess,templateCount=0}){
 return <div className="commercial-home">
  <section className="commercial-hero">
   <div className="commercial-hero-copy">
    <span className="commercial-kicker"><span/> QSCANS PROFESSIONAL WORKSPACE</span>
    <h2>One workspace.<br/><em>More ways to get work done.</em></h2>
    <p>Bring business documents, spreadsheets, presentations, creative production, scanning and team workflows together in one professional platform.</p>
    <div className="commercial-hero-actions">
     <button className="commercial-primary" onClick={()=>setActive("Office Suite")}>Open Office Suite <ArrowUpRight size={17}/></button>
     <button className="commercial-secondary" onClick={()=>setActive("Template Library")}>Explore templates</button>
    </div>
    <div className="commercial-trust-row"><span><ShieldCheck size={15}/> Account-based workspace</span><span><Users size={15}/> Individual and team workflows</span><span><Workflow size={15}/> Connected productivity tools</span></div>
   </div>
   <div className="commercial-hero-art" aria-hidden="true">
    <div className="commercial-art-window"><div className="commercial-art-toolbar"><i/><i/><i/><span>QScans Workspace</span></div><div className="commercial-art-grid"><div className="commercial-art-sidebar"><b/><b/><b/><b/></div><div className="commercial-art-page"><div/><div/><div/><div/><div/><div/></div><div className="commercial-art-sheet"><span/><span/><span/><span/><span/><span/><span/><span/><span/></div></div></div>
    <div className="commercial-float-card"><ChartNoAxesCombined size={18}/><span><b>Business-ready tools</b><small>Documents · Data · Design</small></span></div>
   </div>
  </section>
  <section className="commercial-bottom-band qheystv-dashboard-promo"><div><span>QHEYSTV · ENTERTAINMENT</span><h3>Movies, series, live events and more — in one entertainment destination.</h3><p>Explore Nollywood, Bollywood, TV shows, documentaries, action, sports, WWE, boxing and other available categories. Supported streams play inside the Qheystv viewing experience where the source permits it.</p></div><button onClick={()=>setActive("Qheystv")}>Open Qheystv <ArrowUpRight size={16}/></button></section>
  <section className="commercial-bottom-band youtube-integration-promo"><div><span>YOUTUBE API INTEGRATION · GLOBAL COMPLIANCE</span><h3>Explore our YouTube technology integration</h3><p>Learn how QScans and QHeystv use YouTube API Services for video discovery and public metadata, and read about our approach to YouTube branding, platform policies, privacy and applicable global requirements.</p></div><button onClick={()=>setActive("YouTube & Global Compliance")}>View YouTube integration & compliance <ArrowUpRight size={16}/></button></section>
  <section className="commercial-metrics">
   <div><span>YOUR WORKSPACE</span><b>{user?.email?"Personal account":"Guest access"}</b><small>{hasPaidAccess?"Paid workspace access":"Free access · Upgrade for eligible premium tools"}</small></div>
   <div><span>PRODUCTIVITY AREAS</span><b>5 connected suites</b><small>Office, PDF, design, scanning and business</small></div>
   <div><span>TEMPLATE LIBRARY</span><b>{templateCount.toLocaleString()}+ templates</b><small>Available catalogue entries</small></div>
   <div><span>WORK ANYWHERE</span><b>One browser workspace</b><small>Responsive desktop and mobile interface</small></div>
  </section>
  <section className="commercial-section-head"><div><span>THE QSCANS PLATFORM</span><h3>Professional workspaces</h3><p>Choose a complete work area or jump directly to one of its specialist tools.</p></div><button onClick={()=>setActive("Business Workspaces")}>View business workspace <ArrowUpRight size={15}/></button></section>
  <section className="commercial-suite-grid">
   {workspaces.map((suite,index)=><article className="commercial-suite-card" key={suite.title}>
    <div className={"commercial-suite-icon "+suite.tone}><suite.icon size={23}/></div><small>{suite.eyebrow}</small><h4>{suite.title}</h4><p>{suite.description}</p>
    <div className="commercial-suite-links">{suite.items.map(item=><button key={item} onClick={()=>setActive(item)}>{item}<ArrowUpRight size={13}/></button>)}</div>
    <button className="commercial-suite-open" onClick={()=>setActive(suite.title==="Intelligent Scanning"?"Smart Scanner":suite.title)}>Open workspace <ArrowUpRight size={15}/></button>
   </article>)}
  </section>
  <section className="commercial-quick-section">
   <div className="commercial-section-head"><div><span>START A TASK</span><h3>Quick actions</h3><p>Launch a common task without navigating through the full menu.</p></div></div>
   <div className="commercial-quick-grid">{quickActions.map(item=><button key={item.title} onClick={()=>setActive(item.page)}><span><item.icon size={19}/></span><b>{item.title}</b><small>{item.detail}</small><ArrowUpRight className="commercial-quick-arrow" size={15}/></button>)}</div>
  </section>
  <section className="commercial-bottom-band">
   <div><span>BUILT FOR REAL WORK</span><h3>From a first draft to a finished business deliverable.</h3><p>Open a workspace, choose a template, build your content and export supported formats. Availability depends on each tool and your account plan.</p></div>
   <button onClick={()=>setActive("Template Library")}>Browse the template library <ArrowUpRight size={16}/></button>
  </section>
 </div>;
}
