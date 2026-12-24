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
export default function handler(req,res){
 if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).json({error:"Method not allowed."});}
 res.setHeader("Cache-Control","public, s-maxage=60, stale-while-revalidate=300");
 return res.status(200).json({success:true,source:"qscans-office-tools-api",updated_at:new Date().toISOString(),count:tools.length,tools});
}
