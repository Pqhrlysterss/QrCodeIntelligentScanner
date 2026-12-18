import React,{useCallback,useEffect,useMemo,useState} from "react";
import {Activity,ArrowDownLeft,ArrowLeftRight,ArrowUpRight,Building2,CheckCircle2,Clock3,CreditCard,Download,Landmark,RefreshCw,ShieldCheck,Users,Wallet,AlertTriangle,LockKeyhole} from "lucide-react";
import "./QizFinancialBanks.css";

const navItems=[
  {id:"overview",label:"Overview",icon:Landmark},
  {id:"customers",label:"Customers",icon:Users},
  {id:"accounts",label:"Accounts",icon:Building2},
  {id:"wallets",label:"Wallets",icon:Wallet},
  {id:"transfers",label:"Transfers",icon:ArrowLeftRight},
  {id:"ledger",label:"Ledger",icon:Activity},
  {id:"cards",label:"Cards",icon:CreditCard},
  {id:"compliance",label:"Compliance",icon:ShieldCheck}
];
const money=(value,currency="ZMW")=>new Intl.NumberFormat("en-ZM",{style:"currency",currency,maximumFractionDigits:2}).format(Number(value||0));
const dateTime=value=>value?new Date(value).toLocaleString():"—";
const statusClass=value=>String(value||"unknown").toLowerCase().replace(/[^a-z0-9]+/g,"-");
function Metric({icon:Icon,label,value,detail}){return <article className="qfb-metric"><span className="qfb-metric-icon"><Icon size={19}/></span><span className="qfb-metric-label">{label}</span><strong>{value}</strong><small>{detail}</small></article>}
function Empty({label}){return <div className="qfb-empty"><span><LockKeyhole size={20}/></span><b>No {label.toLowerCase()} yet</b><p>Records will appear here when the authorised banking programme is configured and approved.</p></div>}
function DataTable({columns,rows,empty}){return <div className="qfb-table-wrap"><table className="qfb-table"><thead><tr>{columns.map(c=><th key={c.key}>{c.label}</th>)}</tr></thead><tbody>{rows.length?rows.map(row=><tr key={row.id}>{columns.map(c=><td key={c.key}>{c.render?c.render(row):row[c.key]||"—"}</td>)}</tr>):<tr><td colSpan={columns.length}><Empty label={empty}/></td></tr>}</tbody></table></div>}
function QizFinancialBanks({supabase,user,isOwner}){
  const [tab,setTab]=useState("overview"),[loading,setLoading]=useState(true),[error,setError]=useState(""),[refreshed,setRefreshed]=useState(null);
  const [data,setData]=useState({customers:[],accounts:[],wallets:[],transfers:[],ledger:[],cards:[],audit:[]});
  const load=useCallback(async()=>{
    if(!supabase||!isOwner){setLoading(false);return;}
    setLoading(true);setError("");
    const specs=[
      ["customers","qiz_financial_customers","created_at"],
      ["accounts","qiz_financial_accounts","created_at"],
      ["wallets","qiz_financial_wallets","created_at"],
      ["transfers","qiz_financial_transfers","created_at"],
      ["ledger","qiz_financial_ledger","created_at"],
      ["cards","qiz_financial_cards","created_at"],
      ["audit","qiz_financial_audit_log","created_at"]
    ];
    const results=await Promise.all(specs.map(async([key,table,order])=>{
      const result=await supabase.from(table).select("*").order(order,{ascending:false}).limit(100);
      return [key,result];
    }));
    const next={customers:[],accounts:[],wallets:[],transfers:[],ledger:[],cards:[],audit:[]};
    const failures=[];
    for(const [key,result] of results){if(result.error)failures.push(result.error.message);else next[key]=result.data||[];}
    setData(next);
    if(failures.length)setError("Some banking records could not be loaded: "+failures.join(" · "));
    setRefreshed(new Date());
    setLoading(false);
  },[supabase,isOwner]);
  useEffect(()=>{load();},[load]);
  const totals=useMemo(()=>({
    customers:data.customers.length,accounts:data.accounts.length,wallets:data.wallets.length,
    transfers:data.transfers.length,cards:data.cards.length,
    pendingKyc:data.customers.filter(x=>x.kyc_status==="pending").length,
    pendingTransfers:data.transfers.filter(x=>["pending","pending_review","processing"].includes(x.status)).length,
    activeWallets:data.wallets.filter(x=>x.status==="active").length,
    totalLedgerEntries:data.ledger.length
  }),[data]);
  const title=navItems.find(x=>x.id===tab)?.label||"Overview";
  if(!isOwner)return <section className="qfb-denied"><ShieldCheck size={34}/><h1>Restricted finance workspace</h1><p>This financial administration workspace is only available to the verified Qr application owner.</p></section>;
  return <main className="qfb-shell">
    <header className="qfb-top"><div className="qfb-brand"><span className="qfb-logo"><Landmark size={22}/></span><span><b>Qiz Financial Banks</b><small>Digital banking administration</small></span></div><div className="qfb-top-right"><span className="qfb-private"><LockKeyhole size={13}/> ADMIN ONLY</span><button className="qfb-refresh" onClick={load} disabled={loading}><RefreshCw size={15} className={loading?"qfb-spin":""}/> Refresh</button></div></header>
    <div className="qfb-banner"><span><ShieldCheck size={18}/></span><div><b>Private administration preview</b><p>Customer access is disabled. No deposits, withdrawals, card issuance or live transfers are enabled in this phase.</p></div><strong>INTERNAL</strong></div>
    <div className="qfb-layout"><aside className="qfb-nav"><small>FINANCE MANAGEMENT</small>{navItems.map(item=>{const Icon=item.icon;return <button key={item.id} className={tab===item.id?"active":""} onClick={()=>setTab(item.id)}><Icon size={17}/>{item.label}</button>})}<div className="qfb-nav-note"><LockKeyhole size={15}/><span>Visible only to the Qr application owner.</span></div></aside>
      <section className="qfb-content"><div className="qfb-page-head"><div><span className="qfb-eyebrow">QIZ FINANCIAL BANKS / {title.toUpperCase()}</span><h1>{tab==="overview"?"Your finance command centre":title}</h1><p>Securely review the banking foundation and operational records.</p></div><div className="qfb-updated">{refreshed?"Updated "+refreshed.toLocaleTimeString():"Not yet refreshed"}</div></div>
      {error&&<div className="qfb-error"><AlertTriangle size={16}/>{error}</div>}
      {tab==="overview"&&<><div className="qfb-metrics"><Metric icon={Users} label="Customers" value={totals.customers} detail="Registered finance profiles"/><Metric icon={Building2} label="Accounts" value={totals.accounts} detail="Personal and business accounts"/><Metric icon={Wallet} label="Wallets" value={totals.wallets} detail={totals.activeWallets+" active wallets"}/><Metric icon={ArrowLeftRight} label="Transfers" value={totals.transfers} detail={totals.pendingTransfers+" awaiting review"}/></div><div className="qfb-overview-grid"><article className="qfb-panel"><div className="qfb-panel-head"><div><b>Recent transfers</b><small>Latest transfer records</small></div><button onClick={()=>setTab("transfers")}>View all <ArrowUpRight size={14}/></button></div><DataTable empty="transfers" rows={data.transfers.slice(0,5)} columns={[{key:"reference",label:"Reference"},{key:"amount",label:"Amount",render:r=>money(r.amount,r.currency||"ZMW")},{key:"rail",label:"Rail"},{key:"status",label:"Status",render:r=><span className={"qfb-status "+statusClass(r.status)}>{r.status}</span>}]}/></article><article className="qfb-panel qfb-checklist"><div className="qfb-panel-head"><div><b>Launch readiness</b><small>Operational gates</small></div><ShieldCheck size={19}/></div>{[["Admin-only access","Enabled"],["Database access controls","Enabled"],["Double-entry posting engine","Not implemented"],["KYC provider","Not connected"],["Licensed banking partner","Not connected"],["Card issuer / processor","Not connected"],["Payment rails & settlement","Not connected"]].map(([label,state])=><div className="qfb-check-row" key={label}><span>{label}</span><em className={state==="Enabled"?"ready":"pending"}>{state==="Enabled"?<CheckCircle2 size={13}/>:<Clock3 size={13}/>} {state}</em></div>)}</article></div><article className="qfb-panel qfb-note"><ShieldCheck size={20}/><div><b>Safety boundary</b><p>This is an administrative foundation, not a licensed bank or a live money account. No customer funds are held and no balances can be credited or debited from this console. Live services require a regulated banking partner, approved payment providers, compliance controls and independently tested ledger posting.</p></div></article></>}
      {tab==="customers"&&<article className="qfb-panel"><div className="qfb-panel-head"><div><b>Customer registry</b><small>KYC and customer profile status</small></div><span>{totals.customers} records</span></div><DataTable empty="customers" rows={data.customers} columns={[{key:"customer_reference",label:"Customer ref"},{key:"legal_name",label:"Legal name"},{key:"email",label:"Email"},{key:"country_code",label:"Country"},{key:"kyc_status",label:"KYC",render:r=><span className={"qfb-status "+statusClass(r.kyc_status)}>{r.kyc_status}</span>},{key:"risk_level",label:"Risk"}]}/></article>}
      {tab==="accounts"&&<article className="qfb-panel"><div className="qfb-panel-head"><div><b>Account register</b><small>Account references and operational status</small></div><span>{totals.accounts} records</span></div><DataTable empty="accounts" rows={data.accounts} columns={[{key:"account_reference",label:"Account ref"},{key:"account_type",label:"Type"},{key:"country_code",label:"Country"},{key:"status",label:"Status",render:r=><span className={"qfb-status "+statusClass(r.status)}>{r.status}</span>},{key:"created_at",label:"Created",render:r=>dateTime(r.created_at)}]}/></article>}
      {tab==="wallets"&&<article className="qfb-panel"><div className="qfb-panel-head"><div><b>Multi-currency wallets</b><small>Balances are read-only in this preview</small></div><span>{totals.wallets} records</span></div><DataTable empty="wallets" rows={data.wallets} columns={[{key:"account_id",label:"Account ID",render:r=>String(r.account_id||"").slice(0,8)+"…"},{key:"currency",label:"Currency"},{key:"available_balance",label:"Available",render:r=>money(r.available_balance,r.currency||"ZMW")},{key:"ledger_balance",label:"Ledger",render:r=>money(r.ledger_balance,r.currency||"ZMW")},{key:"status",label:"Status",render:r=><span className={"qfb-status "+statusClass(r.status)}>{r.status}</span>}]}/></article>}
      {tab==="transfers"&&<article className="qfb-panel"><div className="qfb-panel-head"><div><b>Transfer operations</b><small>Review-only transfer register</small></div><span>{totals.transfers} records</span></div><DataTable empty="transfers" rows={data.transfers} columns={[{key:"reference",label:"Reference"},{key:"amount",label:"Amount",render:r=>money(r.amount,r.currency||"ZMW")},{key:"rail",label:"Rail"},{key:"external_reference",label:"Provider ref"},{key:"status",label:"Status",render:r=><span className={"qfb-status "+statusClass(r.status)}>{r.status}</span>},{key:"created_at",label:"Created",render:r=>dateTime(r.created_at)}]}/></article>}
      {tab==="ledger"&&<article className="qfb-panel"><div className="qfb-panel-head"><div><b>Transaction ledger</b><small>Append-only financial journal records</small></div><span>{totals.totalLedgerEntries} entries</span></div><DataTable empty="ledger entries" rows={data.ledger} columns={[{key:"reference",label:"Reference"},{key:"entry_type",label:"Entry",render:r=><span className={"qfb-entry "+r.entry_type}>{r.entry_type==="credit"?<ArrowDownLeft size={14}/>:<ArrowUpRight size={14}/>} {r.entry_type}</span>},{key:"amount",label:"Amount",render:r=>money(r.amount,r.currency||"ZMW")},{key:"description",label:"Description"},{key:"status",label:"Status",render:r=><span className={"qfb-status "+statusClass(r.status)}>{r.status}</span>},{key:"created_at",label:"Created",render:r=>dateTime(r.created_at)}]}/></article>}
      {tab==="cards"&&<article className="qfb-panel"><div className="qfb-panel-head"><div><b>Card programme</b><small>Only masked card references are stored here</small></div><span>{totals.cards} records</span></div><DataTable empty="cards" rows={data.cards} columns={[{key:"card_type",label:"Type"},{key:"network",label:"Network"},{key:"last_four",label:"Last four",render:r=>r.last_four?"•••• "+r.last_four:"—"},{key:"provider",label:"Issuer"},{key:"status",label:"Status",render:r=><span className={"qfb-status "+statusClass(r.status)}>{r.status}</span>}]}/></article>}
      {tab==="compliance"&&<div className="qfb-compliance-grid">{[["Identity verification","KYC vendor and document verification integration required."],["AML and sanctions screening","Screen customers, counterparties and payments before activation."],["Transaction monitoring","Rules, alerts, case review and suspicious activity escalation."],["Regulatory permissions","Confirm applicable banking, e-money and payment licences before launch."],["Data protection","Retention schedules, access logs, encryption and incident response."],["Operational resilience","Reconciliation, dispute handling, backups and recovery testing."]].map(([h,p])=><article className="qfb-panel" key={h}><ShieldCheck size={20}/><b>{h}</b><p>{p}</p><span className="qfb-status pending">Not configured</span></article>)}</div>}
      </section>
    </div><footer className="qfb-footer">Qiz Financial Banks · Internal administration · {user?.email||"Owner session"} · Not a live banking service</footer>
  </main>;
}
export default QizFinancialBanks;
