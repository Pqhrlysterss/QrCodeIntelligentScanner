const tools=[
{id:"office-suite",name:"Complete Office Suite",category:"Office",icon:"word",description:"Open the integrated productivity workspace and its document, spreadsheet and presentation editors.",route:"Office Suite"},
{id:"word-studio",name:"Word Studio",category:"Documents",icon:"word",description:"Create and edit formatted documents.",route:"Word Studio"},
{id:"document-studio",name:"Document Studio",category:"Documents",icon:"document",description:"Work with document creation and editing tools.",route:"Document Studio"},
{id:"spreadsheet-studio",name:"Spreadsheet Studio",category:"Spreadsheets",icon:"spreadsheet",description:"Create workbooks, tables and formula-driven sheets.",route:"Spreadsheet Studio"},
{id:"excel-studio",name:"Excel Studio",category:"Spreadsheets",icon:"spreadsheet",description:"Open spreadsheet editing tools.",route:"Excel Studio"},
{id:"slide-studio",name:"Slide Studio",category:"Presentations",icon:"presentation",description:"Create and edit slide presentations.",route:"Slide Studio"},
{id:"powerpoint-studio",name:"PowerPoint Studio",category:"Presentations",icon:"presentation",description:"Open presentation editing tools.",route:"PowerPoint Studio"},
{id:"pdf-studio",name:"PDF Studio",category:"PDF",icon:"pdf",description:"Review, edit and export PDF documents.",route:"PDF Studio"},
{id:"document-scanner",name:"Document Scanner",category:"Capture & conversion",icon:"scan",description:"Capture documents and process supported scans.",route:"Document Scanner"},
{id:"document-converter",name:"Document Converter",category:"Capture & conversion",icon:"document",description:"Convert supported document formats.",route:"Document Converter"},
{id:"document-resizer",name:"Document Resizer",category:"Capture & conversion",icon:"document",description:"Resize supported document files.",route:"Document Resizer"},
{id:"file-extractor",name:"File Extractor",category:"Capture & conversion",icon:"export",description:"Extract supported files and archives.",route:"File Extractor"},
{id:"electronic-signature",name:"Electronic Signature",category:"PDF",icon:"document",description:"Prepare and apply supported electronic signatures.",route:"Electronic Signature"},
{id:"document-combiner",name:"Document Combiner",category:"PDF",icon:"pdf",description:"Combine supported document files.",route:"Document Combiner"},
{id:"document-sharing",name:"Document Sharing",category:"Documents",icon:"document",description:"Share documents using available workspace features.",route:"Document Sharing"},
{id:"document-reader",name:"Document Reader",category:"Documents",icon:"document",description:"Read supported document formats.",route:"Document Reader"},
{id:"creative-studio",name:"Creative Studio",category:"Creative",icon:"creative",description:"Create visual assets and creative materials.",route:"Creative Studio"},
{id:"vecta-studio",name:"Vecta Studio",category:"Creative",icon:"creative",description:"Open vector design tools.",route:"Vecta Studio"}
];
const onlyofficeTools=[
{id:"docs-document-editor",name:"Document Editor",category:"Documents",qscansRoute:"Word Studio",description:"Create, edit, format and print text documents; supports common office document formats including DOCX and ODT.",url:"https://www.onlyoffice.com/docs"},
{id:"docs-spreadsheet-editor",name:"Spreadsheet Editor",category:"Spreadsheets",qscansRoute:"Spreadsheet Studio",description:"Work with workbooks, formulas, tables, charts, data tools and spreadsheet formats such as XLSX and ODS.",url:"https://www.onlyoffice.com/docs"},
{id:"docs-presentation-editor",name:"Presentation Editor",category:"Presentations",qscansRoute:"Slide Studio",description:"Create and present slide decks, edit layouts and notes, and work with PPTX and ODP files.",url:"https://www.onlyoffice.com/docs"},
{id:"docs-pdf-editor",name:"PDF Editor",category:"PDF & Forms",qscansRoute:"PDF Studio",description:"View, annotate and edit PDFs, fill forms, redact content and work with PDF metadata.",url:"https://helpcenter.onlyoffice.com/docs/getting-started"},
{id:"docs-form-creator",name:"Form Creator and Filler",category:"PDF & Forms",qscansRoute:"Electronic Signature",description:"Build fillable forms, assign form roles, complete fields and reuse saved signatures.",url:"https://helpcenter.onlyoffice.com/docs/getting-started"},
{id:"docs-diagram-viewer",name:"Diagram Viewer",category:"Diagrams",qscansRoute:"Vecta Studio",description:"View supported diagram formats including VSDX files.",url:"https://helpcenter.onlyoffice.com/docs/getting-started"},
{id:"docs-real-time-coediting",name:"Real-time co-editing",category:"Collaboration",description:"Collaborate in documents with live co-editing and Fast or Strict collaboration modes.",url:"https://www.onlyoffice.com/seamless-collaboration"},
{id:"docs-comments-mentions",name:"Comments and mentions",category:"Collaboration",description:"Discuss document content, leave comments and tag collaborators.",url:"https://www.onlyoffice.com/seamless-collaboration"},
{id:"docs-track-changes",name:"Track changes and review",category:"Collaboration",description:"Review edits, follow changes and accept or reject revisions.",url:"https://www.onlyoffice.com/seamless-collaboration"},
{id:"docs-compare-merge",name:"Compare and combine documents",category:"Collaboration",description:"Compare document versions and combine changes into one document.",url:"https://www.onlyoffice.com/seamless-collaboration"},
{id:"docs-version-history",name:"Version history and restore",category:"Collaboration",description:"Review earlier document versions, see who changed them and restore a previous version.",url:"https://www.onlyoffice.com/seamless-collaboration"},
{id:"docs-sharing-permissions",name:"Sharing and access permissions",category:"Collaboration",qscansRoute:"Document Sharing",description:"Grant view, edit, comment, review or form-filling permissions and restrict selected actions.",url:"https://www.onlyoffice.com/seamless-collaboration"},
{id:"docs-ai-assistant",name:"AI Assistant",category:"AI & Automation",qscansRoute:"Office Suite",description:"Connect supported AI providers for writing help, document-aware actions and quick actions.",url:"https://helpcenter.onlyoffice.com/docs/getting-started"},
{id:"docs-plugins",name:"Plugin Manager",category:"AI & Automation",description:"Extend editors with ready-made and custom plugins.",url:"https://api.onlyoffice.com/docs"},
{id:"docs-macros",name:"Macros",category:"AI & Automation",description:"Automate repetitive document, spreadsheet and presentation tasks with JavaScript macros.",url:"https://api.onlyoffice.com/docs"},
{id:"docs-office-api",name:"Office JavaScript API",category:"Developer APIs",description:"Build plugins, macros and scripts across documents, spreadsheets, presentations and forms.",url:"https://api.onlyoffice.com/docs"},
{id:"docs-integration-api",name:"Docs Integration API",category:"Developer APIs",description:"Embed editors in an application and enable document editing, co-authoring and sharing.",url:"https://api.onlyoffice.com/docs"},
{id:"docs-document-builder",name:"Document Builder",category:"Developer APIs",description:"Generate, edit and convert DOCX, XLSX, PPTX and PDF documents through supported developer tools.",url:"https://api.onlyoffice.com/docs"},
{id:"docs-desktop-editors",name:"Desktop Editors",category:"Apps",description:"Use the desktop office editors for local document work, including offline workflows.",url:"https://www.onlyoffice.com/docs"},
{id:"docs-mobile-apps",name:"Mobile Documents Apps",category:"Apps",description:"Access and work with documents on supported iOS and Android devices.",url:"https://www.onlyoffice.com/docs"}
];
export default function handler(req,res){
 if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).json({error:"Method not allowed."});}
 if(String(req.query?.catalog||"").toLowerCase()==="onlyoffice"){
  res.setHeader("Cache-Control","public, s-maxage=300, stale-while-revalidate=900");
  return res.status(200).json({success:true,source:"ONLYOFFICE official product and developer documentation",source_url:"https://www.onlyoffice.com/docs",updated_at:new Date().toISOString(),count:onlyofficeTools.length,tools:onlyofficeTools});
 }
 res.setHeader("Cache-Control","public, s-maxage=60, stale-while-revalidate=300");
 return res.status(200).json({success:true,source:"qscans-office-tools-api",updated_at:new Date().toISOString(),count:tools.length,tools});
}