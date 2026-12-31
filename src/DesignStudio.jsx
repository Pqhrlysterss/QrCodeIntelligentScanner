import React,{useEffect,useMemo,useRef,useState} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {PDFDocument} from "pdf-lib";
import JSZip from "jszip";
import {Download,Image as ImageIcon,Palette,LayoutTemplate,RotateCcw,Type,Square,Circle,Minus,Star,Copy,Trash2,ArrowUp,ArrowDown,FileImage,FileText,Layers,Shapes,AlignLeft,AlignCenter,AlignRight,Move,Plus,Check} from "lucide-react";

const palettes=[
 ["#10233f","#f4c76b","#ffffff"],["#f5eee3","#1d3557","#c66b45"],["#e7f2ed","#174d3c","#d6a84b"],
 ["#171717","#f7f4ed","#e9b949"],["#f0eaff","#3f2c75","#d6b9ff"],["#fff0f2","#8c2542","#f6b7c5"],
 ["#eaf3fb","#173b67","#5b9bd5"],["#f4f1e8","#4c493e","#a7a18c"],["#eef2ff","#3730a3","#818cf8"],
 ["#ecfeff","#155e75","#06b6d4"],["#fff7ed","#9a3412","#fb923c"],["#f0fdf4","#166534","#4ade80"]
];
const sizes={
 "A6 portrait · 105 × 148 mm":[1240,1748],"A6 landscape · 148 × 105 mm":[1748,1240],
 "A5 portrait · 148 × 210 mm":[1748,2480],"A5 landscape · 210 × 148 mm":[2480,1748],
 "A4 portrait · 210 × 297 mm":[2480,3508],"A4 landscape · 297 × 210 mm":[3508,2480],
 "A3 portrait · 297 × 420 mm":[3508,4961],"A3 landscape · 420 × 297 mm":[4961,3508],
 "A2 poster · 420 × 594 mm":[4961,7016],"A1 poster · 594 × 841 mm":[7016,9933],
 "A0 large poster · 841 × 1189 mm":[9933,14043],
 "B5 · 176 × 250 mm":[2079,2953],"B4 · 250 × 353 mm":[2953,4172],"B3 · 353 × 500 mm":[4172,5906],"B2 · 500 × 707 mm":[5906,8350],"B1 · 707 × 1000 mm":[8350,11811],
 "C5 envelope · 162 × 229 mm":[1913,2705],"C4 envelope · 229 × 324 mm":[2705,3827],"DL envelope · 110 × 220 mm":[1299,2598],
 "US Executive · 7.25 × 10.5 in":[2175,3150],"US Statement · 5.5 × 8.5 in":[1650,2550],"Arch A · 9 × 12 in":[2700,3600],"Arch B · 12 × 18 in":[3600,5400],
 "Letter · 8.5 × 11 in":[2550,3300],"Legal · 8.5 × 14 in":[2550,4200],"Tabloid · 11 × 17 in":[3300,5100],
 "Square post":[1080,1080],"Instagram portrait":[1080,1350],"Story / Reel":[1080,1920],
 "YouTube thumbnail":[1280,720],"Web banner":[1600,600],"Website hero · 1920 × 640":[1920,640],
 "LinkedIn banner":[1584,396],"Facebook cover":[1640,624],"Email header":[1200,400],
 "Business card · 90 × 50 mm":[1063,591],"US business card · 3.5 × 2 in":[1050,600],
 "Postcard · 6 × 4 in":[1800,1200],"DL flyer · 99 × 210 mm":[1169,2480],
 "Roll-up banner · 850 × 2000 mm":[10039,23622],"Large banner · 3000 × 1000 mm":[35433,11811],
 "Custom size":[2480,3508]
};
const printSizeMm={
 "A6 portrait · 105 × 148 mm":[105,148],"A6 landscape · 148 × 105 mm":[148,105],
 "A5 portrait · 148 × 210 mm":[148,210],"A5 landscape · 210 × 148 mm":[210,148],
 "A4 portrait · 210 × 297 mm":[210,297],"A4 landscape · 297 × 210 mm":[297,210],
 "A3 portrait · 297 × 420 mm":[297,420],"A3 landscape · 420 × 297 mm":[420,297],
 "A2 poster · 420 × 594 mm":[420,594],"A1 poster · 594 × 841 mm":[594,841],
 "A0 large poster · 841 × 1189 mm":[841,1189],
 "B5 · 176 × 250 mm":[176,250],"B4 · 250 × 353 mm":[250,353],"B3 · 353 × 500 mm":[353,500],"B2 · 500 × 707 mm":[500,707],"B1 · 707 × 1000 mm":[707,1000],
 "C5 envelope · 162 × 229 mm":[162,229],"C4 envelope · 229 × 324 mm":[229,324],"DL envelope · 110 × 220 mm":[110,220],
 "US Executive · 7.25 × 10.5 in":[184.2,266.7],"US Statement · 5.5 × 8.5 in":[139.7,215.9],"Arch A · 9 × 12 in":[228.6,304.8],"Arch B · 12 × 18 in":[304.8,457.2],
 "Letter · 8.5 × 11 in":[215.9,279.4],"Legal · 8.5 × 14 in":[215.9,355.6],"Tabloid · 11 × 17 in":[279.4,431.8],
 "Business card · 90 × 50 mm":[90,50],"US business card · 3.5 × 2 in":[88.9,50.8],
 "Postcard · 6 × 4 in":[152.4,101.6],"DL flyer · 99 × 210 mm":[99,210],
 "Roll-up banner · 850 × 2000 mm":[850,2000],"Large banner · 3000 × 1000 mm":[3000,1000]
};
const presets=[
 {name:"Brand Identity",category:"Branding",title:"Make your mark",subtitle:"A clear identity for a bold new chapter.",size:"Square post",layout:"logo"},
 {name:"Business Flyer",category:"Marketing",title:"A better way to grow",subtitle:"Professional services. Thoughtful solutions. Real results.",size:"A4 portrait",layout:"editorial"},
 {name:"Social Media Post",category:"Social",title:"Your next big idea",subtitle:"Create something worth sharing.",size:"Square post",layout:"bold"},
 {name:"Instagram Story",category:"Social",title:"Something exciting is coming",subtitle:"Stay tuned. More details soon.",size:"Story / Reel",layout:"bold"},
 {name:"Event Poster",category:"Events",title:"You are invited",subtitle:"Date · Time · Venue · Booking information",size:"Poster",layout:"event"},
 {name:"Brochure Cover",category:"Print",title:"Discover what is possible",subtitle:"A considered approach to better business.",size:"A4 portrait",layout:"editorial"},
 {name:"Business Card",category:"Stationery",title:"Your Name",subtitle:"Your role · Phone · Email · Website",size:"Business card",layout:"card"},
 {name:"Restaurant Menu",category:"Hospitality",title:"The good table",subtitle:"Fresh ingredients · Thoughtful cooking",size:"A4 portrait",layout:"editorial"},
 {name:"Podcast Cover",category:"Media",title:"THE BIG CONVERSATION",subtitle:"Ideas, people and stories that move us.",size:"Square post",layout:"bold"},
 {name:"YouTube Thumbnail",category:"Media",title:"WATCH THIS",subtitle:"A fresh perspective starts here.",size:"YouTube thumbnail",layout:"bold"},
 {name:"Web Banner",category:"Digital",title:"Build your next chapter",subtitle:"Explore the tools and services to move forward.",size:"Web banner",layout:"banner"},
 {name:"Product Promotion",category:"Marketing",title:"Meet your new favourite",subtitle:"Designed for everyday excellence.",size:"Square post",layout:"product"}
];
const designIndustries=["Agriculture","Banking","Construction","Education","Healthcare","Hospitality","Manufacturing","Mining","Retail","Transport","Logistics","Technology","Telecommunications","Energy","Real Estate","Professional Services","Nonprofit","Government","Media","Entertainment","Tourism","Food Services","Insurance","Legal Services","Financial Services","Beauty & Wellness","Automotive","Sports","Events","Fashion","E-commerce","Security","Engineering","Architecture","Research","Human Resources","Marketing","Consulting","Property Management","Community Development","Water & Sanitation","Renewable Energy","Pharmaceuticals","Creative Agencies","Software","Wholesale","Public Utilities","Faith Organisations","Small Business","Export & Trade"];
const designGoals=["Brand launch","Product promotion","Service awareness","Event invitation","Seasonal campaign","Customer appreciation","New location opening","Recruitment campaign","Community announcement","Sales offer","Educational campaign","Portfolio showcase","Corporate announcement","Fundraising appeal","Digital campaign","Menu promotion","Property listing","Conference programme","Webinar promotion","Newsletter feature"];
const designVariants=Array.from({length:10000},(_,i)=>{const base=presets[i%presets.length],industry=designIndustries[i%designIndustries.length],goal=designGoals[Math.floor(i/designIndustries.length)%designGoals.length],styleIndex=Math.floor(i/presets.length)%12;return {...base,name:industry+" · "+goal+" · "+base.name,title:industry+" "+goal,subtitle:"A "+base.category.toLowerCase()+" design for "+industry.toLowerCase()+" audiences: "+goal.toLowerCase()+". Replace the sample copy with approved details, brand assets and a clear call to action.",category:base.category,industry,goal,styleIndex,size:base.size,layout:base.layout,variantIndex:i};});
const safeName=value=>String(value||"qscans-design").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"qscans-design";
const makeId=()=> "layer-"+Date.now()+"-"+Math.random().toString(36).slice(2,7);
const defaultLayers=(preset,colors)=>{
 const i=Number(preset.variantIndex)||0,layout=(preset.layout||"editorial"),mode=i%12,accent=colors[1],ink=colors[2];
 const brand={id:"brand",type:"text",name:"Brand name",text:"YOUR BRAND",x:100,y:145,fontSize:28,color:accent,weight:700,letterSpacing:5};
 const headline={id:"headline",type:"text",name:"Headline",text:preset.title,x:100,y:mode%3===0?390:430,fontSize:mode%4===0?88:mode%4===1?68:76,color:ink,weight:800,letterSpacing:mode%3===0?1:0};
 const subtitle={id:"subtitle",type:"text",name:"Supporting copy",text:preset.subtitle,x:100,y:560,fontSize:30,color:ink,weight:400,letterSpacing:0};
 const blocks=[
  {id:"accent-shape",type:"circle",name:"Accent circle",x:850,y:130,width:270,height:270,fill:accent,opacity:.2,stroke:"none",strokeWidth:0},
  {id:"accent-panel",type:"rect",name:"Colour panel",x:0,y:760,width:1240,height:320,fill:accent,opacity:.94,rx:0},
  {id:"side-bar",type:"rect",name:"Editorial side bar",x:0,y:0,width:34,height:1240,fill:accent,opacity:1,rx:0},
  {id:"frame",type:"rect",name:"Fine frame",x:55,y:55,width:1120,height:1030,fill:"none",stroke:accent,strokeWidth:8,rx:12},
  {id:"top-rule",type:"line",name:"Top rule",x:100,y:245,x2:1100,y2:245,stroke:accent,strokeWidth:9},
  {id:"badge",type:"star",name:"Feature badge",x:930,y:760,width:170,height:170,fill:accent,opacity:.95,stroke:"none",strokeWidth:0},
  {id:"corner",type:"path",name:"Corner flourish",x:820,y:780,d:"M 0 180 Q 140 0 320 0",fill:"none",stroke:accent,strokeWidth:18},
  {id:"double-rule",type:"line",name:"Double rule",x:100,y:690,x2:850,y2:690,stroke:accent,strokeWidth:4},
  {id:"circle-outline",type:"circle",name:"Outline motif",x:820,y:160,width:300,height:300,fill:"none",stroke:accent,strokeWidth:10},
  {id:"bottom-band",type:"rect",name:"Bottom band",x:0,y:920,width:1240,height:160,fill:accent,opacity:.9,rx:0},
  {id:"vertical-rule",type:"line",name:"Vertical divider",x:720,y:280,x2:720,y2:940,stroke:accent,strokeWidth:8},
  {id:"decor-star",type:"star",name:"Decorative star",x:920,y:210,width:190,height:190,fill:accent,opacity:.9,stroke:"none",strokeWidth:0}
 ];
 const motif=blocks[mode];
 const copy={id:"detail",type:"text",name:"Supporting detail",text:mode%2===0?"DISCOVER · CREATE · GROW":"QUALITY  /  PURPOSE  /  RESULTS",x:100,y:mode%3===1?760:680,fontSize:24,color:mode%3===1?"#ffffff":accent,weight:700,letterSpacing:3};
 const layoutLayer=layout==="banner"?{...motif,x:720,y:120}:layout==="card"?{...motif,x:780,y:650}:layout==="product"?{...motif,x:760,y:180}:motif;
 const imageByCategory={
  Branding:"https://images.unsplash.com/photo-1557683316-973673baf926?auto=format&fit=crop&w=1200&q=85",
  Marketing:"https://images.unsplash.com/photo-1558655146-9f40138edfeb?auto=format&fit=crop&w=1200&q=85",
  Social:"https://images.unsplash.com/photo-1611162617474-5b21e879e113?auto=format&fit=crop&w=1200&q=85",
  Events:"https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1200&q=85",
  Print:"https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=1200&q=85",
  Stationery:"https://images.unsplash.com/photo-1517842645767-c639042777db?auto=format&fit=crop&w=1200&q=85",
  Hospitality:"https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1200&q=85",
  Media:"https://images.unsplash.com/photo-1478737270239-2f02b77fc618?auto=format&fit=crop&w=1200&q=85",
  Digital:"https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1200&q=85"
 };
 const imageLayer={id:"template-photo",type:"image",name:"Template photography · replaceable",href:imageByCategory[preset.category]||imageByCategory.Branding,x:mode%3===0?690:720,y:mode%3===1?300:250,width:mode%3===2?430:460,height:mode%3===2?340:520,opacity:.96,brightness:100,contrast:105,saturation:105};
 const cta={id:"cta",type:"rect",name:"Call-to-action panel",x:100,y:mode%3===1?850:900,width:420,height:88,fill:accent,opacity:.96,rx:14};
 const ctaText={id:"cta-text",type:"text",name:"Call to action",text:"LEARN MORE  ·  GET IN TOUCH",x:130,y:955,fontSize:23,color:"#ffffff",weight:700,letterSpacing:1};
 return [imageLayer,brand,headline,subtitle,layoutLayer,copy,cta,ctaText];
};
function readDraft(){try{return JSON.parse(localStorage.getItem("qscans:design:studio-v2")||"null");}catch{return null;}}
function downloadBlob(blob,name){const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1500);}
function StarPoints(cx,cy,outer,inner,count=5){const points=[];for(let i=0;i<count*2;i++){const r=i%2?inner:outer,a=-Math.PI/2+i*Math.PI/count;points.push((cx+Math.cos(a)*r)+","+(cy+Math.sin(a)*r));}return points.join(" ");}
export default function DesignStudio({initialTemplate=null,initialImage=null,supabase=null,user=null}){
 const saved=useMemo(()=>readDraft(),[]);
 const [template,setTemplate]=useState(saved?.template||initialTemplate?.name||"Brand Identity");
 const [title,setTitle]=useState(saved?.title||"Make your mark");
 const [subtitle,setSubtitle]=useState(saved?.subtitle||"A clear identity for a bold new chapter.");
 const [brand,setBrand]=useState(saved?.brand||"YOUR BRAND");
 const [sizeName,setSizeName]=useState(saved?.sizeName||"Square post");
 const [printWidthMm,setPrintWidthMm]=useState(saved?.printWidthMm||210);
 const [printHeightMm,setPrintHeightMm]=useState(saved?.printHeightMm||297);
 const [printBleedMm,setPrintBleedMm]=useState(saved?.printBleedMm??3);
 const [printMarginMm,setPrintMarginMm]=useState(saved?.printMarginMm??5);
 const [printDpi,setPrintDpi]=useState(saved?.printDpi||300);
 const [showPrintSetup,setShowPrintSetup]=useState(false);
 const [palette,setPalette]=useState(saved?.palette??0);
 const [accent,setAccent]=useState(saved?.accent||palettes[0][1]);
 const [background,setBackground]=useState(saved?.background||palettes[0][0]);
 const [transparent,setTransparent]=useState(saved?.transparent??false);
 const [layers,setLayers]=useState(saved?.layers||defaultLayers(presets[0],palettes[0]));
 const [artboards,setArtboards]=useState(saved?.artboards||[{id:"artboard-1",name:"Page 1",title:saved?.title||"Make your mark",subtitle:saved?.subtitle||"A clear identity for a bold new chapter.",background:saved?.background||palettes[0][0],layers:saved?.layers||defaultLayers(presets[0],palettes[0])}]);
 const [activeArtboardId,setActiveArtboardId]=useState(saved?.activeArtboardId||"artboard-1");
 const [selected,setSelected]=useState(saved?.selected||"headline");
 const [notice,setNotice]=useState("Your editable design is saved in this browser.");
 const [exportBusy,setExportBusy]=useState("");
 const [activeCategory,setActiveCategory]=useState("All");
 const [templateSearch,setTemplateSearch]=useState("");
 const [visibleDesignCount,setVisibleDesignCount]=useState(72);
 const [showGrid,setShowGrid]=useState(false);
 const [brandFont,setBrandFont]=useState(saved?.brandFont||"Arial");
 const [logoMark,setLogoMark]=useState(saved?.logoMark||"circle");
 const svgRef=useRef(null);
 const dragRef=useRef(null);
 const fileRef=useRef(null);
 const [brandKitName,setBrandKitName]=useState(saved?.brandKitName||"My brand kit");
 const [brandKit,setBrandKit]=useState(saved?.brandKit||false);
 const [brandKitId,setBrandKitId]=useState(null);
 const [brandKits,setBrandKits]=useState([]);
 const [brandBusy,setBrandBusy]=useState(false);
 const [zoom,setZoom]=useState(100);
 const [showBrandPanel,setShowBrandPanel]=useState(false);
 const [showTemplatePanel,setShowTemplatePanel]=useState(true);
 const [showLayerPanel,setShowLayerPanel]=useState(true);
 const colors=palettes[palette]||palettes[0];
 const accentColor=accent||colors[1];
 const [width,height]=sizeName==="Custom size"?[Math.round(printWidthMm/25.4*printDpi),Math.round(printHeightMm/25.4*printDpi)]:(sizes[sizeName]||sizes["Square post"]);
 const activeLayer=layers.find(layer=>layer.id===selected)||null;
 useEffect(()=>{try{localStorage.setItem("qscans:design:studio-v2",JSON.stringify({template,title,subtitle,brand,sizeName,palette,accent,background,transparent,layers,selected,brandFont,logoMark,brandKitName,brandKit,artboards,activeArtboardId,printWidthMm,printHeightMm,printBleedMm,printMarginMm,printDpi}));}catch{setNotice("This design is too large for browser draft storage. Export it to keep a copy.");}},[template,title,subtitle,brand,sizeName,palette,accent,background,transparent,layers,selected,brandFont,logoMark,brandKitName,brandKit,artboards,activeArtboardId]);
 useEffect(()=>{setArtboards(previous=>previous.map(page=>page.id===activeArtboardId?{...page,title,subtitle,background,layers}:page));},[activeArtboardId,title,subtitle,background,layers]);
 useEffect(()=>{let alive=true;const loadBrandKits=async()=>{if(!supabase||!user?.id)return;setBrandBusy(true);try{const {data,error}=await supabase.from("qscans_brand_kits").select("id,name,brand_name,colors,font_family,logo_mark,settings,updated_at").eq("user_id",user.id).order("updated_at",{ascending:false}).limit(20);if(error)throw error;if(!alive)return;setBrandKits(data||[]);if(data?.length){const kit=data[0],settings=kit.settings||{};setBrandKitId(kit.id);setBrandKitName(kit.name);setBrand(kit.brand_name||"");setBrandFont(kit.font_family||"Arial");setLogoMark(kit.logo_mark||"circle");if(Array.isArray(kit.colors)&&kit.colors.length){setBackground(kit.colors[0]||background);setAccent(kit.colors[1]||accentColor);}if(Number.isInteger(settings.palette))setPalette(settings.palette);setBrandKit(true);}}catch(error){if(alive)setNotice("Brand kit sync unavailable: "+(error.message||"Please try again."));}finally{if(alive)setBrandBusy(false);}};loadBrandKits();return()=>{alive=false;};},[supabase,user?.id]);
 useEffect(()=>{if(!initialImage?.image)return;const id=makeId();setLayers(previous=>[...previous,{id,type:"image",name:"AI generated artwork",x:width*.12,y:height*.16,width:width*.76,height:height*.58,href:initialImage.image,opacity:1,brightness:100,contrast:100,saturation:100}]);setSelected(id);setNotice("Gemini artwork imported as a movable, resizable image layer. Add your own text, logo and vector elements.");},[initialImage?.image]);
 useEffect(()=>{if(initialTemplate?.id){const name=initialTemplate.name||initialTemplate.title||"Brand Identity";const category=initialTemplate.category||"Branding";const preset=presets.find(x=>x.name===name)||presets.find(x=>x.category===category)||presets[0];const selectedPreset={...preset,...initialTemplate,name,title:name,subtitle:initialTemplate.description||preset.subtitle,category,layout:initialTemplate.layout||preset.layout,size:initialTemplate.size||preset.size,variantIndex:Number(initialTemplate.variantIndex)||0};const selectedColors=palettes[(Number(initialTemplate.tone)||0)%palettes.length];setTemplate(name);setTitle(name);setSubtitle(selectedPreset.subtitle);setSizeName(sizes[selectedPreset.size]?selectedPreset.size:"Square post");setBackground(selectedColors[0]);setAccent(selectedColors[1]);setPalette((Number(initialTemplate.tone)||0)%palettes.length);setLayers(defaultLayers(selectedPreset,selectedColors));setSelected("headline");setTransparent(false);setNotice(name+" opened as a fully editable visual design with image, text and vector layers. Replace the sample image with your own brand photography.");}},[initialTemplate?.id]);
 const switchArtboard=id=>{const page=artboards.find(item=>item.id===id);if(!page)return;setActiveArtboardId(id);setTitle(page.title||"");setSubtitle(page.subtitle||"");setBackground(page.background||"#ffffff");setLayers(page.layers||[]);setSelected("");setNotice(page.name+" opened. Edit this page independently.");};
 const addArtboard=()=>{const id=makeId(),page={id,name:"Page "+(artboards.length+1),title,subtitle,background,layers:JSON.parse(JSON.stringify(layers))};setArtboards(previous=>[...previous,page]);setActiveArtboardId(id);setNotice(page.name+" created as a separate editable artboard.");};
 const removeArtboard=()=>{if(artboards.length<=1){setNotice("Keep at least one artwork page.");return;}const remaining=artboards.filter(page=>page.id!==activeArtboardId),next=remaining[remaining.length-1];setArtboards(remaining);setActiveArtboardId(next.id);setTitle(next.title||"");setSubtitle(next.subtitle||"");setBackground(next.background||"#ffffff");setLayers(next.layers||[]);setSelected("");setNotice("Artwork page removed.");};
 const renderArtboardPng=async page=>{const markup=renderToStaticMarkup(<svg xmlns="http://www.w3.org/2000/svg" width={width} height={height} viewBox={"0 0 "+width+" "+height}>{page.layers.map(layer=>renderLayer(layer))}</svg>),url=URL.createObjectURL(new Blob([markup],{type:"image/svg+xml;charset=utf-8"}));try{return await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{const canvas=document.createElement("canvas"),pixelScale=Math.min(1,Math.sqrt(40000000/(width*height)));canvas.width=Math.max(1,Math.round(width*pixelScale));canvas.height=Math.max(1,Math.round(height*pixelScale));const ctx=canvas.getContext("2d");if(!transparent){ctx.fillStyle=page.background||background;ctx.fillRect(0,0,width,height);}ctx.drawImage(img,0,0,width,height);canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("Page render failed.")),"image/png");URL.revokeObjectURL(url);};img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error("Artwork page could not be rendered."));};img.src=url;});}catch(error){URL.revokeObjectURL(url);throw error;}};
 const exportArtboardsPdf=async()=>{setExportBusy("multipage");try{const pdf=await PDFDocument.create();for(const page of artboards){const png=await renderArtboardPng(page),image=await pdf.embedPng(await png.arrayBuffer()),target=pdf.addPage([width*.75,height*.75]);target.drawImage(image,{x:0,y:0,width:target.getWidth(),height:target.getHeight()});}downloadBlob(new Blob([await pdf.save()],{type:"application/pdf"}),safeName(template)+"-artboards.pdf");setNotice(artboards.length+" editable artwork pages exported into one multi-page PDF.");}catch(error){setNotice(error.message||"Multi-page export failed.");}finally{setExportBusy("");}};
 const exportArtboardsZip=async()=>{setExportBusy("bulk");try{const zip=new JSZip();for(let index=0;index<artboards.length;index++){const page=artboards[index],png=await renderArtboardPng(page);zip.file(safeName(page.name||("page-"+(index+1)))+".png",png);}const archive=await zip.generateAsync({type:"blob",compression:"DEFLATE",compressionOptions:{level:6}});downloadBlob(archive,safeName(template)+"-artboards.zip");setNotice(artboards.length+" artwork page(s) exported as PNG files in a ZIP archive.");}catch(error){setNotice(error.message||"Bulk PNG export failed.");}finally{setExportBusy("");}};
 const setLayer=(id,patch)=>setLayers(previous=>previous.map(layer=>layer.id===id?{...layer,...patch}:layer));
 const addLogoMark=()=>{const id=makeId(),item=logoMark==="circle"?{id,type:"circle",name:"Logo mark · circle",x:width*.12,y:height*.12,width:140,height:140,fill:accentColor,stroke:"none",strokeWidth:0,opacity:1}:logoMark==="square"?{id,type:"rect",name:"Logo mark · square",x:width*.12,y:height*.12,width:140,height:140,fill:accentColor,stroke:"none",strokeWidth:0,rx:18,opacity:1}:{id,type:"star",name:"Logo mark · star",x:width*.12,y:height*.12,width:150,height:150,fill:accentColor,stroke:"none",strokeWidth:0,opacity:1};setLayers(p=>[...p,item]);setSelected(id);setNotice("Editable vector logo symbol inserted.");};
 const addLayer=(type)=>{
  const id=makeId(),base={id,type,name:type==="text"?"Text layer":type==="image"?"Image asset":type+" shape",x:width*.18,y:height*.65,opacity:1};
  const item=type==="text"?{...base,text:"Edit this text",fontSize:54,color:colors[2],weight:700,letterSpacing:0,fontFamily:brandFont}:
   type==="rect"?{...base,width:width*.35,height:height*.16,fill:accentColor,stroke:"none",strokeWidth:0,rx:16}:
   type==="circle"?{...base,width:width*.22,height:width*.22,fill:accentColor,stroke:"none",strokeWidth:0}:
   type==="line"?{...base,x2:width*.7,y2:height*.65,stroke:accentColor,strokeWidth:8,fill:"none"}:
   type==="path"?{...base,width:260,height:150,d:"M 0 90 C 45 0 120 180 180 65 S 280 0 300 100",fill:"none",stroke:accentColor,strokeWidth:8}:
   type==="star"?{...base,width:width*.2,height:width*.2,fill:accentColor,stroke:"none",strokeWidth:0}:
   {...base,text:"",fontSize:40,color:colors[2]};
  setLayers(p=>[...p,item]);setSelected(id);setNotice(type==="text"?"Editable text layer added.":"Editable vector shape added.");
 };
 const applyPreset=preset=>{
  const index=Number.isInteger(preset.variantIndex)?preset.variantIndex:Math.max(0,presets.findIndex(x=>x.name===preset.name));
  const selectedColors=palettes[(index+palette)%palettes.length];
  setTemplate(preset.name);setTitle(preset.title);setSubtitle(preset.subtitle);setSizeName(preset.size);setBackground(selectedColors[0]);setAccent(selectedColors[1]);setPalette((index+palette)%palettes.length);
  setLayers(defaultLayers(preset,selectedColors));setSelected("headline");setTransparent(false);setNotice(preset.name+" loaded as an editable design. Change every text and vector element.");
 };
 useEffect(()=>{if(!initialTemplate?.name)return;const match=presets.find(item=>item.name===initialTemplate.name);if(match)applyPreset(match);},[initialTemplate?.id,initialTemplate?.name]);
 const importImage=e=>{
  const file=e.target.files?.[0];if(!file)return;
  if(!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)){setNotice("Use a PNG, JPEG, WebP or SVG image.");e.target.value="";return;}
  if(file.size>12*1024*1024){setNotice("Image assets must be 12 MB or smaller.");e.target.value="";return;}
  const reader=new FileReader();reader.onload=()=>{const id=makeId(),item={id,type:"image",name:file.name,x:width*.55,y:height*.22,width:width*.28,height:height*.28,href:String(reader.result),opacity:1,brightness:100,contrast:100,saturation:100};setLayers(p=>[...p,item]);setSelected(id);setNotice("Image imported as a movable, resizable layer.");};reader.readAsDataURL(file);e.target.value="";
 };
 const moveLayer=(id,step)=>setLayers(p=>{const from=p.findIndex(x=>x.id===id),to=Math.max(0,Math.min(p.length-1,from+step));if(from<0||to===from)return p;const next=[...p],item=next.splice(from,1)[0];next.splice(to,0,item);return next;});
 const duplicateLayer=layer=>{const copy={...layer,id:makeId(),name:(layer.name||"Layer")+" copy",x:(layer.x||0)+24,y:(layer.y||0)+24};setLayers(p=>[...p,copy]);setSelected(copy.id);};
 const removeLayer=id=>{setLayers(p=>p.filter(x=>x.id!==id));if(selected===id)setSelected("");};
 const onPointerDown=(event,layer)=>{
  if(event.button!==0)return;event.preventDefault();event.stopPropagation();setSelected(layer.id);
  const rect=svgRef.current.getBoundingClientRect();dragRef.current={id:layer.id,startX:event.clientX,startY:event.clientY,originX:layer.x||0,originY:layer.y||0,scaleX:width/rect.width,scaleY:height/rect.height,origins:(layer.groupName?layers.filter(item=>item.groupName===layer.groupName):[layer]).map(item=>({id:item.id,x:item.x||0,y:item.y||0,x2:item.x2,y2:item.y2}))};
  event.currentTarget.setPointerCapture?.(event.pointerId);
 };
 const onPointerMove=event=>{
  if(!dragRef.current)return;const d=dragRef.current,dx=(event.clientX-d.startX)*d.scaleX,dy=(event.clientY-d.startY)*d.scaleY;
  setLayers(previous=>previous.map(layer=>{const origin=d.origins.find(item=>item.id===layer.id);return origin?{...layer,x:Math.round(origin.x+dx),y:Math.round(origin.y+dy),...(origin.x2!==undefined?{x2:Math.round(origin.x2+dx)}:{}),...(origin.y2!==undefined?{y2:Math.round(origin.y2+dy)}:{})}:layer;}));
 };
 const onPointerUp=()=>{dragRef.current=null;};
 const svgMarkup=()=>{
  if(!svgRef.current)return "";const clone=svgRef.current.cloneNode(true);
  clone.setAttribute("xmlns","http://www.w3.org/2000/svg");clone.setAttribute("width",String(width));clone.setAttribute("height",String(height));
  clone.querySelectorAll("[data-editor-only]").forEach(node=>node.remove());
  clone.querySelectorAll(".qscans-selection").forEach(node=>node.remove());
  return new XMLSerializer().serializeToString(clone);
 };
 const exportSvg=()=>{try{downloadBlob(new Blob([svgMarkup()],{type:"image/svg+xml;charset=utf-8"}),safeName(template)+".svg");setNotice("Editable vector SVG exported.");}catch{setNotice("SVG export failed. Please try again.");}};
 const renderPng=async()=>{
  const markup=svgMarkup(),blob=new Blob([markup],{type:"image/svg+xml;charset=utf-8"}),url=URL.createObjectURL(blob);
  try{return await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{const canvas=document.createElement("canvas");canvas.width=width;canvas.height=height;const ctx=canvas.getContext("2d");if(!transparent){ctx.fillStyle=background;ctx.fillRect(0,0,width,height);}ctx.drawImage(img,0,0,width,height);canvas.toBlob(file=>file?resolve(file):reject(new Error("PNG encoding failed.")),"image/png");URL.revokeObjectURL(url);};img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error("The artwork could not be rendered."));};img.src=url;});}catch(error){URL.revokeObjectURL(url);throw error;}
 };
 const exportPng=async()=>{setExportBusy("png");try{const blob=await renderPng();downloadBlob(blob,safeName(template)+(transparent?"-transparent":"")+".png");setNotice("High-resolution "+(transparent?"transparent ":"")+"PNG exported at "+width+" × "+height+".");}catch(error){setNotice(error.message||"PNG export failed.");}finally{setExportBusy("");}};
 const exportPdf=async()=>{setExportBusy("pdf");try{const png=await renderPng(),bytes=await png.arrayBuffer(),pdf=await PDFDocument.create(),image=await pdf.embedPng(bytes),known=printSizeMm[sizeName],mm=known||(sizeName==="Custom size"?[printWidthMm,printHeightMm]:[width/300*25.4,height/300*25.4]),bleed=printBleedMm,scale=72/25.4,pageWidth=(mm[0]+bleed*2)*scale,pageHeight=(mm[1]+bleed*2)*scale,page=pdf.addPage([pageWidth,pageHeight]);page.drawImage(image,{x:bleed*scale,y:bleed*scale,width:mm[0]*scale,height:mm[1]*scale});const output=await pdf.save();downloadBlob(new Blob([output],{type:"application/pdf"}),safeName(template)+"-print.pdf");setNotice("Print-ready PDF exported at "+mm[0].toFixed(1)+" × "+mm[1].toFixed(1)+" mm with "+bleed+" mm bleed. Select final paper and scaling in the printer driver.");}catch(error){setNotice(error.message||"PDF export failed.");}finally{setExportBusy("");}};
 const saveBrandKit=async()=>{setBrandKit(true);const colorsToSave=[background,accentColor,colors[2]];const settings={palette,accent:accentColor,background,transparent};if(!supabase||!user?.id){setNotice("Brand kit saved in this browser. Sign in to sync it across devices.");return;}setBrandBusy(true);try{const payload={user_id:user.id,name:brandKitName.trim()||"My brand kit",brand_name:brand,colors:colorsToSave,font_family:brandFont,logo_mark:logoMark,settings,updated_at:new Date().toISOString()};let result;if(brandKitId)result=await supabase.from("qscans_brand_kits").update(payload).eq("id",brandKitId).eq("user_id",user.id).select("id").single();else result=await supabase.from("qscans_brand_kits").insert(payload).select("id").single();if(result.error)throw result.error;setBrandKitId(result.data.id);const {data,error}=await supabase.from("qscans_brand_kits").select("id,name,brand_name,colors,font_family,logo_mark,settings,updated_at").eq("user_id",user.id).order("updated_at",{ascending:false}).limit(20);if(error)throw error;setBrandKits(data||[]);setNotice("Brand kit saved securely to your QScans account and is available for reuse on this device.");}catch(error){setNotice("Brand kit could not sync: "+(error.message||"Please try again."));}finally{setBrandBusy(false);}};
 const categories=["All",...new Set(presets.map(x=>x.category))];
 const matchingPresets=designVariants.filter(p=>(activeCategory==="All"||p.category===activeCategory)&&(!templateSearch||[p.name,p.title,p.subtitle,p.category].join(" ").toLowerCase().includes(templateSearch.toLowerCase())));
 const visiblePresets=matchingPresets.slice(0,visibleDesignCount);
 useEffect(()=>setVisibleDesignCount(72),[activeCategory,templateSearch]);
 const renderLayer=layer=>{
  const common={key:layer.id,opacity:layer.opacity??1,onPointerDown:e=>onPointerDown(e,layer),style:{cursor:"move",touchAction:"none"}};
  const selectedBox=selected===layer.id?<rect className="qscans-selection" x={(layer.x||0)-8} y={(layer.y||0)-8} width={(layer.width||Math.max(160,(layer.fontSize||42)*5))+16} height={(layer.height||Math.max(70,(layer.fontSize||42)*1.6))+16} fill="none" stroke="#2563eb" strokeWidth="3" strokeDasharray="9 7" pointerEvents="none"/>:null;
  if(layer.type==="text")return <g {...common}><text x={layer.x} y={layer.y} fill={layer.color||"#142b4d"} fontFamily={layer.fontFamily||brandFont} fontSize={layer.fontSize||48} fontWeight={layer.weight||600} letterSpacing={layer.letterSpacing||0} textAnchor={layer.align==="center"?"middle":layer.align==="right"?"end":"start"}>{String(layer.text||"").split("\n").map((line,i)=><tspan key={i} x={layer.x} dy={i===0?0:(layer.fontSize||48)*1.18}>{line}</tspan>)}</text>{selectedBox}</g>;
  if(layer.type==="rect")return <g {...common}><rect x={layer.x} y={layer.y} width={layer.width||200} height={layer.height||120} rx={layer.rx||0} fill={layer.fill||"none"} stroke={layer.stroke||"none"} strokeWidth={layer.strokeWidth||0}/>{selectedBox}</g>;
  if(layer.type==="circle")return <g {...common}><ellipse cx={(layer.x||0)+(layer.width||160)/2} cy={(layer.y||0)+(layer.height||160)/2} rx={(layer.width||160)/2} ry={(layer.height||160)/2} fill={layer.fill||"none"} stroke={layer.stroke||"none"} strokeWidth={layer.strokeWidth||0}/>{selectedBox}</g>;
  if(layer.type==="line")return <g {...common}><line x1={layer.x} y1={layer.y} x2={layer.x2||((layer.x||0)+180)} y2={layer.y2||layer.y} stroke={layer.stroke||accentColor} strokeWidth={layer.strokeWidth||5}/>{selectedBox}</g>;
  if(layer.type==="path")return <g {...common}><path transform={"translate("+(layer.x||0)+" "+(layer.y||0)+")"} d={layer.d||"M 0 50 Q 100 0 200 50"} fill={layer.fill||"none"} stroke={layer.stroke||accentColor} strokeWidth={layer.strokeWidth||6}/>{selectedBox}</g>;
  if(layer.type==="star")return <g {...common}><polygon points={StarPoints((layer.x||0)+(layer.width||160)/2,(layer.y||0)+(layer.height||160)/2,(layer.width||160)/2,(layer.width||160)/4)} fill={layer.fill||accentColor} stroke={layer.stroke||"none"} strokeWidth={layer.strokeWidth||0}/>{selectedBox}</g>;
  if(layer.type==="image")return <g {...common}><image href={layer.href} x={layer.x} y={layer.y} width={layer.width||200} height={layer.height||200} preserveAspectRatio="xMidYMid meet" style={{filter:"brightness("+(layer.brightness||100)+"%) contrast("+(layer.contrast||100)+"%) saturate("+(layer.saturation||100)+"%)"}}/>{selectedBox}</g>;
  return null;
 };
 return <div className="feature-workspace qscans-creative-suite">
  <div className="feature-hero"><div><span className="eyebrow">QSCANS CREATIVE CLOUD</span><h1>Creative Studio</h1><p>Build original logos, brand identities, marketing artwork and social designs with editable vector layers, image assets and print-ready exports.</p></div><Palette size={42}/></div>
  <div className="creative-toolbar">
   <label>Artboard / print size<select value={sizeName} onChange={e=>setSizeName(e.target.value)}>{Object.entries(sizes).map(([name,dim])=><option key={name} value={name}>{name} · {dim[0]} × {dim[1]} px</option>)}</select></label><button type="button" className="secondary-btn" onClick={()=>setShowPrintSetup(p=>!p)}><FileText size={15}/> Print setup</button>
   <label>Zoom <input type="range" min="50" max="140" step="5" value={zoom} onChange={e=>setZoom(Number(e.target.value))}/><span>{zoom}%</span></label>
   <button type="button" className="secondary-btn" onClick={()=>setShowBrandPanel(p=>!p)}><Palette size={15}/> Brand kit</button>
   <button type="button" className="secondary-btn" onClick={()=>setTransparent(p=>!p)}>{transparent?<Check size={15}/>:<Square size={15}/>} Transparent export {transparent?"on":"off"}</button>
  </div>
  {showPrintSetup&&<section className="creative-print-setup"><div><b>Professional print setup</b><p>Prepare artwork for office printers, commercial print shops, posters and large-format banner output.</p></div><label>Width (mm)<input type="number" min="20" max="5000" value={printWidthMm} onChange={e=>{setPrintWidthMm(Math.max(20,Math.min(5000,Number(e.target.value)||20)));setSizeName("Custom size");}}/></label><label>Height (mm)<input type="number" min="20" max="5000" value={printHeightMm} onChange={e=>{setPrintHeightMm(Math.max(20,Math.min(5000,Number(e.target.value)||20)));setSizeName("Custom size");}}/></label><label>Resolution<select value={printDpi} onChange={e=>setPrintDpi(Number(e.target.value))}><option value="150">150 DPI · large format</option><option value="200">200 DPI · posters</option><option value="300">300 DPI · print quality</option><option value="600">600 DPI · fine detail</option></select></label><label>Bleed (mm)<input type="number" min="0" max="20" step=".5" value={printBleedMm} onChange={e=>setPrintBleedMm(Math.max(0,Math.min(20,Number(e.target.value)||0)))}/></label><label>Safe margin (mm)<input type="number" min="0" max="50" step=".5" value={printMarginMm} onChange={e=>setPrintMarginMm(Math.max(0,Math.min(50,Number(e.target.value)||0)))}/></label><span className="creative-print-note">PDF export includes the selected physical page size and bleed. Keep important text inside the safe margin; select final paper/media and scaling in the printer driver.</span></section>}
  <div className="creative-artboard-tabs"><div><b>Artwork pages</b><span>{artboards.length} page(s)</span></div>{artboards.map(page=><button type="button" key={page.id} className={page.id===activeArtboardId?"active":""} onClick={()=>switchArtboard(page.id)}>{page.name}</button>)}<button type="button" className="secondary-btn" onClick={addArtboard}><Plus size={14}/> Add page</button><button type="button" className="secondary-btn" disabled={artboards.length<=1} onClick={removeArtboard}>Delete page</button><button type="button" className="secondary-btn" disabled={exportBusy==="multipage"} onClick={exportArtboardsPdf}>{exportBusy==="multipage"?"Exporting…":"Export all pages PDF"}</button><button type="button" className="secondary-btn" disabled={!!exportBusy} onClick={exportArtboardsZip}>{exportBusy==="bulk"?"Packaging…":"Bulk export PNG ZIP"}</button></div>
  {showBrandPanel&&<section className="creative-brand-panel"><div><b>Brand identity kit</b><p>Save a reusable brand name, colours, typeface and logo mark for your designs.</p></div><label>Brand kit name<input value={brandKitName} onChange={e=>setBrandKitName(e.target.value)}/></label><label>Brand name<input value={brand} onChange={e=>setBrand(e.target.value)}/></label><label>Typeface<select value={brandFont} onChange={e=>setBrandFont(e.target.value)}><option>Arial</option><option>Georgia</option><option>Verdana</option><option>Trebuchet MS</option><option>Times New Roman</option></select></label><label>Logo symbol<select value={logoMark} onChange={e=>setLogoMark(e.target.value)}><option value="circle">Circle</option><option value="square">Square</option><option value="star">Star</option></select></label><div className="creative-brand-colours">{[background,accentColor,colors[2]].map((c,i)=><label key={i}>Colour {i+1}<input type="color" value={c} onChange={e=>i===0?setBackground(e.target.value):i===1?setAccent(e.target.value):setLayers(p=>p.map(layer=>layer.type==="text"?{...layer,color:e.target.value}:layer))}/></label>)}</div><button className="secondary-btn" type="button" onClick={addLogoMark}><Plus size={15}/> Insert logo symbol</button><button className="primary-btn" type="button" disabled={brandBusy} onClick={saveBrandKit}><Check size={15}/> {brandBusy?"Saving…":"Save brand kit"}</button>{brandKits.length>0&&<label>Apply saved brand kit<select value={brandKitId||""} onChange={e=>{const kit=brandKits.find(x=>x.id===e.target.value);if(!kit)return;const settings=kit.settings||{};setBrandKitId(kit.id);setBrandKitName(kit.name);setBrand(kit.brand_name||"");setBrandFont(kit.font_family||"Arial");setLogoMark(kit.logo_mark||"circle");if(kit.colors?.length){setBackground(kit.colors[0]||background);setAccent(kit.colors[1]||accentColor);}if(Number.isInteger(settings.palette))setPalette(settings.palette);setNotice(kit.name+" applied to the current design.");}}>{brandKits.map(kit=><option key={kit.id} value={kit.id}>{kit.name}</option>)}</select></label>}{brandKit&&<span className="creative-saved"><Check size={14}/> {brandKitName} saved</span>}</section>}
  <div className="creative-workbench">
   <aside className="creative-sidebar">
    <section className="creative-panel"><button className="creative-panel-toggle" onClick={()=>setShowTemplatePanel(p=>!p)}><LayoutTemplate size={16}/> Templates <span>{showTemplatePanel?"−":"+"}</span></button>
     {showTemplatePanel&&<><div className="creative-template-count">10,000 editable design variations · showing {visiblePresets.length.toLocaleString()} of {matchingPresets.length.toLocaleString()} matches</div><input className="creative-template-search" value={templateSearch} onChange={e=>setTemplateSearch(e.target.value)} placeholder="Search designs, industries or goals…"/><div className="creative-category-list">{categories.map(c=><button key={c} className={activeCategory===c?"active":""} onClick={()=>setActiveCategory(c)}>{c}</button>)}</div><div className="creative-template-list">{visiblePresets.map(p=><button key={p.name} className={template===p.name?"active":""} onClick={()=>applyPreset(p)}><b>{p.name}</b><small>{p.category} · {p.size}</small></button>)}</div>{matchingPresets.length>visiblePresets.length&&<button type="button" className="creative-load-more" onClick={()=>setVisibleDesignCount(count=>Math.min(count+72,matchingPresets.length))}>Load more designs ({visiblePresets.length.toLocaleString()} of {matchingPresets.length.toLocaleString()})</button>}</>}
    </section>
    <section className="creative-panel"><b className="creative-panel-title"><Shapes size={16}/> Add elements</b><div className="creative-add-grid"><button onClick={()=>addLayer("text")}><Type size={17}/> Text</button><button onClick={()=>addLayer("rect")}><Square size={17}/> Rectangle</button><button onClick={()=>addLayer("circle")}><Circle size={17}/> Circle</button><button onClick={()=>addLayer("line")}><Minus size={17}/> Line</button><button onClick={()=>addLayer("path")}><Shapes size={17}/> Path</button><button onClick={()=>addLayer("star")}><Star size={17}/> Star</button><button onClick={()=>fileRef.current?.click()}><ImageIcon size={17}/> Image</button></div><input ref={fileRef} hidden type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={importImage}/></section>
    <section className="creative-panel"><button className="creative-panel-toggle" onClick={()=>setShowLayerPanel(p=>!p)}><Layers size={16}/> Layers ({layers.length}) <span>{showLayerPanel?"−":"+"}</span></button>
     {showLayerPanel&&<><div className="creative-layer-list">{[...layers].reverse().map((layer)=>{const index=layers.findIndex(x=>x.id===layer.id);return <div key={layer.id} className={selected===layer.id?"active":""}><button onClick={()=>setSelected(layer.id)}>{layer.type==="text"?<Type size={14}/>:layer.type==="image"?<ImageIcon size={14}/>:<Shapes size={14}/>}<span>{layer.name||layer.text||layer.type}</span></button><button title="Move forward" onClick={()=>moveLayer(layer.id,1)} disabled={index===layers.length-1}><ArrowUp size={13}/></button><button title="Move backward" onClick={()=>moveLayer(layer.id,-1)} disabled={index===0}><ArrowDown size={13}/></button><button title="Duplicate" onClick={()=>duplicateLayer(layer)}><Copy size={13}/></button><button title="Delete" onClick={()=>removeLayer(layer.id)}><Trash2 size={13}/></button></div>;})}</div></>}
    </section>
    {activeLayer&&<section className="creative-panel creative-properties"><b className="creative-panel-title"><Move size={16}/> Edit selected layer</b><label>Layer name<input value={activeLayer.name||""} onChange={e=>setLayer(activeLayer.id,{name:e.target.value})}/></label><label>Group name<input value={activeLayer.groupName||""} onChange={e=>setLayer(activeLayer.id,{groupName:e.target.value.trim()})} placeholder="Use the same name to move layers together"/></label>
     {activeLayer.type==="text"&&<><label>Text<textarea rows={3} value={activeLayer.text||""} onChange={e=>setLayer(activeLayer.id,{text:e.target.value})}/></label><label>Typeface<select value={activeLayer.fontFamily||brandFont} onChange={e=>setLayer(activeLayer.id,{fontFamily:e.target.value})}><option>Arial</option><option>Georgia</option><option>Verdana</option><option>Trebuchet MS</option><option>Times New Roman</option></select></label><label>Font size<input type="range" min="12" max="180" value={activeLayer.fontSize||48} onChange={e=>setLayer(activeLayer.id,{fontSize:Number(e.target.value)})}/></label><label>Weight<select value={activeLayer.weight||600} onChange={e=>setLayer(activeLayer.id,{weight:Number(e.target.value)})}><option value="400">Regular</option><option value="600">Semibold</option><option value="700">Bold</option><option value="800">Extra bold</option></select></label><label>Alignment<select value={activeLayer.align||"left"} onChange={e=>setLayer(activeLayer.id,{align:e.target.value})}><option value="left">Left</option><option value="center">Centre</option><option value="right">Right</option></select></label><label>Letter spacing<input type="range" min="-2" max="20" value={activeLayer.letterSpacing||0} onChange={e=>setLayer(activeLayer.id,{letterSpacing:Number(e.target.value)})}/></label></>}
     {["rect","circle","star","path"].includes(activeLayer.type)&&<><label>Fill colour<input type="color" value={activeLayer.fill||accentColor} onChange={e=>setLayer(activeLayer.id,{fill:e.target.value})}/></label><label>Stroke colour<input type="color" value={activeLayer.stroke&&activeLayer.stroke!=="none"?activeLayer.stroke:"#000000"} onChange={e=>setLayer(activeLayer.id,{stroke:e.target.value,strokeWidth:4})}/></label><label>Stroke width<input type="range" min="0" max="30" value={activeLayer.strokeWidth||0} onChange={e=>setLayer(activeLayer.id,{strokeWidth:Number(e.target.value)})}/></label></>}
     {activeLayer.type==="path"&&<><label>Path data (SVG d)<textarea rows={3} value={activeLayer.d||""} onChange={e=>setLayer(activeLayer.id,{d:e.target.value})}/></label><label>Path stroke<input type="color" value={activeLayer.stroke||accentColor} onChange={e=>setLayer(activeLayer.id,{stroke:e.target.value})}/></label><label>Path fill<input type="color" value={activeLayer.fill&&activeLayer.fill!=="none"?activeLayer.fill:"#ffffff"} onChange={e=>setLayer(activeLayer.id,{fill:e.target.value})}/></label><label>Stroke width<input type="range" min="1" max="40" value={activeLayer.strokeWidth||6} onChange={e=>setLayer(activeLayer.id,{strokeWidth:Number(e.target.value)})}/></label></>}{activeLayer.type==="line"&&<><label>Line colour<input type="color" value={activeLayer.stroke||accentColor} onChange={e=>setLayer(activeLayer.id,{stroke:e.target.value})}/></label><label>Line width<input type="range" min="1" max="40" value={activeLayer.strokeWidth||5} onChange={e=>setLayer(activeLayer.id,{strokeWidth:Number(e.target.value)})}/></label></>}
     {activeLayer.type==="image"&&<><label>Brightness<input type="range" min="0" max="200" value={activeLayer.brightness??100} onChange={e=>setLayer(activeLayer.id,{brightness:Number(e.target.value)})}/></label><label>Contrast<input type="range" min="0" max="200" value={activeLayer.contrast??100} onChange={e=>setLayer(activeLayer.id,{contrast:Number(e.target.value)})}/></label><label>Saturation<input type="range" min="0" max="200" value={activeLayer.saturation??100} onChange={e=>setLayer(activeLayer.id,{saturation:Number(e.target.value)})}/></label><button className="secondary-btn" onClick={()=>removeLayer(activeLayer.id)}>Remove image</button></>}
     <label>Horizontal position<input type="range" min="0" max={width} value={Math.max(0,Math.min(width,activeLayer.x||0))} onChange={e=>setLayer(activeLayer.id,{x:Number(e.target.value)})}/></label><label>Vertical position<input type="range" min="0" max={height} value={Math.max(0,Math.min(height,activeLayer.y||0))} onChange={e=>setLayer(activeLayer.id,{y:Number(e.target.value)})}/></label>
     {["rect","circle","star","image"].includes(activeLayer.type)&&<><label>Width<input type="range" min="20" max={width} value={Math.min(width,activeLayer.width||180)} onChange={e=>setLayer(activeLayer.id,{width:Number(e.target.value)})}/></label><label>Height<input type="range" min="20" max={height} value={Math.min(height,activeLayer.height||180)} onChange={e=>setLayer(activeLayer.id,{height:Number(e.target.value)})}/></label></>}
     <label>Opacity<input type="range" min="0.05" max="1" step="0.05" value={activeLayer.opacity??1} onChange={e=>setLayer(activeLayer.id,{opacity:Number(e.target.value)})}/></label>
    </section>}
    <section className="creative-panel"><b className="creative-panel-title"><Palette size={16}/> Brand colours</b><div className="creative-palette-grid">{palettes.map((p,i)=><button key={i} className={palette===i?"active":""} onClick={()=>{setPalette(i);setBackground(p[0]);setAccent(p[1]);}} title={"Palette "+(i+1)}>{p.map((c,j)=><i key={j} style={{background:c}}/>)}</button>)}</div><label>Background<input type="color" value={background} onChange={e=>setBackground(e.target.value)}/></label><label>Accent<input type="color" value={accentColor} onChange={e=>setAccent(e.target.value)}/></label><label>Headline<input type="text" value={title} onChange={e=>setTitle(e.target.value)}/></label><label>Supporting copy<textarea rows={2} value={subtitle} onChange={e=>setSubtitle(e.target.value)}/></label><label>Brand<input value={brand} onChange={e=>setBrand(e.target.value)}/></label></section>
   </aside>
   <main className="creative-canvas-area"><div className="creative-canvas-head"><div><b>{template}</b><small>{width} × {height} px · Drag elements to position them</small></div><div><button onClick={()=>setZoom(v=>Math.max(50,v-10))}>−</button><span>{zoom}%</span><button onClick={()=>setZoom(v=>Math.min(140,v+10))}>+</button></div></div>
    <div className="creative-canvas-scroll"><div className="creative-artboard-frame" style={{width:"min(100%, "+Math.round(720*zoom/100)+"px)",aspectRatio:width+"/"+height}}><svg ref={svgRef} xmlns="http://www.w3.org/2000/svg" viewBox={"0 0 "+width+" "+height} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} style={{width:"100%",height:"100%",display:"block",background:transparent?"transparent":background,touchAction:"none"}}>{!transparent&&<rect width={width} height={height} fill={background} pointerEvents="none"/>}{showGrid&&<g data-editor-only opacity=".12" stroke="#64748b" strokeWidth="1">{Array.from({length:10},(_,i)=><line key={"v"+i} x1={width*i/10} y1="0" x2={width*i/10} y2={height}/>)}{Array.from({length:10},(_,i)=><line key={"h"+i} x1="0" y1={height*i/10} x2={width} y2={height}/>)}</g>}{layers.map(renderLayer)}</svg></div></div>
    <div className="creative-canvas-footer"><label><input type="checkbox" checked={showGrid} onChange={e=>setShowGrid(e.target.checked)}/> Show alignment grid</label><span>{layers.length} editable layers</span><button onClick={()=>{setLayers(defaultLayers(presets[0],colors));setSelected("headline");setNotice("Artwork reset to a clean brand layout.");}}><RotateCcw size={14}/> Reset artwork</button></div>
    <div className="creative-export-bar"><button className="primary-btn" onClick={exportPng} disabled={!!exportBusy}>{exportBusy==="png"?"Preparing PNG…":<><FileImage size={16}/> Export PNG</>}</button><button className="secondary-btn" onClick={exportSvg}><Download size={16}/> Export SVG</button><button className="secondary-btn" onClick={exportPdf} disabled={!!exportBusy}>{exportBusy==="pdf"?"Preparing PDF…":<><FileText size={16}/> Export PDF</>}</button></div><p className="office-hint">{notice}</p>
   </main>
  </div>
 </div>;
}
