// FileDeck für Hermes — scoped local and server workspace views.
import { atom, Button, Codicon, host, Input, Tip, usePluginI18n, useValue } from '@hermes/plugin-sdk'
import { useEffect, useRef, useState } from 'react'
import { jsx, jsxs } from 'react/jsx-runtime'

const ID = 'hermes-filedeck'
const DRAG_TYPE = 'application/x-filedeck-entries'
const COMPACT_WIDTH = 180
const folders = {
  Projekte: { parent: null, dirs: ['Notizen', 'Material'], files: ['Projektinfo.md', 'Aufgaben.txt'] },
  Notizen: { parent: 'Projekte', dirs: [], files: ['Ideen.md', 'Besprechung.txt'] },
  Material: { parent: 'Projekte', dirs: [], files: ['Beispielbild.png'] },
  Archiv: { parent: null, dirs: ['Entwürfe', 'Abgelegt'], files: ['Inhalt.txt'] },
  Entwürfe: { parent: 'Archiv', dirs: [], files: ['Skizze.md', 'Entwurf.txt'] },
  Abgelegt: { parent: 'Archiv', dirs: [], files: [] },
}
const text = {
  de: {
    demo: 'Beispieldaten', source: 'Quelle', target: 'Ziel', up: 'Übergeordneter Ordner',
    show: 'Zweite Ansicht einblenden', hide: 'Zweite Ansicht ausblenden', empty: 'Dieser Ordner ist leer.',
    switchView: side => `${side} anzeigen`, compactHint: 'Zum Kopieren zwischen den Ordnern FileDeck breiter ziehen.',
    dockHint: 'Zum Verschieben hier rechtsklicken und die Tab-Leiste einblenden. Bei Bedarf die Spalte zuerst an der Trennkante breiter ziehen.',
    deviceLocal: 'Dieses Gerät', deviceShort: 'Gerät', breadcrumb: 'Ordnerpfad', readOnly: 'schreibgeschützt',
    choose: 'Lokalen Ordner wählen', sampleFolder: 'Beispielordner',
    refresh: 'Ordner neu laden', revoke: 'Ordnerfreigabe entziehen', loading: 'Ordner wird geladen …',
    unavailable: 'Dieser Hermes-Build stellt keinen lokalen Ordnerzugriff bereit.',
    denied: 'Die Ordnerfreigabe fehlt oder wurde entzogen.', failed: 'Der Ordner konnte nicht geladen werden.',
    protected: 'Hermes erlaubt die Freigabe dieses Ordners nicht.', missing: 'Der Ordner existiert nicht mehr.',
    truncated: 'Hermes hat nur einen Teil der Einträge geliefert.', filter: 'Einträge filtern', none: 'Keine passenden Einträge.',
    ascending: 'Name aufsteigend', descending: 'Name absteigend',
    server: 'Server', serverChoose: 'Serverordner wählen',
    serverRoot: 'Server-Arbeitsbereich', serverBack: 'Serveransicht schließen', serverOffline: 'Serveransicht nicht verfügbar.',
    serverEmpty: 'Auf diesem Server sind keine Arbeitsbereiche freigegeben.', serverChanged: 'Verbindung oder Freigabe geändert. Öffne die Serveransicht erneut.',
    rename: 'Umbenennen', trash: 'In den Papierkorb', undo: 'Letzten Papierkorbvorgang rückgängig machen', cancel: 'Abbrechen', confirm: 'Bestätigen', newName: 'Neuer Dateiname',
    trashConfirm: name => `„${name}“ in den Papierkorb verschieben?`, serverTrashConfirm: name => `„${name}“ in den Server-Papierkorb verschieben? Wiederherstellung durch die Serververwaltung.`,
    actionExists: 'Dieser Name ist bereits belegt.', actionFailed: 'Dateiaktion nicht möglich.', actionUnknown: 'Ergebnis unbekannt. Lade den Ordner neu, bevor du es erneut versuchst.',
    streamProgress: (done,total) => `${done} von ${total} Bytes übertragen`, cancelled: 'Übertragung abgebrochen.', streamFinish: 'Datei wird abgeschlossen …', alternateName: 'Anderer Zielname',
    uploadFail: 'Upload fehlgeschlagen oder Datei zu groß.', copyFail: 'Kopieren fehlgeschlagen.',
    preparing: 'Zielordner wird vorbereitet …', prepareFail: 'Ordner konnte nicht vorbereitet werden.',
    retry: 'Erneut versuchen', skip: 'Überspringen', cancelAll: 'Alle abbrechen', dismissQueue: 'Warteschlange ausblenden',
    dropHint: 'Dateien hierher ziehen oder einfügen — sie werden in den Server-Ordner übertragen.', dropUnavailable: 'Kein Server-Ziel bereit. Öffne zuerst einen Server-Ordner.',
    dropFolderFail: 'Ordner konnte nicht übernommen werden. Prüfe Lesbarkeit, Größe und Struktur (max. 500 Einträge, 12 Ebenen).',
    copyTo: label => `Kopieren nach ${label}`, copyUnavailable: 'Öffne beide Ordner, um zu kopieren.', targetReadOnly: 'Der sichtbare Zielordner ist schreibgeschützt.', copyUnsupported: 'Diese Hermes-Version unterstützt den Übertragungsweg nicht.',
    selected: n => `${n} ausgewählt`, keyboardCopy: 'Strg+Enter kopiert die Auswahl in das sichtbare Ziel.',
  },
  en: {
    demo: 'Sample data', source: 'Source', target: 'Destination', up: 'Parent folder',
    show: 'Show second view', hide: 'Hide second view', empty: 'This folder is empty.',
    switchView: side => `Show ${side.toLowerCase()}`, compactHint: 'Widen FileDeck to copy between folders.',
    dockHint: 'To move FileDeck, right-click here and show the tab strip. If needed, widen the column at its divider first.',
    deviceLocal: 'This device', deviceShort: 'Device', breadcrumb: 'Folder path', readOnly: 'read-only',
    choose: 'Choose local folder', sampleFolder: 'Sample folder',
    refresh: 'Reload folder', revoke: 'Revoke folder access', loading: 'Loading folder …',
    unavailable: 'This Hermes build does not provide local folder access.',
    denied: 'Folder access is missing or revoked.', failed: 'Could not load the folder.',
    protected: 'Hermes does not allow access to this folder.', missing: 'This folder no longer exists.',
    truncated: 'Hermes returned only some of the entries.', filter: 'Filter entries', none: 'No matching entries.',
    ascending: 'Name ascending', descending: 'Name descending',
    server: 'Server', serverChoose: 'Choose server folder',
    serverRoot: 'Server workspace', serverBack: 'Close server view', serverOffline: 'Server view is unavailable.',
    serverEmpty: 'No workspaces are enabled on this server.', serverChanged: 'Connection or access changed. Open the server view again.',
    rename: 'Rename', trash: 'Move to trash', undo: 'Undo last move to server trash', cancel: 'Cancel', confirm: 'Confirm', newName: 'New file name',
    trashConfirm: name => `Move “${name}” to trash?`, serverTrashConfirm: name => `Move “${name}” to the server trash? A server administrator can restore it.`,
    actionExists: 'That name is already in use.', actionFailed: 'Could not perform the file action.', actionUnknown: 'Result unknown. Reload the folder before trying again.',
    streamProgress: (done,total) => `${done} of ${total} bytes transferred`, cancelled: 'Transfer canceled.', streamFinish: 'Finalizing file…', alternateName: 'Alternate destination name',
    uploadFail: 'Upload failed or file is too large.', copyFail: 'Copy failed.',
    preparing: 'Preparing destination folders…', prepareFail: 'Could not prepare folders.',
    retry: 'Retry', skip: 'Skip', cancelAll: 'Cancel all', dismissQueue: 'Hide queue',
    dropHint: 'Drag or paste files here — they are transferred into the server folder.', dropUnavailable: 'No server target ready. Open a server folder first.',
    dropFolderFail: 'Could not import the folder. Check access, size and structure (up to 500 entries, 12 levels).',
    copyTo: label => `Copy to ${label}`, copyUnavailable: 'Open both folders before copying.', targetReadOnly: 'The visible destination folder is read-only.', copyUnsupported: 'This Hermes version does not provide the transfer path.',
    selected: n => `${n} selected`, keyboardCopy: 'Ctrl+Enter copies the selection into the visible destination.',
  },
}
const ellipsis = { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }
const line = { display: 'flex', alignItems: 'center', gap: '0.375rem', minWidth: 0 }
const secondary = 'var(--ui-text-secondary)'
const stroke = 'var(--ui-stroke-secondary)'
const icon = name => jsx(Codicon, { name, size: '0.875rem', 'aria-hidden': true })
const labelFor = id => `${ID}-${id}-label`
const regionFor = id => `${ID}-${id}`
const other = side => side === 'source' ? 'target' : 'source'

function pathFor(id) {
  const parent = folders[id].parent
  return parent ? `${pathFor(parent)} / ${id}` : id
}

function DemoExplorer({ model, side }) {
  const t = usePluginI18n(ID)
  const location = useValue(model)[side]
  const folder = folders[location]
  const headingRef = useRef(null)
  const go = to => {
    model.set({ ...model.get(), [side]: to })
    headingRef.current?.focus({ preventScroll: true })
  }
  const path = pathFor(location)
  const heading = labelFor(side)

  return jsxs('section', {
    'aria-labelledby': heading,
    style: { minWidth: 0 },
    children: [
      jsxs('header', {
        style: { ...line, padding: '0.25rem 0.375rem', borderBottom: `1px solid ${stroke}` },
        children: [
          jsx(Button, { size: 'icon', variant: 'ghost', type: 'button', disabled: !folder.parent, 'aria-label': t('up'), title: t('up'), onClick: () => go(folder.parent), style: { flex: '0 0 auto' }, children: icon('arrow-up') }),
          jsxs('div', { style: { minWidth: 0, lineHeight: 1.25 }, children: [
            jsx('div', { id: heading, ref: headingRef, tabIndex: -1, style: { ...ellipsis, color: secondary, fontSize: '0.6875rem' }, children: t(side) }),
            jsx('div', { role: 'status', title: path, style: { ...ellipsis, fontWeight: 600 }, children: path }),
          ] }),
        ],
      }),
      jsx('ul', {
        'aria-labelledby': heading,
        style: { padding: '0.25rem', margin: 0, listStyle: 'none' },
        children: [...folder.dirs.map(name => jsx('li', { children: jsxs(Button, {
          type: 'button', variant: 'ghost', onClick: () => go(name), title: name,
          style: { ...line, justifyContent: 'flex-start', width: '100%', paddingInline: '0.375rem' },
          children: [icon('folder'), jsx('span', { style: ellipsis, children: name })],
        }) }, name)), ...folder.files.map(name => jsx('li', {
          title: name, style: { ...line, color: secondary, padding: '0.375rem' },
          children: jsxs('span', { style: line, children: [icon('file'), jsx('span', { style: ellipsis, children: name })] }),
        }, name))],
      }),
      !folder.dirs.length && !folder.files.length && jsx('p', { style: { color: secondary, padding: '0.25rem 0.625rem 0.625rem', margin: 0 }, children: t('empty') }),
    ],
  })
}

const sides = ['source', 'target']
const storageKey = 'local-navigation-v1'
const relative = path => typeof path === 'string' && !/^[a-z]:/i.test(path) &&
  (path === '' || path.split('/').every(part => part && part !== '.' && part !== '..' && !/[\\\u0000]/.test(part)))
const parentPath = path => path.split('/').slice(0, -1).join('/')
const cleanGrant = ({id,name}) => ({id,name})

function createLocalNavigation(ctx, model, saved) {
  const files = ctx.files
  const local = atom({source:null,target:null,notice:{},picking:false})
  const sequence = {source:0,target:0}
  const patch = fields => local.set({...local.get(),...fields})
  const notify = (side,key) => patch({notice:{...local.get().notice,[side]:key}})
  const persist = () => ctx.storage.set(storageKey,{
    dual:model.get().dual,
    sides:Object.fromEntries(sides.map(side=>{
      const current=local.get()[side]
      return [side,current?{id:current.grant.id,path:current.path}:null]
    })),
  })
  function forget(id) {
    for (const side of sides) if (local.get()[side]?.grant.id===id) {
      sequence[side]++
      patch({[side]:null})
      notify(side,'denied')
    }
    persist()
  }
  async function load(side,grant,path) {
    if(!files || !relative(path)) return
    const request=++sequence[side]
    notify(side,null)
    patch({[side]:{grant,path,status:'loading',entries:[],truncated:false}})
    const result=await files.list(grant.id,path)
    if(sequence[side]!==request) return
    if(!result.ok && result.error==='not-granted') return forget(grant.id)
    const errors={'not-found':'missing',unavailable:'unavailable'}
    const status=result.ok?'ready':errors[result.error]??'failed'
    const entries=result.ok?result.entries.filter(e=>typeof e.name==='string' && typeof e.isDirectory==='boolean' &&
      relative(e.path) && parentPath(e.path)===path && e.path.split('/').at(-1)===e.name):[]
    patch({[side]:{grant,path,status,entries,truncated:result.ok && result.truncated}})
    persist()
  }
  async function choose(side) {
    if(!files) return notify(side,'unavailable')
    if(local.get().picking) return
    patch({picking:true})
    try {
      const result=await files.requestFolder()
      if(result.ok && result.folder) await load(side,cleanGrant(result.folder),'')
      else if(!result.ok) notify(side,['protected','unavailable'].includes(result.error)?result.error:'failed')
    } finally {patch({picking:false})}
  }
  async function revoke(side) {
    const current=local.get()[side]
    if(!current || local.get().picking) return
    if(await files.release(current.grant.id)) forget(current.grant.id)
    else if(local.get()[side]===current) await load(side,current.grant,current.path)
  }
  function navigate(side,path) {
    const current=local.get()[side]
    if(current && !local.get().picking) return load(side,current.grant,path)
  }
  async function restore() {
    if(!files || !sides.some(side=>saved?.sides?.[side])) return
    const grants=await files.folders()
    await Promise.all(sides.map(side=>{
      const wanted=saved?.sides?.[side]
      if(!wanted || sequence[side] || local.get().picking || !relative(wanted.path)) return
      const grant=grants.find(row=>row.id===wanted.id)
      if(grant) return load(side,cleanGrant(grant),wanted.path)
      notify(side,'denied')
    }))
    persist()
  }
  async function trash(side,origin,path) {
    if(local.get()[side]!==origin || !origin.entries.some(e=>e.path===path&&!e.isDirectory))
      return {ok:false,error:'not-granted'}
    return files.trash(origin.grant.id,path)
  }
  return {local,choose,revoke,navigate,persist,restore,trash}
}

const toolbarButton = (label,glyph,onClick,disabled) => jsx(Button,{
  type:'button',size:'icon',variant:'ghost','aria-label':label,title:label,onClick,disabled,
  style:{flex:'0 0 auto'},children:icon(glyph),
})

const chunkSize=512*1024
const transferLimit=1024**3
const plainName=name=>relative(name)&&name.length>0&&name.length<=255&&!name.includes('/')&&!/[\x00-\x1f]/.test(name)

function verifyChunk(reply, offset, total, version, limit) {
  if(!reply?.ok || !Number.isSafeInteger(reply.size) || reply.size<0 || reply.size>limit ||
    !/^[a-f0-9]{64}$/.test(reply.version) || typeof reply.data!=='string' || reply.data.length>700000 ||
    (total!==null && (total!==reply.size || version!==reply.version))) throw Error('Invalid binary response')
  const data=atob(reply.data)
  if(data.length!==Math.min(reply.size-offset,chunkSize)) throw Error('Unexpected chunk length')
  return data
}

// Dropped or pasted files arrive as renderer File objects; their bytes go
// through the same chunk contract, encoded here instead of read via a grant.
function toBase64(bytes) {
  let out=''
  for(let i=0;i<bytes.length;i+=32768) out+=String.fromCharCode.apply(null,bytes.subarray(i,i+32768))
  return btoa(out)
}

const gatewayScope = () => JSON.stringify([
  host.state.connectionId?.get(), host.state.profile.get(), host.state.gateway.get(),
])

const MAX_PARALLEL=8
const WALK_LIMIT=500,WALK_DEPTH=12
const reservedName=name=>name.startsWith('.filedeck-')||name.startsWith('.hermes-plugin-transfer-')
const joinRel=(...parts)=>parts.filter(part=>typeof part==='string'&&part&&part!=='/').join('/')
const levelSet=rels=>{
  const levels=new Set()
  for(const rel of rels){
    const parent=parentPath(rel)
    if(parent){const parts=parent.split('/');for(let i=1;i<=parts.length;i++)levels.add(parts.slice(0,i).join('/'))}
  }
  return [...levels].sort((a,b)=>a.split('/').length-b.split('/').length||a.localeCompare(b))
}

async function walkLocal(ctx,source,dirRel,prefix,out,dirs,depth=0){
  if(out.length>=WALK_LIMIT||depth>=WALK_DEPTH) return
  const result=await ctx.files.list(source.grant.id,dirRel)
  if(!result.ok) throw Error('Folder walk failed')
  for(const child of result.entries){
    if(reservedName(child.name)) continue
    const rel=prefix?`${prefix}/${child.name}`:child.name
    if(child.isDirectory){dirs.push(rel); await walkLocal(ctx,source,child.path,rel,out,dirs,depth+1)}
    else out.push({name:child.name,rel,sourcePath:child.path})
  }
}

async function walkServer(ctx,root,scope,dirRel,prefix,out,dirs,depth=0){
  if(out.length>=WALK_LIMIT||depth>=WALK_DEPTH) return
  const query=new URLSearchParams({root:root.id,path:dirRel,scope})
  const response=await ctx.rest(`/workspace-entries?${query}`,{timeoutMs:8000})
  if(!response.ok) throw Error('Folder walk failed')
  for(const child of Array.isArray(response.entries)?response.entries:[]){
    if(reservedName(child.name)) continue
    const rel=prefix?`${prefix}/${child.name}`:child.name
    if(child.isDirectory){dirs.push(rel); await walkServer(ctx,root,scope,child.path,rel,out,dirs,depth+1)}
    else out.push({name:child.name,rel,sourcePath:child.path})
  }
}

async function prepareServerDirs(ctx,target,catalog,rels,{dirs=[],live=()=>true}={}){
  const levels=[...new Set([...dirs,...levelSet(rels)])].sort((a,b)=>a.split('/').length-b.split('/').length||a.localeCompare(b))
  for(const level of levels){
    if(!live()) return
    const reply=await ctx.rest('/workspace-mkdir',{method:'POST',timeoutMs:8000,body:{root:target.grant.id,scope:catalog.scope,path:level}})
    if(!reply?.ok) {console.error('FileDeck mkdir failed',JSON.stringify({level,reply})); throw Error('Destination preparation failed')}
  }
}

function prepareLocalDirs(ctx,grantId,rels){
  const levels=levelSet(rels)
  return (async()=>{
    for(const level of levels){
      const result=await ctx.files.mkdir(grantId,level)
      if(!result?.ok) throw Error('Destination preparation failed')
    }
  })()
}

// Capture root handles synchronously in the drop event, then read the tree
// before making any changes on the server.
async function readDroppedTree(roots,live){
  const files=[],dirs=[],seen=new Set()
  let count=0
  const walk=async (entry,file,parent,depth)=>{
    if(!live()) throw Error('Drop target changed')
    if(++count>WALK_LIMIT||depth>WALK_DEPTH) throw Error('Drop limit')
    const name=entry?.name??file?.name
    if(typeof name==='string'&&reservedName(name)) return
    if(!plainName(name)) throw Error('Invalid drop name')
    const rel=joinRel(parent,name)
    if(seen.has(rel)) throw Error('Duplicate drop path')
    seen.add(rel)
    if(entry?.isDirectory){
      dirs.push(rel)
      const reader=entry.createReader()
      for(;;){
        const batch=await new Promise((resolve,reject)=>reader.readEntries(resolve,reject))
        if(!live()) throw Error('Drop target changed')
        if(!batch.length) break
        for(const child of batch) await walk(child,null,rel,depth+1)
      }
    }else{
      if(entry?.isFile&&!file) file=await new Promise((resolve,reject)=>entry.file(resolve,reject))
      if(!file||file.size>transferLimit) throw Error('Invalid drop file')
      files.push({name,rel,file})
    }
  }
  for(const {entry,file} of roots) await walk(entry,file,'',1)
  return {files,dirs}
}

// Eight transfers at a time, as the server contract allows; the rest waits.
function useTransferQueue(alive){
  const [jobs,setJobs]=useState([])
  const jobsRef=useRef([])
  const running=useRef(0)
  const seq=useRef(0)
  const pumpRef=useRef(null)
  useEffect(()=>{alive.current=true; return ()=>{alive.current=false; for(const job of jobsRef.current) job.cancelled=true}},[])
  const publish=()=>{if(alive.current) setJobs([...jobsRef.current])}
  const set=(id,patch)=>{
    const job=jobsRef.current.find(row=>row.id===id)
    if(!job) return
    Object.assign(job,patch)
    if(job.status==='done'||job.status==='skipped') jobsRef.current=jobsRef.current.filter(row=>row!==job)
    publish()
  }
  const pump=()=>{
    while(running.current<MAX_PARALLEL){
      const job=jobsRef.current.find(row=>row.status==='queued')
      if(!job) return
      Object.assign(job,{status:'running',received:0,total:null,error:null})
      publish()
      running.current++
      void (async()=>{
        try { await job.run(job,set,()=>alive.current&&!job.cancelled) } catch {}
        if(job.cancelled) set(job.id,{status:'cancelled'})
        else if(['running','reading','sending','finishing'].includes(job.status)) set(job.id,{status:'error',error:'actionUnknown'})
        running.current--
        pump()
      })()
    }
  }
  pumpRef.current=pump
  const isActive=job=>['queued','running','reading','sending','finishing'].includes(job.status)
  return {jobs,isActive,
    run(specs,runner){
      for(const spec of specs){
        if(jobsRef.current.some(job=>job.key===spec.key&&job.status!=='done'&&job.status!=='cancelled')) continue
        jobsRef.current.push({id:++seq.current,...spec,status:'queued',received:0,total:null,error:null,alternate:'',cancelled:false,run:runner})
      }
      publish()
      pumpRef.current()
    },
    setAlternate:(id,value)=>set(id,{alternate:value}),
    cancelJob(id){const job=jobsRef.current.find(row=>row.id===id); if(!job) return; job.cancelled=true; if(job.status==='queued') set(id,{status:'cancelled'})},
    skip(id){const job=jobsRef.current.find(row=>row.id===id); if(!job) return; job.cancelled=true; set(id,{status:'skipped'})},
    cancelAll(){for(const job of jobsRef.current) if(isActive(job)){job.cancelled=true; if(job.status==='queued') set(job.id,{status:'cancelled'})}},
    clear(){jobsRef.current=[]; publish()},
    retry(id){const job=jobsRef.current.find(row=>row.id===id); if(!job||isActive(job)) return; Object.assign(job,{status:'queued',received:0,total:null,error:null,cancelled:false}); publish(); pumpRef.current()},
  }
}

function JobRow({job,t,onCancel,onRetry,onAlternate,onSkip}){
  const active=job.status==='reading'||job.status==='sending'||job.status==='finishing'
  return jsxs('div',{style:{...line,flexWrap:'wrap',padding:'0.125rem 0'},children:[
    jsx('span',{style:{...ellipsis,flex:'1 1 6rem'},title:job.rel,children:job.rel}),
    active&&jsx(Button,{type:'button',size:'sm',onClick:()=>onCancel(job.id),children:t('cancel')}),
    active&&job.total!==null&&job.total!==undefined&&jsx('span',{role:'status',children:t('streamProgress',job.received,job.total)}),
    job.status==='reading'&&jsx('span',{role:'status',children:t('loading')}),
    job.status==='finishing'&&jsx('span',{role:'status',children:t('streamFinish')}),
    job.status==='cancelled'&&jsx('span',{role:'status',children:t('cancelled')}),
    job.status==='conflict'&&jsx('span',{role:'alert',children:t('actionExists')}),
    job.status==='error'&&jsx('span',{role:'alert',children:t(job.error||'actionUnknown')}),
    job.status==='conflict'&&jsx(Input,{value:job.alternate,onChange:e=>onAlternate(job.id,e.target.value),maxLength:255,'aria-label':t('alternateName'),placeholder:t('alternateName')}),
    job.status==='conflict'&&jsx(Button,{type:'button',size:'sm',onClick:()=>onRetry(job.id),children:t('retry')}),
    job.status==='conflict'&&jsx(Button,{type:'button',size:'sm',onClick:()=>onSkip(job.id),children:t('skip')}),
    job.status==='error'&&jsx(Button,{type:'button',size:'sm',onClick:()=>onRetry(job.id),children:t('retry')}),
  ]})
}

// One transfer implementation per direction. A job carries everything the
// chunk contract needs, so the drop and the context menu share these paths.
async function uploadJob(ctx,job,set,isLive){
  const send=(op,fields)=>ctx.rest('/workspace-upload-chunk',{method:'POST',timeoutMs:8000,body:{
    root:job.targetRoot,scope:job.scopeTo,op,...fields,
  }})
  const name=job.alternate||job.name
  const folder=joinRel(job.targetPath,job.into,parentPath(job.rel))
  let staged=null,committing=false
  try {
    if(job.file){
      const total=job.file.size
      if(total>transferLimit){set(job.id,{status:'error',error:'uploadFail'}); return}
      set(job.id,{status:'sending',received:0,total})
      let received=0
      do {
        const buf=new Uint8Array(await job.file.slice(received,Math.min(received+chunkSize,total)).arrayBuffer())
        if(!isLive()) return
        if(staged===null){
          const start=await send('begin',{folder,name,size:total})
          if(start?.ok) staged=start.id
          if(!isLive()) return
          if(!staged){set(job.id,{status:start?.error==='exists'?'conflict':'error',error:start?.error==='exists'?null:'uploadFail'}); return}
        }
        if(buf.length){
          const step=await send('chunk',{id:staged,offset:received,data:toBase64(buf)})
          if(!isLive()) return
          if(!step?.ok || step.received!==received+buf.length) throw Error('Chunk not confirmed')
        }
        received+=buf.length
        set(job.id,{status:'sending',received,total})
      } while(received<total)
      if(!isLive()) return
      committing=true
      set(job.id,{status:'finishing'})
      const result=await send('commit',{id:staged})
      if(result?.ok) staged=null
      if(!isLive()) return
      if(result?.ok) set(job.id,{status:'done',received,total})
      else set(job.id,{status:result?.error==='exists'?'conflict':'error',error:result?.error==='exists'?null:'uploadFail'})
      return
    }
    set(job.id,{status:'reading'})
    let received=0,total=null,version=''
    do {
      const reply=await ctx.files.readChunk(job.sourceGrant,job.sourcePath,received,version||undefined)
      if(!isLive()) return
      const bytes=verifyChunk(reply,received,total,version,transferLimit)
      total=reply.size
      version=reply.version
      if(staged===null){
        const start=await send('begin',{folder,name,size:total})
        if(start?.ok) staged=start.id
        if(!isLive()) return
        if(!staged){set(job.id,{status:start?.error==='exists'?'conflict':'error',error:start?.error==='exists'?null:'uploadFail'}); return}
      }
      set(job.id,{status:'sending',received,total})
      if(bytes.length){
        const step=await send('chunk',{id:staged,offset:received,data:reply.data})
        if(!isLive()) return
        if(!step?.ok || step.received!==received+bytes.length) throw Error('Chunk not confirmed')
      }
      received+=bytes.length
      set(job.id,{received,total})
    } while(received<total)
    committing=true
    set(job.id,{status:'finishing'})
    const result=await send('commit',{id:staged})
    if(result?.ok) staged=null
    if(!isLive()) return
    if(result?.ok) set(job.id,{status:'done',received,total})
    else set(job.id,{status:result?.error==='exists'?'conflict':'error',error:result?.error==='exists'?null:'uploadFail'})
  } catch (error) {console.error('FileDeck upload failed',error); if(isLive()) set(job.id,{status:'error',error:!job.file||committing?'actionUnknown':'uploadFail'})}
  finally {
    if(staged&&gatewayScope()===job.route) await send('abort',{id:staged}).catch(()=>{})
  }
}

async function downloadJob(ctx,job,set,isLive){
  let id=null,committing=false
  const destRel=joinRel(job.into,parentPath(job.rel),job.alternate||job.name)
  try {
    set(job.id,{status:'reading'})
    let received=0,total=null,version=''
    do {
      const query=new URLSearchParams({root:job.sourceRoot,path:job.sourcePath,scope:job.scopeFrom,offset:String(received),version})
      const reply=await ctx.rest(`/workspace-download?${query}`,{timeoutMs:8000})
      if(!isLive()) return
      const data=verifyChunk(reply,received,total,version,transferLimit)
      total=reply.size
      version=reply.version
      if(id===null){
        const started=await ctx.files.beginWrite(job.targetGrant,joinRel(job.targetPath,destRel),total)
        if(started?.ok) id=started.id
        if(!isLive()) return
        if(!id){set(job.id,{status:started?.error==='exists'?'conflict':'error',error:started?.error==='exists'?null:'downloadFail'}); return}
      }
      set(job.id,{status:'sending',received,total})
      if(data.length){
        const step=await ctx.files.writeChunk(id,received,reply.data)
        if(!isLive()) return
        if(!step?.ok || step.received!==received+data.length) throw Error('Could not write chunk')
      }
      received+=data.length
      set(job.id,{received,total})
    } while(received<total)
    committing=true
    set(job.id,{status:'finishing'})
    const result=await ctx.files.commitWrite(id)
    if(result?.ok) id=null
    if(!isLive()) return
    if(result?.ok) set(job.id,{status:'done',received,total})
    else set(job.id,{status:result?.error==='exists'?'conflict':'error',error:result?.error==='exists'?null:'downloadFail'})
  } catch (error) {console.error('FileDeck download failed',error); if(isLive()) set(job.id,{status:'error',error:committing?'actionUnknown':'downloadFail'})}
  finally {if(id) await ctx.files.abortWrite(id).catch(()=>{})}
}

async function localCopyJob(ctx,job,set,isLive){
  let id=null,committing=false
  const destRel=joinRel(job.into,parentPath(job.rel),job.alternate||job.name)
  try {
    set(job.id,{status:'reading'})
    let received=0,total=null,version=''
    do {
      const reply=await ctx.files.readChunk(job.sourceGrant,job.sourcePath,received,version||undefined)
      if(!isLive()) return
      const bytes=verifyChunk(reply,received,total,version,transferLimit)
      total=reply.size
      version=reply.version
      if(id===null){
        const started=await ctx.files.beginWrite(job.targetGrant,joinRel(job.targetPath,destRel),total)
        if(started?.ok) id=started.id
        if(!isLive()) return
        if(!id){set(job.id,{status:started?.error==='exists'?'conflict':'error',error:started?.error==='exists'?null:'copyFail'}); return}
      }
      set(job.id,{status:'sending',received,total})
      if(bytes.length){
        const step=await ctx.files.writeChunk(id,received,reply.data)
        if(!isLive()) return
        if(!step?.ok || step.received!==received+bytes.length) throw Error('Could not copy chunk')
      }
      received+=bytes.length
      set(job.id,{received,total})
    } while(received<total)
    committing=true
    set(job.id,{status:'finishing'})
    const result=await ctx.files.commitWrite(id)
    if(result?.ok) id=null
    if(!isLive()) return
    if(result?.ok) set(job.id,{status:'done',received,total})
    else set(job.id,{status:result?.error==='exists'?'conflict':'error',error:result?.error==='exists'?null:'copyFail'})
  } catch (error) {console.error('FileDeck local copy failed',error); if(isLive()) set(job.id,{status:'error',error:committing?'actionUnknown':'copyFail'})}
  finally {if(id) await ctx.files.abortWrite(id).catch(()=>{})}
}

async function serverCopyJob(ctx,job,set,isLive){
  const name=job.alternate||job.name
  const folder=joinRel(job.targetPath,job.into,parentPath(job.rel))
  const send=(op,fields)=>ctx.rest('/workspace-upload-chunk',{method:'POST',timeoutMs:8000,body:{
    root:job.targetRoot,scope:job.scopeTo,op,...fields,
  }})
  let staged=null,committing=false
  try {
    set(job.id,{status:'reading'})
    let received=0,total=null,version=''
    do {
      const query=new URLSearchParams({root:job.sourceRoot,path:job.sourcePath,scope:job.scopeFrom,offset:String(received),version})
      const reply=await ctx.rest(`/workspace-download?${query}`,{timeoutMs:8000})
      if(!isLive()) return
      const data=verifyChunk(reply,received,total,version,transferLimit)
      total=reply.size
      version=reply.version
      if(staged===null){
        const start=await send('begin',{folder,name,size:total})
        if(start?.ok) staged=start.id
        if(!isLive()) return
        if(!staged){set(job.id,{status:start?.error==='exists'?'conflict':'error',error:start?.error==='exists'?null:'copyFail'}); return}
      }
      set(job.id,{status:'sending',received,total})
      if(data.length){
        const step=await send('chunk',{id:staged,offset:received,data:reply.data})
        if(!isLive()) return
        if(!step?.ok || step.received!==received+data.length) throw Error('Chunk not confirmed')
      }
      received+=data.length
      set(job.id,{received,total})
    } while(received<total)
    committing=true
    set(job.id,{status:'finishing'})
    const result=await send('commit',{id:staged})
    if(result?.ok) staged=null
    if(!isLive()) return
    if(result?.ok) set(job.id,{status:'done',received,total})
    else set(job.id,{status:result?.error==='exists'?'conflict':'error',error:result?.error==='exists'?null:'copyFail'})
  } catch (error) {console.error('FileDeck server copy failed',error); if(isLive()) set(job.id,{status:'error',error:committing?'actionUnknown':'copyFail'})}
  finally {if(staged&&gatewayScope()===job.route) await send('abort',{id:staged}).catch(()=>{})}
}

function useServerFolder(ctx,route,enabled){
  const [catalog,setCatalog]=useState(null)
  const [current,setCurrent]=useState(null)
  const [notice,setNotice]=useState(null)
  const request=useRef(0)
  const catalogRef=useRef(null)
  catalogRef.current=catalog
  useEffect(()=>{
    let active=true
    request.current++
    setCatalog(null)
    setCurrent(null)
    setNotice(null)
    if(!enabled) return ()=>{active=false}
    if(JSON.parse(route)[2]!=='open'){setNotice('serverOffline'); return ()=>{active=false}}
    ctx.rest('/workspaces',{timeoutMs:8000}).then(result=>{
      if(!active||gatewayScope()!==route) return
      if(typeof result?.scope!=='string'||!Array.isArray(result.roots)){setNotice('serverOffline'); return}
      setCatalog(result)
      if(!result.roots.length) setNotice('serverEmpty')
    }).catch(()=>{if(active&&gatewayScope()===route) setNotice('serverOffline')})
    return ()=>{active=false; request.current++}
  },[ctx,enabled,route])
  async function visit(root,path){
    const catalog=catalogRef.current
    if(!catalog||gatewayScope()!==route||!root||!relative(path)) return
    const seq=++request.current
    setNotice(null)
    setCurrent({grant:root,path,entries:[],status:'loading',truncated:false})
    try {
      const query=new URLSearchParams({root:root.id,path,scope:catalog.scope})
      const response=await ctx.rest(`/workspace-entries?${query}`,{timeoutMs:8000})
      if(seq!==request.current||gatewayScope()!==route) return
      if(response.error==='scope'||response.error==='not-granted'){
        setCurrent(null); setCatalog(null); setNotice('serverChanged'); return
      }
      const entries=response.ok&&Array.isArray(response.entries)?response.entries.filter(e=>typeof e.name==='string' &&
        typeof e.isDirectory==='boolean' && relative(e.path) && parentPath(e.path)===path && e.path.split('/').at(-1)===e.name):[]
      setCurrent({grant:root,path,entries,status:response.ok?'ready':response.error==='not-found'?'missing':'failed',truncated:response.truncated===true})
    } catch {
      if(seq===request.current&&gatewayScope()===route){setCurrent(null); setCatalog(null); setNotice('serverOffline')}
    }
  }
  return {catalog,current,notice,visit}
}

// Select multiple rows with Ctrl/Command; dragging an unselected row copies only that row.
function FolderListing({side,current,server,readOnly,checked,onCheck,onCheckRange,selection,onVisit,onReload,onClose,onAction,onMenu,onDropAt,onDragPayload,onDragEnd,isInternalDrag,onDragFeedback}){
  const t=usePluginI18n(ID)
  const [filter,setFilter]=useState('')
  const [descending,setDescending]=useState(false)
  const [picked,setPicked]=useState(null)
  const [operation,setOperation]=useState(null)
  const [name,setName]=useState('')
  const [busy,setBusy]=useState(false)
  const [message,setMessage]=useState(null)
  const [receipt,setReceipt]=useState(null)
  const [needsRefresh,setNeedsRefresh]=useState(false)
  const [over,setOver]=useState(null)
  const anchor=useRef(null)
  const inFlight=useRef(false)
  const active=useRef(false)
  useEffect(()=>{active.current=true; return ()=>{active.current=false}},[])
  const clear=()=>{setPicked(null);setOperation(null);setMessage(null)}
  const heading=labelFor(side)
  const focus=useRef(null)
  const label=`${current.grant.name}${current.path?` / ${current.path.replaceAll('/',' / ')}`:''}`
  const visit=path=>{
    setFilter('')
    clear()
    void onVisit(path)
    // The listing is keyed by folder, so the heading is a fresh node after the
    // commit; focus it on the next frame instead of the node that is going away.
    const move=()=>document.getElementById(heading)?.focus({preventScroll:true})
    focus.current?.focus({preventScroll:true})
    requestAnimationFrame(move)
  }
  const rows=current.entries.filter(e=>e.name.toLowerCase().includes(filter.trim().toLowerCase()))
    .sort((a,b)=>Number(b.isDirectory)-Number(a.isDirectory) || (descending?-1:1)*a.name.localeCompare(b.name,undefined,{numeric:true}))
  const bar={...line,padding:'0.25rem 0.375rem'}
  const note=(key,role='status')=>jsx('p',{role,style:{margin:'0.25rem 0.5rem',color:secondary},children:t(key)})
  const selected=rows.find(e=>e.path===picked&&!e.isDirectory)
  const validName=relative(name)&&name.length>0&&name.length<=255&&!name.includes('/')&&name!==selected?.name&&!/[\x00-\x1f]/.test(name)
  const act=async (op,path,value)=>{
    if(inFlight.current || needsRefresh) return
    inFlight.current=true
    setBusy(true)
    setMessage(null)
    let result
    try {result=await onAction(op,path,value)} catch {result={ok:false,error:'unknown'}}
    inFlight.current=false
    if(!active.current) return
    setBusy(false)
    if(result?.ok) {
      if(op==='trash' && server && /^[a-f0-9]{32}$/.test(result.receipt)) setReceipt(result.receipt)
      if(op==='restore') setReceipt(null)
      clear(); void onReload(); focus.current?.focus({preventScroll:true})
    } else if(result?.error==='unknown') setNeedsRefresh(true)
    else setMessage(result?.error==='exists'?'actionExists':'actionFailed')
  }
  const dragOver=(event,into)=>{
    if(!isInternalDrag(event.dataTransfer)) return
    event.stopPropagation()
    setOver(onDragFeedback(event)?into:null)
  }
  const dropOn=(event,into)=>{
    if(!isInternalDrag(event.dataTransfer)) return
    event.preventDefault()
    event.stopPropagation()
    setOver(null)
    onDropAt(event,into)
  }
  const dragPaths=entry=>checked.includes(entry.path)?checked:[entry.path]
  // Ctrl/Cmd toggles one row, Shift extends from the anchor row, a plain click
  // clears the multi-selection and leaves the single-row action intact.
  const pickRow=(event,entry)=>{
    const order=rows.map(e=>e.path)
    const additive=Boolean(event.ctrlKey||event.metaKey)
    if(event.shiftKey){
      const end=order.indexOf(entry.path)
      const start=anchor.current?order.indexOf(anchor.current):-1
      if(end<0) return true
      if(start<0) onCheckRange([entry.path],additive)
      else {
        const from=Math.min(start,end),to=Math.max(start,end)
        onCheckRange(order.slice(from,to+1),additive)
      }
      anchor.current=entry.path
      return true
    }
    anchor.current=entry.path
    if(additive){onCheck(entry.path); return true}
    if(checked.length) onCheckRange([],false)
    return false
  }
  // The device/workspace chooser lives above the path. Inside the path,
  // ancestors may shrink but the current folder takes precedence.
  const parts=current.path?current.path.split('/'):[]
  const trail=[{name:current.grant.name,path:''},...parts.map((name,index)=>({name,path:parts.slice(0,index+1).join('/')}))]
  const separator={flex:'0 0 auto',color:secondary,'aria-hidden':true}
  return jsxs('section',{'aria-labelledby':heading,style:{display:'flex',flexDirection:'column',minHeight:0,minWidth:0,flex:1},children:[
    jsxs('header',{'data-filedeck-row':'path',style:{...bar,borderBottom:`1px solid ${stroke}`},children:[
      toolbarButton(t('up'),'arrow-up',()=>visit(parentPath(current.path)),busy||!current.path),
      jsx('nav',{id:heading,ref:focus,tabIndex:-1,'aria-label':`${t('breadcrumb')}: ${t(side)}`,title:label,
        'data-filedeck-trail':side,
        style:{display:'flex',alignItems:'center',gap:'0.125rem',flex:1,minWidth:0,justifyContent:'flex-end',overflow:'hidden'},
        children:trail.map((item,index)=>{
          const last=index===trail.length-1
          const itemStyle=last
            ?{flex:'0 0 auto',maxWidth:'100%',paddingInline:'0.25rem',fontWeight:600,...ellipsis}
            :{flex:'0 1 auto',minWidth:0,paddingInline:'0.25rem'}
          const part=last
              ?jsx('span',{title:item.name,'aria-current':'page','data-filedeck-current':side,style:itemStyle,children:item.name},`trail-${item.path}`)
              :jsx(Button,{type:'button',size:'sm',variant:'ghost',disabled:busy,title:item.name,onClick:()=>visit(item.path),style:itemStyle,
                children:jsx('span',{style:ellipsis,children:item.name})},`trail-${item.path}`)
          return [index>0&&jsx('span',{style:separator,children:'›'},`separator-${item.path}`),part]
        })}),
      readOnly&&jsx('span',{'data-filedeck-readonly':side,role:'img',title:t('readOnly'),'aria-label':t('readOnly'),
        style:{flex:'0 0 auto',color:secondary},children:icon('lock')}),
    ]}),
    jsxs('div',{'data-filedeck-row':'filter',style:{...bar,gap:'0.125rem',flexShrink:0},children:[
      jsx(Input,{disabled:busy||current.status!=='ready',value:filter,onChange:e=>{setFilter(e.target.value);clear()},'aria-label':t('filter'),placeholder:t('filter'),style:{minWidth:0,flex:1}}),
      toolbarButton(t(descending?'descending':'ascending'),descending?'arrow-down':'arrow-up',()=>setDescending(v=>!v),current.status!=='ready'),
      toolbarButton(t('refresh'),'refresh',()=>{clear();setNeedsRefresh(false);void onReload()},busy||current.status==='loading'),
      !server&&toolbarButton(t('revoke'),'unlink',onClose,busy),
    ]}),
    current.status==='ready'?jsxs('div',{style:{display:'flex',flexDirection:'column',minHeight:0,flex:1},children:[
      rows.length?jsx('ul',{'aria-labelledby':heading,
        onDragEnter:event=>dragOver(event,''),onDragOver:event=>dragOver(event,''),onDragLeave:()=>setOver(null),onDrop:event=>dropOn(event,''),
        style:{padding:'0.25rem',margin:0,listStyle:'none',overflowY:'auto',minHeight:0,flex:1,
          outline:over===''?'1px dashed var(--ui-stroke-secondary)':'none',outlineOffset:'-1px'},
        children:rows.map(e=>jsx('li',{
          draggable:!busy,'data-filedeck-entry':e.path,
          onDragStart:event=>{
            const paths=dragPaths(e)
            onDragPayload(side,paths)
            event.dataTransfer.setData(DRAG_TYPE,JSON.stringify({side,paths}))
            event.dataTransfer.setData('text/plain',e.name)
            event.dataTransfer.effectAllowed='copy'
          },
          onDragEnd:onDragEnd,
          onContextMenu:event=>{event.preventDefault();event.stopPropagation();onMenu(event,dragPaths(e))},
          onDragEnter:e.isDirectory?event=>dragOver(event,e.path):undefined,
          onDragOver:e.isDirectory?event=>dragOver(event,e.path):undefined,
          onDrop:e.isDirectory?event=>dropOn(event,e.path):undefined,
          style:{...line,gap:'0.25rem',padding:'0 0.125rem',borderRadius:'0.25rem',
            background:over===e.path||checked.includes(e.path)?'var(--ui-selection-background)':'transparent'},
          children:[
            e.isDirectory?jsxs(Button,{
              type:'button',variant:'ghost',disabled:busy,'aria-pressed':checked.includes(e.path),onClick:event=>{if(!pickRow(event,e)) visit(e.path)},title:e.name,
              style:{...line,justifyContent:'flex-start',flex:1,minWidth:0,paddingInline:'0.375rem'},
              children:[icon('folder'),jsx('span',{style:ellipsis,children:e.name})],
            }):jsxs(Button,{type:'button',variant:'ghost',disabled:busy,'aria-pressed':checked.includes(e.path)||picked===e.path,title:e.name,
              onClick:event=>{if(pickRow(event,e)) return;setPicked(picked===e.path?null:e.path);setOperation(null);setMessage(null)},
              style:{...line,justifyContent:'flex-start',flex:1,minWidth:0,paddingInline:'0.375rem'},
              children:[icon('file'),jsx('span',{style:ellipsis,children:e.name})],
            }),
          ],
        },e.path)),
      }):jsx('div',{style:{flex:1},children:note(filter.trim()?'none':'empty')}),
      current.truncated && note('truncated'),
      onAction && receipt && !operation && jsx('div',{style:bar,children:
        toolbarButton(t('undo'),'discard',()=>act('restore','',receipt),busy||needsRefresh),
      }),
      onAction && !needsRefresh && selected && !operation && jsxs('div',{style:{...bar,flexWrap:'wrap'},children:[
        server && jsx(Button,{type:'button',size:'sm',onClick:()=>{setName(selected.name);setOperation('rename')},children:t('rename')}),
        jsx(Button,{type:'button',size:'sm',onClick:()=>setOperation('trash'),children:t('trash')}),
      ]}),
      onAction && !needsRefresh && selected && operation && jsxs('form',{onSubmit:e=>{
        e.preventDefault()
        if(operation!=='rename'||validName) void act(operation,selected.path,name)
      },style:{...bar,flexWrap:'wrap'},children:[
        operation==='rename'?jsx(Input,{disabled:busy,autoFocus:true,value:name,maxLength:255,onChange:e=>setName(e.target.value),'aria-label':t('newName')}):
          jsx('span',{style:{width:'100%'},children:t(server?'serverTrashConfirm':'trashConfirm',selected.name)}),
        jsx(Button,{type:'submit',size:'sm',disabled:busy||operation==='rename'&&!validName,children:t('confirm')}),
        jsx(Button,{type:'button',size:'sm',disabled:busy,onClick:()=>{setOperation(null);setMessage(null)},children:t('cancel')}),
      ]}),
      (needsRefresh || message) && note(needsRefresh?'actionUnknown':message,'alert'),
      selection&&jsx('div',{'data-filedeck-selection':side,role:'status','aria-live':'polite',
        title:selection.blocked?t(selection.blocked):`${t('copyTo',selection.dest)} · ${t('keyboardCopy')}`,
        style:{...bar,borderTop:`1px solid ${stroke}`,flexShrink:0,fontSize:'0.75rem',color:selection.blocked?secondary:'var(--ui-text-primary)'},
        children:jsx('span',{style:{minWidth:0,overflowWrap:'anywhere',maxHeight:'5lh',overflowY:'auto'},children:selection.blocked?
          `${t('selected',selection.count)} · ${t(selection.blocked)}`:
          `${t('selected',selection.count)} · ${t('copyTo',selection.dest)}`})}),
    ]}):note(current.status,current.status==='loading'?'status':'alert'),
  ]})
}

function Explorer({side,hidden,serverMode,state,display,current,model,local,readOnly,compact,checked,onCheck,onCheckRange,selection,onKeyCopy,onMenu,onDropAt,onDragPayload,onDragEnd,isInternalDrag,onDragFeedback,onVisit,onReload,onClose,onChoose,onServerMode,onAction,onServerSelect,onPasteFiles,dropZone,viewToggle}){
  const t=usePluginI18n(ID)
  const handleDrop=event=>{
    if(!event.dataTransfer) return
    onDropAt(event,'')
  }
  const handlePaste=event=>{
    const files=[...(event.clipboardData?.files??[])]
    if(files.length&&serverMode){event.preventDefault();onPasteFiles(files,'')}
  }
  const listing=current?jsx(FolderListing,{side,current,server:serverMode,readOnly,checked,onCheck,onCheckRange,selection,onVisit,onReload,onClose,onAction,onMenu,onDropAt,onDragPayload,onDragEnd,isInternalDrag,onDragFeedback},JSON.stringify([current.grant.id,current.path])):null
  const roots=state.catalog?.roots??[]
  const message=serverMode?(state.notice??(!state.catalog?'loading':null)):local.notice[side]
  const deviceLabel=serverMode?display:t('deviceLocal')
  const device=serverMode&&roots.length?jsx('select',{
    'data-filedeck-device':side,'aria-label':`${t('serverRoot')}: ${t(side)}`,title:display,value:current?.grant.id??'',
    style:{flex:1,minWidth:0,height:'1.5rem',paddingInline:'0.25rem',font:'inherit',color:'var(--ui-text-primary)',background:'var(--ui-editor-surface-background)',border:`1px solid ${stroke}`,borderRadius:'0.25rem'},
    onChange:e=>onServerSelect(roots.find(r=>r.id===e.target.value)),
    children:[jsx('option',{value:'',disabled:true,children:t('serverRoot')},'prompt'),...roots.map(r=>jsx('option',{value:r.id,children:r.name},r.id))],
  }):jsx('span',{'data-filedeck-device':side,title:deviceLabel,style:{...ellipsis,flex:1,color:secondary},children:!serverMode&&compact?t('deviceShort'):deviceLabel})
  return jsxs('div',{id:regionFor(side),hidden,'data-filedeck-dropzone':dropZone?'':undefined,
    onDragEnter:onDragFeedback,onDragOver:onDragFeedback,onDrop:handleDrop,onPaste:handlePaste,
    onKeyDown:event=>{if((event.ctrlKey||event.metaKey)&&event.key==='Enter'){event.preventDefault();onKeyCopy()}},
    style:{display:hidden?'none':'flex',flexDirection:'column',flex:'1 1 11rem',minWidth:0,minHeight:0,overflow:'auto',border:`1px solid ${stroke}`,borderRadius:'0.375rem'},
    children:[
      jsxs('div',{'data-filedeck-row':'device',style:{...line,padding:'0.25rem 0.375rem',flexShrink:0},children:[
        serverMode&&jsx('span',{title:display,style:{flex:'0 0 auto',display:'flex'},children:icon('server')}),
        device,
        !serverMode&&toolbarButton(`${t('choose')}: ${t(side)}`,'folder-opened',onChoose,local.picking),
        serverMode?toolbarButton(t('serverBack'),'device-desktop',onClose):
          toolbarButton(`${t('serverChoose')}: ${t(side)}`,'server',()=>onServerMode(true)),
        viewToggle,
      ]}),
      listing??(!serverMode?jsx(DemoExplorer,{model,side}):null),
      message&&jsx('p',{role:serverMode?'status':'alert',style:{color:secondary,margin:'0.25rem 0.5rem'},children:t(message)}),
    ],
  })
}

function FileDeck({ model, navigation, ctx }) {
  const t = usePluginI18n(ID)
  const { dual } = useValue(model)
  const label = t(dual ? 'hide' : 'show')
  const local = useValue(navigation.local)
  const [serverModes,setServerModes]=useState({})
  const [picked,setPicked]=useState({source:{key:null,paths:[]},target:{key:null,paths:[]}})
  const [menu,setMenu]=useState(null)
  const [notice,setNotice]=useState(null)
  const [preparing,setPreparing]=useState(false)
  const [compact,setCompact]=useState(false)
  const [compactSide,setCompactSide]=useState('source')
  const paneRef=useRef(null)
  const singleView=dual&&compact
  const switchTo=other(compactSide)
  const menuRef=useRef(null)
  const dragRef=useRef(null)
  const seq=useRef(0)
  const alive=useRef(false)
  useEffect(()=>{alive.current=true; return ()=>{alive.current=false}},[])
  useEffect(()=>{
    const observer=new ResizeObserver(([entry])=>{
      const {width}=entry.contentRect
      if(width>0) setCompact(width<COMPACT_WIDTH)
    })
    observer.observe(paneRef.current)
    return ()=>observer.disconnect()
  },[])
  useEffect(()=>{if(compact) setMenu(null)},[compact])
  useEffect(()=>{if(!singleView) setNotice(value=>value==='compactHint'?null:value)},[singleView])
  useValue(host.state.connectionId)
  useValue(host.state.profile)
  useValue(host.state.gateway)
  const route=gatewayScope()
  const sSource=useServerFolder(ctx,route,Boolean(serverModes.source))
  const sTarget=useServerFolder(ctx,route,Boolean(serverModes.target))
  const serverStates={source:sSource,target:sTarget}
  const queue=useTransferQueue(alive)
  useEffect(()=>{
    if(!menu) return
    const close=e=>{if(e.key==='Escape') setMenu(null)}
    const outside=e=>{if(!menuRef.current?.contains(e.target)) setMenu(null)}
    window.addEventListener('keydown',close)
    window.addEventListener('mousedown',outside)
    return ()=>{window.removeEventListener('keydown',close);window.removeEventListener('mousedown',outside)}
  },[menu])
  const sideLoc=side=>{
    if(serverModes[side]){
      const state=serverStates[side]
      if(!state.current) return null
      return {kind:'server',grant:state.current.grant,root:state.current.grant,path:state.current.path,status:state.current.status,entries:state.current.entries,catalog:state.catalog,notice:state.notice}
    }
    const row=local[side]
    if(!row) return null
    return {kind:'local',grant:row.grant,path:row.path,status:row.status,entries:row.entries,row}
  }
  const locRef=useRef(sideLoc)
  locRef.current=sideLoc
  const serverRef=useRef(serverStates)
  serverRef.current=serverStates
  const locKey=row=>JSON.stringify([row.grant?.id??row.root?.id,row.path])
  const checkedFor=side=>{
    const row=sideLoc(side)
    const state=picked[side]
    return row&&state.key===locKey(row)?state.paths:[]
  }
  const check=(side,path)=>{
    const row=sideLoc(side)
    if(!row) return
    const key=locKey(row)
    setPicked(prev=>{
      const cur=prev[side].key===key?prev[side].paths:[]
      return {...prev,[side]:{key,paths:cur.includes(path)?cur.filter(p=>p!==path):[...cur,path]}}
    })
  }
  const clearSide=side=>setPicked(prev=>({...prev,[side]:{key:null,paths:[]}}))
  const checkRange=(side,paths,additive)=>{
    const row=sideLoc(side)
    if(!row) return
    const key=locKey(row)
    setPicked(prev=>{
      const cur=prev[side].key===key?prev[side].paths:[]
      const next=[...new Set(additive?[...cur,...paths]:paths)]
      return {...prev,[side]:{key,paths:next}}
    })
  }
  const serverLabel=()=>{
    const [connection,profile]=JSON.parse(route)
    return `${t('server')} · ${profile||'default'}${connection&&connection!=='local'?` · ${connection}`:''}`
  }

  const readOnlyFor=side=>{
    const row=sideLoc(side)
    return Boolean(row&&row.kind==='server'&&row.root.writable!==true)
  }
  const targetName=side=>{
    const row=sideLoc(other(side))
    return row?[row.kind==='server'?row.root.name:row.grant.name,row.path].filter(Boolean).join(' / '):null
  }
  const menuLabel=side=>targetName(side)??t('copyUnavailable')
  const openMenu=(side,event,paths)=>{
    event.preventDefault()
    if(compact) {if(dual) setNotice('compactHint'); return}
    setMenu({side,paths,x:event.clientX,y:event.clientY})
  }
  const refresh=side=>{
    const row=locRef.current(side)
    if(!row) return
    if(row.kind==='server') void serverRef.current[side].visit(row.root,row.path)
    else void navigation.navigate(side,row.path)
  }
  const targetOk=job=>{
    const row=locRef.current(job.side)
    if(!row) return false
    return job.direction==='up'||job.direction==='server'
      ? row.kind==='server'&&row.root.id===job.targetRoot&&row.path===job.targetPath
      : row.kind==='local'&&row.grant.id===job.targetGrant&&row.path===job.targetPath
  }
  const runJob=async (job,set,live)=>{
    const isLive=()=>{
      const ok=live()&&gatewayScope()===job.route&&targetOk(job)
      if(!ok) console.error('FileDeck transfer invalidated',job.side,job.direction,job.targetRoot,job.targetPath)
      return ok
    }
    try {
      if(job.direction==='up') await uploadJob(ctx,job,set,isLive)
      else if(job.direction==='local') await localCopyJob(ctx,job,set,isLive)
      else if(job.direction==='server') await serverCopyJob(ctx,job,set,isLive)
      else await downloadJob(ctx,job,set,isLive)
    } finally {
      if(job.status==='done') refresh(job.side)
    }
  }
  const prepare=(from,to,into,specs,dirs)=>{
    const rels=specs.map(spec=>joinRel(into,spec.rel))
    const dirRels=dirs.map(dir=>joinRel(into,dir))
    if(to.kind==='server') return prepareServerDirs(ctx,{grant:to.root},to.catalog,rels,{dirs:dirRels,live:()=>alive.current&&gatewayScope()===route})
    return prepareLocalDirs(ctx,to.grant.id,[...rels,...dirRels])
  }
  const copyBlocked=(side,paths)=>{
    if(!paths.length) return 'copyUnavailable'
    const from=sideLoc(side),to=sideLoc(other(side))
    if(!from||!to||from.status!=='ready'||to.status!=='ready') return 'copyUnavailable'
    if(compact) return 'compactHint'
    if(other(side)==='target'&&!model.get().dual) return 'copyUnavailable'
    if(to.kind==='server'&&to.root.writable!==true) return 'targetReadOnly'
    if(to.kind==='server'&&to.catalog?.chunkTransfer!==true) return 'copyUnsupported'
    if(from.kind==='server'&&!from.catalog) return 'copyUnsupported'
    if(to.kind==='local'&&(typeof ctx.files?.beginWrite!=='function'||typeof ctx.files?.writeChunk!=='function'||typeof ctx.files?.commitWrite!=='function')) return 'copyUnsupported'
    if(from.kind==='local'&&typeof ctx.files?.readChunk!=='function') return 'copyUnsupported'
    return null
  }
  const selectionFor=side=>{
    const paths=checkedFor(side)
    if(!paths.length) return null
    return {count:paths.length,dest:targetName(side),blocked:copyBlocked(side,paths)}
  }
  const copyChecked=side=>{
    const paths=checkedFor(side)
    if(paths.length) void copy(side,paths,'')
  }
  const copy=async (side,paths,into='')=>{
    if(preparing||!paths.length) return
    if(gatewayScope()!==route) return
    const blocked=copyBlocked(side,paths)
    if(blocked){setNotice(blocked); return}
    const from=sideLoc(side),to=sideLoc(other(side))
    const entries=from.entries.filter(e=>paths.includes(e.path))
    if(!entries.length) return
    clearSide(side)
    setPreparing(true)
    setNotice(null)
    try {
      const specs=[],dirs=[]
      for(const entry of entries){
        if(entry.isDirectory){
          const out=[]
          if(from.kind==='local') await walkLocal(ctx,from,entry.path,entry.name,out,dirs)
          else await walkServer(ctx,from.root,from.catalog.scope,entry.path,entry.name,out,dirs)
          for(const item of out) specs.push({name:item.name,rel:item.rel,sourcePath:item.sourcePath})
        } else specs.push({name:entry.name,rel:entry.name,sourcePath:entry.path})
      }
      if(!specs.length&&!dirs.length) return
      await prepare(from,to,into,specs,dirs)
      if(!alive.current) return
      const base={
        into,route,side:other(side),direction:to.kind==='server'?(from.kind==='server'?'server':'up'):from.kind==='server'?'down':'local',
        targetPath:to.path,
        targetRoot:to.kind==='server'?to.root.id:null,
        targetGrant:to.kind==='local'?to.grant.id:null,
        scopeTo:to.kind==='server'?to.catalog.scope:null,
        sourceGrant:from.kind==='local'?from.grant.id:null,
        sourceRoot:from.kind==='server'?from.root.id:null,
        scopeFrom:from.kind==='server'?from.catalog.scope:null,
      }
      queue.run(specs.map(spec=>({...base,...spec,key:`c:${side}:${joinRel(into,spec.rel)}:${++seq.current}`})),runJob)
      if(!specs.length&&dirs.length&&gatewayScope()===route&&targetOk(base)) refresh(base.side)
    } catch {if(alive.current) setNotice('prepareFail')}
    finally {if(alive.current) setPreparing(false)}
  }
  const enqueueFiles=(side,items,into)=>{
    const to=sideLoc(side)
    if(!to||to.kind!=='server'||to.status!=='ready'||to.root.writable!==true||to.catalog?.chunkTransfer!==true){
      setNotice(to?'targetReadOnly':'dropUnavailable'); return
    }
    const base={
      into,route,side,direction:'up',targetPath:to.path,targetRoot:to.root.id,targetGrant:null,scopeTo:to.catalog.scope,
      sourceGrant:null,sourceRoot:null,scopeFrom:null,
    }
    queue.run(items.map(item=>({...base,name:item.name,rel:item.rel,sourcePath:null,file:item.file,
      key:`x:${side}:${joinRel(into,item.rel)}:${++seq.current}`})),runJob)
  }
  const externalDrop=async (side,data,into)=>{
    const to=sideLoc(side)
    if(!to||to.kind!=='server'||to.status!=='ready'){setNotice('dropUnavailable'); return}
    if(to.root.writable!==true||to.catalog?.chunkTransfer!==true){setNotice('targetReadOnly'); return}
    const roots=[...data.items].filter(item=>item.kind==='file').map(item=>({entry:item.webkitGetAsEntry?.(),file:item.getAsFile()}))
    if(!roots.some(root=>root.entry?.isDirectory)){
      enqueueFiles(side,[...data.files].map(file=>({name:file.name,rel:file.name,file})),into)
      return
    }
    if(preparing) return
    const live=()=>alive.current&&gatewayScope()===route
    setPreparing(true)
    setNotice(null)
    try {
      const {files,dirs}=await readDroppedTree(roots,live)
      if(!live()) return
      await prepareServerDirs(ctx,{grant:to.root},to.catalog,[],{dirs:dirs.map(dir=>joinRel(into,dir)),live})
      if(!live()) return
      enqueueFiles(side,files.map(file=>({...file,rel:joinRel(into,file.rel)})),into)
      if(dirs.length) refresh(side)
    } catch {if(live()) setNotice('dropFolderFail')}
    finally {if(alive.current) setPreparing(false)}
  }
  // Browsers protect the payload until drop and may omit the custom MIME in
  // flight. Use the same in-window fallback both for feedback and for routing.
  const isInternalDrag=data=>Boolean(data?.types?.includes(DRAG_TYPE)||(dragRef.current&&!data?.types?.includes('Files')))
  const dragFeedback=(side,event)=>{
    const data=event.dataTransfer
    if(!data) return false
    const payload=dragRef.current
    const row=sideLoc(side)
    const internal=isInternalDrag(data)
    const external=!internal&&data.types?.includes('Files')
    if(!internal&&!external) return false
    event.stopPropagation()
    const allowed=!preparing&&gatewayScope()===route&&(internal
      ? payload&&other(payload.side)===side&&!copyBlocked(payload.side,payload.paths)
      : row?.kind==='server'&&row.status==='ready'&&row.root.writable===true&&row.catalog?.chunkTransfer===true)
    data.dropEffect=allowed?'copy':'none'
    if(allowed) event.preventDefault()
    return Boolean(allowed)
  }
  const dropAt=(side,event,into)=>{
    const data=event.dataTransfer
    const raw=data?.getData?.(DRAG_TYPE)
    if(isInternalDrag(data)){
      event.preventDefault()
      let payload=dragRef.current
      if(raw){try {payload=JSON.parse(raw)} catch {}}
      dragRef.current=null
      if(!payload||payload.side===side||!Array.isArray(payload.paths)) return
      void copy(payload.side,payload.paths.map(String),into)
      return
    }
    if(data?.types?.includes('Files')){
      const row=sideLoc(side)
      if(!row||row.kind!=='server') return
      event.preventDefault()
      void externalDrop(side,data,into)
    }
  }

  const actServer=async (side,op,path,name)=>{
    const row=sideLoc(side)
    if(!row||row.kind!=='server'||!row.catalog||row.root.writable!==true||gatewayScope()!==route) return {ok:false,error:'not-granted'}
    const body={root:row.root.id,scope:row.catalog.scope}
    if(op==='restore') return ctx.rest('/workspace-restore',{method:'POST',body:{...body,receipt:name},timeoutMs:8000})
    if(!row.entries.some(entry=>entry.path===path&&!entry.isDirectory)) return {ok:false,error:'not-granted'}
    return ctx.rest(op==='rename'?'/workspace-rename':'/workspace-trash',{
      method:'POST',body:op==='rename'?{...body,path,name}:{...body,path},timeoutMs:8000,
    })
  }
  const activeJobs=queue.jobs.some(job=>queue.isActive(job))
  const visibleJobs=queue.jobs
  const toggleSide=singleView?compactSide:dual?'target':'source'
  const viewToggle=jsx(Tip,{label,children:jsx(Button,{
    type:'button',size:'icon',variant:'ghost','aria-label':label,'data-filedeck-view-toggle':'',
    'aria-controls':compact?`${ID}-compact-switch`:regionFor('target'),'aria-expanded':dual,
    onClick:event=>{
      const restoreFocus=document.activeElement===event.currentTarget
      const state=model.get()
      setCompactSide('source')
      model.set({...state,dual:!state.dual})
      navigation.persist()
      if(restoreFocus) requestAnimationFrame(()=>paneRef.current?.querySelector('[data-filedeck-view-toggle]')?.focus())
    },
    style:compact?{flex:'0 0 auto',width:'1.75rem',minWidth:0}:{flex:'0 0 auto'},
    children:icon(dual?'chevron-left':'chevron-right'),
  })})
  return jsxs('section', {
    'aria-label': 'FileDeck für Hermes',
    ref: paneRef,
    style: { minWidth: 0, minHeight: 0, height: '100%', display: 'flex', flexDirection: 'column', fontSize: '0.8125rem' },
    children: [
      compact&&jsxs('div',{
        style:{...line,paddingInline:'0.125rem'},
        children:[jsx(Tip,{label:t('dockHint'),children:jsx('span',{
          'data-filedeck-dock-hint':'',tabIndex:0,role:'img','aria-label':t('dockHint'),
          style:{...line,justifyContent:'center',flex:'1 0 1rem',minHeight:'1.5rem',color:secondary,cursor:'context-menu'},
          children:icon('layout'),
        })}),
        jsx('div',{id:`${ID}-compact-switch`,hidden:!singleView,style:{display:singleView?'flex':'none',minWidth:0,flex:4},children:
        singleView&&jsx(Tip,{label:`${t('switchView',t(switchTo))}. ${t('compactHint')}`,children:jsx(Button,{
        type:'button',size:'sm',variant:'ghost','data-filedeck-view-switch':'',
        'aria-label':t('switchView',t(switchTo)),'aria-description':t('compactHint'),'aria-controls':regionFor(switchTo),
        onClick:()=>setCompactSide(switchTo),style:{flex:1,minWidth:0,paddingInline:'0.125rem'},
        children:jsx('span',{style:ellipsis,children:t(compactSide)}),
      })})})],
      }),
      jsxs('div', {
        style: { display: 'flex', flexWrap: 'wrap', alignContent: 'stretch', gap: '0.5rem', overflow: 'hidden', minHeight: 0, minWidth: 0, flex: 1, padding: compact ? '0.125rem 0.125rem 0.25rem' : '0.25rem 0.5rem 0.5rem' },
        children: sides.map(side=>{
          const row=sideLoc(side)
          const serverMode=Boolean(serverModes[side])
          const state=serverStates[side]
          const checked=checkedFor(side)
          return jsx(Explorer,{
            side,hidden:singleView ? side!==compactSide : side==='target'&&!dual,serverMode,state,
            display:serverLabel(),current:row,model,local,checked,
            readOnly:readOnlyFor(side),compact,
            viewToggle:side===toggleSide?viewToggle:null,
            onCheck:path=>check(side,path),
            onCheckRange:(paths,additive)=>checkRange(side,paths,additive),
            selection:selectionFor(side),
            onKeyCopy:()=>copyChecked(side),
            onMenu:(event,paths)=>openMenu(side,event,paths),
            onDropAt:(event,into)=>dropAt(side,event,into),
            isInternalDrag,onDragFeedback:event=>dragFeedback(side,event),
            onDragPayload:(from,paths)=>{dragRef.current={side:from,paths}},
            onDragEnd:()=>{dragRef.current=null},
            onVisit:path=>{if(row){clearSide(side);serverMode?void state.visit(row.root,path):navigation.navigate(side,path)}},
            onReload:()=>row?serverMode?void state.visit(row.root,row.path):navigation.navigate(side,row.path):undefined,
            onClose:()=>{clearSide(side);serverMode?setServerModes(modes=>({...modes,[side]:false})):navigation.revoke(side)},
            onChoose:()=>{clearSide(side);navigation.choose(side)},
            onServerMode:value=>{clearSide(side);setServerModes(modes=>({...modes,[side]:value}))},
            onAction:serverMode?(row&&row.root.writable===true?(op,path,name)=>actServer(side,op,path,name):null):
              (row&&typeof ctx.files?.trash==='function'?(_op,path)=>navigation.trash(side,row.row,path):null),
            onServerSelect:root=>{clearSide(side);void state.visit(root,'')},
            onPasteFiles:(files,into)=>enqueueFiles(side,files.map(file=>({name:file.name,rel:file.name,file})),into),
            dropZone:serverMode&&row&&row.status==='ready'&&row.root.writable===true,
          },side)
        }),
      }),
      (preparing||notice||visibleJobs.length>0)&&jsxs('div',{'data-filedeck-transfer-status':'',style:{display:'flex',flexDirection:'column',gap:'0.25rem',padding:'0 0.5rem 0.5rem',maxHeight:'40%',overflowY:'auto'},children:[
        (preparing||notice)&&jsxs('div',{style:line,children:[jsx('span',{role:notice?'alert':'status',style:{flex:1,color:notice?'var(--ui-text-primary)':secondary},children:t(preparing?'preparing':notice)}),notice&&!preparing&&toolbarButton(t('dismissQueue'),'close',()=>setNotice(null))]}),
        visibleJobs.length>0&&jsxs('div',{style:{display:'flex',flexDirection:'column',gap:'0.125rem',borderTop:`1px solid ${stroke}`,paddingTop:'0.25rem'},children:[
          visibleJobs.map(job=>jsx(JobRow,{job,t,onCancel:queue.cancelJob,onRetry:queue.retry,onAlternate:queue.setAlternate,onSkip:queue.skip},job.id)),
          jsxs('div',{style:line,children:[
            activeJobs&&jsx(Button,{type:'button',size:'sm',onClick:queue.cancelAll,children:t('cancelAll')}),
            !activeJobs&&jsx(Button,{type:'button',size:'sm',onClick:queue.clear,children:t('dismissQueue')}),
          ]}),
        ]}),
      ]}),
      menu&&!compact&&jsxs('div',{ref:menuRef,role:'menu',style:{
        position:'fixed',left:Math.min(menu.x,Math.max(0,(typeof innerWidth==='number'?innerWidth:1200)-240)),top:Math.min(menu.y,Math.max(0,(typeof innerHeight==='number'?innerHeight:800)-80)),
        zIndex:70,display:'flex',flexDirection:'column',minWidth:'10rem',padding:'0.125rem',borderRadius:'0.25rem',
        border:`1px solid ${stroke}`,background:'var(--ui-editor-surface-background)',boxShadow:'0 4px 12px rgba(0,0,0,0.35)',
      },children:[
        jsx('button',{type:'button',role:'menuitem','data-filedeck-copy':menu.side,
          onMouseDown:event=>event.stopPropagation(),
          onClick:()=>{const current=menu;setMenu(null);void copy(current.side,current.paths,'')},
          style:{...line,justifyContent:'flex-start',width:'100%',padding:'0.25rem 0.5rem',background:'transparent',border:0,
            color:'var(--ui-text-primary)',cursor:'pointer',textAlign:'left'},
          children:t('copyTo',menuLabel(menu.side)),
        }),
      ]}),
    ],
  })
}

export default {
  id: ID,
  name: 'FileDeck für Hermes',
  register(ctx) {
    const saved = ctx.storage.get(storageKey,null)
    const model = atom({ dual: saved?.dual===true, source: 'Projekte', target: 'Archiv' })
    const navigation = createLocalNavigation(ctx,model,saved)
    ctx.i18n.register(text)
    ctx.register({
      id: 'pane', area: 'panes', title: 'FileDeck',
      data: { placement: 'right', dockEdge: 'right', dock: { pane: 'workspace', pos: 'right' }, collapsible: true, keepTabWhenAlone: true },
      render: () => jsx(FileDeck, { model, navigation, ctx }),
    })
    void navigation.restore()
  },
}