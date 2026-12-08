// FileDeck für Hermes — scoped local and server workspace views.
import { atom, Button, Codicon, host, Input, Tip, usePluginI18n, useValue } from '@hermes/plugin-sdk'
import { useEffect, useRef, useState } from 'react'
import { jsx, jsxs } from 'react/jsx-runtime'

const ID = 'hermes-filedeck'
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
    local: 'Dieses Gerät · nur lesend', localFiles: 'Lokale Ordner · nur lesend', choose: 'Lokalen Ordner wählen', sampleFolder: 'Beispielordner',
    refresh: 'Ordner neu laden', revoke: 'Ordnerfreigabe entziehen', loading: 'Ordner wird geladen …',
    unavailable: 'Dieser Hermes-Build stellt keinen lokalen Ordnerzugriff bereit.',
    denied: 'Die Ordnerfreigabe fehlt oder wurde entzogen.', failed: 'Der Ordner konnte nicht geladen werden.',
    protected: 'Hermes erlaubt die Freigabe dieses Ordners nicht.', missing: 'Der Ordner existiert nicht mehr.',
    truncated: 'Hermes hat nur einen Teil der Einträge geliefert.', filter: 'Einträge filtern', none: 'Keine passenden Einträge.',
    ascending: 'Name aufsteigend', descending: 'Name absteigend',
    server: 'Server · nur lesend', serverFiles: 'Ordneransichten · nur lesend', serverChoose: 'Serverordner wählen',
    serverRoot: 'Server-Arbeitsbereich', serverBack: 'Serveransicht schließen', serverOffline: 'Serveransicht nicht verfügbar.',
    serverEmpty: 'Auf diesem Server sind keine Arbeitsbereiche freigegeben.', serverChanged: 'Verbindung oder Freigabe geändert. Öffne die Serveransicht erneut.',
    localActions: 'Dieses Gerät · Papierkorb verfügbar', serverActions: 'Server · Dateiaktionen erlaubt', actions: 'Ordneransichten',
    rename: 'Umbenennen', trash: 'In den Papierkorb', undo: 'Letzten Papierkorbvorgang rückgängig machen', cancel: 'Abbrechen', confirm: 'Bestätigen', newName: 'Neuer Dateiname',
    trashConfirm: name => `„${name}“ in den Papierkorb verschieben?`, serverTrashConfirm: name => `„${name}“ in den Server-Papierkorb verschieben? Wiederherstellung durch die Serververwaltung.`,
    actionExists: 'Dieser Name ist bereits belegt.', actionFailed: 'Dateiaktion nicht möglich.', actionUnknown: 'Ergebnis unbekannt. Lade den Ordner neu, bevor du es erneut versuchst.',
    uploadPick: 'Datei aus der lokalen Ansicht wählen', upload: 'Zum Server kopieren (bis 16 MiB)', uploadRead: 'Lokale Datei wird gelesen …', uploadSend: 'Datei wird gesendet …', uploadDone: 'Datei kopiert.', uploadFail: 'Upload fehlgeschlagen oder Datei zu groß.',
    download: 'Download vorbereiten (bis 16 MiB)', saveDownload: 'Download speichern', downloadFail: 'Download fehlt, ist zu groß oder hat sich geändert. Erneut versuchen.', downloadProgress: (done,total) => `${done} von ${total} Bytes empfangen`,
    streamUpload: 'Zum Server übertragen', streamDownload: 'In lokalen Ordner übertragen', streamProgress: (done,total) => `${done} von ${total} Bytes übertragen`, cancelled: 'Übertragung abgebrochen.', streamFinish: 'Datei wird abgeschlossen …', alternateName: 'Anderer Zielname', destinationPath: path => `Ziel: ${path}`,
    multiPick: 'Mehrere Dateien oder Ordner wählen', multiPickServer: 'Mehrere Server-Dateien oder Ordner wählen', transferSelection: 'Auswahl übertragen', preparing: 'Zielordner wird vorbereitet …', prepareFail: 'Ordner konnte nicht vorbereitet werden.', queueDone: (done,total) => `${done} von ${total} Dateien`, retry: 'Erneut versuchen', cancelAll: 'Alle abbrechen', dismissQueue: 'Warteschlange ausblenden', dropHint: 'Dateien hierher ziehen oder einfügen — sie werden in den Server-Ordner übertragen.', dropUnavailable: 'Kein Server-Ziel bereit. Öffne zuerst einen Server-Ordner.',
    dropTreeHint: 'Dateien oder Ordner hierher ziehen. Dateien kannst du auch einfügen.', dropFoldersDone: 'Ordner angelegt.', dropFolderFail: 'Ordner konnte nicht übernommen werden. Prüfe Lesbarkeit, Größe und Struktur (max. 500 Einträge, 12 Ebenen).',
  },
  en: {
    demo: 'Sample data', source: 'Source', target: 'Destination', up: 'Parent folder',
    show: 'Show second view', hide: 'Hide second view', empty: 'This folder is empty.',
    local: 'This device · read-only', localFiles: 'Local folders · read-only', choose: 'Choose local folder', sampleFolder: 'Sample folder',
    refresh: 'Reload folder', revoke: 'Revoke folder access', loading: 'Loading folder …',
    unavailable: 'This Hermes build does not provide local folder access.',
    denied: 'Folder access is missing or revoked.', failed: 'Could not load the folder.',
    protected: 'Hermes does not allow access to this folder.', missing: 'This folder no longer exists.',
    truncated: 'Hermes returned only some of the entries.', filter: 'Filter entries', none: 'No matching entries.',
    ascending: 'Name ascending', descending: 'Name descending',
    server: 'Server · read-only', serverFiles: 'Folder views · read-only', serverChoose: 'Choose server folder',
    serverRoot: 'Server workspace', serverBack: 'Close server view', serverOffline: 'Server view is unavailable.',
    serverEmpty: 'No workspaces are enabled on this server.', serverChanged: 'Connection or access changed. Open the server view again.',
    localActions: 'This device · trash available', serverActions: 'Server · file actions enabled', actions: 'Folder views',
    rename: 'Rename', trash: 'Move to trash', undo: 'Undo last move to server trash', cancel: 'Cancel', confirm: 'Confirm', newName: 'New file name',
    trashConfirm: name => `Move “${name}” to trash?`, serverTrashConfirm: name => `Move “${name}” to the server trash? A server administrator can restore it.`,
    actionExists: 'That name is already in use.', actionFailed: 'Could not perform the file action.', actionUnknown: 'Result unknown. Reload the folder before trying again.',
    uploadPick: 'Select file from local view', upload: 'Copy to server (up to 16 MiB)', uploadRead: 'Reading local file…', uploadSend: 'Sending file…', uploadDone: 'File copied.', uploadFail: 'Upload failed or file is too large.',
    download: 'Prepare download (up to 16 MiB)', saveDownload: 'Save download', downloadFail: 'Download is missing, too large, or changed. Try again.', downloadProgress: (done,total) => `${done} of ${total} bytes received`,
    streamUpload: 'Transfer to server', streamDownload: 'Transfer into local folder', streamProgress: (done,total) => `${done} of ${total} bytes transferred`, cancelled: 'Transfer canceled.', streamFinish: 'Finalizing file…', alternateName: 'Alternate destination name', destinationPath: path => `Destination: ${path}`,
    multiPick: 'Select multiple files or folders', multiPickServer: 'Select multiple server files or folders', transferSelection: 'Transfer selection', preparing: 'Preparing destination folders…', prepareFail: 'Could not prepare folders.', queueDone: (done,total) => `${done} of ${total} files`, retry: 'Retry', cancelAll: 'Cancel all', dismissQueue: 'Hide queue', dropHint: 'Drag or paste files here — they are transferred into the server folder.', dropUnavailable: 'No server target ready. Open a server folder first.',
    dropTreeHint: 'Drag files or folders here. You can also paste files.', dropFoldersDone: 'Folders created.', dropFolderFail: 'Could not import the folder. Check access, size and structure (up to 500 entries, 12 levels).',
  },
}
const ellipsis = { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }
const line = { display: 'flex', alignItems: 'center', gap: '0.375rem', minWidth: 0 }
const secondary = 'var(--ui-text-secondary)'
const stroke = 'var(--ui-stroke-secondary)'
const icon = name => jsx(Codicon, { name, size: '0.875rem', 'aria-hidden': true })
const labelFor = id => `${ID}-${id}-label`
const regionFor = id => `${ID}-${id}`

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

function Download({file,onRead,writer}) {
  const t=usePluginI18n(ID)
  const [state,setState]=useState(null)
  const [alternate,setAlternate]=useState('')
  const job=useRef(null)
  const objectUrl=useRef(null)
  const stop=()=>{
    job.current=null
    if(objectUrl.current) URL.revokeObjectURL(objectUrl.current)
    objectUrl.current=null
  }
  useEffect(()=>stop,[])
  const start=async (intoFolder=false)=>{
    if(job.current || (intoFolder&&(!writer||!plainName(alternate||file.name)))) return
    stop()
    const request={}
    job.current=request
    const live=()=>job.current===request
    const blocks=[]
    let received=0,total=null,version='', id=null,committing=false
    setState({active:true})
    try {
      do {
        const reply=await onRead(file.path,received,version)
        if(!live()) return
        const data=verifyChunk(reply,received,total,version,intoFolder?transferLimit:16*1024*1024)
        total=reply.size
        version=reply.version
        if(intoFolder) {
          if(id===null) {
            const started=await writer.begin(alternate||file.name,total)
            if(started?.ok) id=started.id
            if(!live()) return
            if(!id) {setState({error:started?.error==='exists'?'actionExists':'downloadFail'}); return}
          }
          if(data.length) {
            const step=await writer.write(id,received,reply.data)
            if(!live()) return
            if(!step?.ok || step.received!==received+data.length) throw Error('Could not write chunk')
          }
        } else blocks.push(Uint8Array.from(data,char=>char.charCodeAt(0)))
        received+=data.length
        setState({active:true,received,total,intoFolder})
      } while(received<total)
      if(intoFolder) {
        committing=true
        setState({finishing:true,received,total,intoFolder})
        const result=await writer.commit(id)
        if(result?.ok) id=null
        if(!live()) return
        setState(result?.ok?{done:true}:{error:result?.error==='exists'?'actionExists':'downloadFail'})
      } else {
        objectUrl.current=URL.createObjectURL(new Blob(blocks,{type:'application/octet-stream'}))
        setState({url:objectUrl.current,received,total})
      }
    } catch {if(live()) setState({error:committing?'actionUnknown':'downloadFail'})}
    finally {
      if(id) await writer.abort(id).catch(()=>{})
      if(live()) job.current=null
    }
  }
  return jsxs('div',{style:{...line,padding:'0.25rem 0.375rem',flexWrap:'wrap'},children:[
    !state?.active && !state?.finishing && !state?.url && jsx(Button,{type:'button',size:'sm',onClick:()=>start(),children:t('download')}),
    writer && !state?.active && !state?.finishing && !state?.url &&
      jsx(Button,{type:'button',size:'sm',disabled:!plainName(alternate||file.name),onClick:()=>start(true),children:t('streamDownload')}),
    writer && jsx('span',{style:{width:'100%'},children:t('destinationPath',writer.label)}),
    writer && state?.error==='actionExists' && jsx(Input,{value:alternate,onChange:e=>setAlternate(e.target.value),maxLength:255,'aria-label':t('alternateName'),placeholder:t('alternateName')}),
    (state?.active || state?.url) && jsx(Button,{type:'button',size:'sm',onClick:()=>{stop();setState({cancelled:true})},children:t('cancel')}),
    state?.url && jsx('a',{href:state.url,download:file.name,children:t('saveDownload')}),
    state?.total!==undefined && jsx('span',{role:'status',children:t(state.intoFolder?'streamProgress':'downloadProgress',state.received,state.total)}),
    (state?.done||state?.cancelled||state?.finishing) && jsx('span',{role:'status',children:t(state.done?'uploadDone':state.finishing?'streamFinish':'cancelled')}),
    state?.error && jsx('span',{role:'alert',children:t(state.error)}),
  ]})
}

function FolderListing({ onVisit, onReload, onClose, onAction, onRead, writer, current, side, server = false }) {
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
    focus.current?.focus({preventScroll:true})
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
  const accessLabel=t(onAction?(server?'serverActions':'localActions'):(server?'server':'local'))
  return jsxs('section',{'aria-labelledby':heading,children:[
    jsxs('header',{style:{...bar,borderBottom:`1px solid ${stroke}`},children:[
      toolbarButton(t('up'),'arrow-up',()=>visit(parentPath(current.path)),busy||!current.path),
      jsxs('div',{style:{minWidth:0,flex:1},children:[
        jsx('div',{id:heading,ref:focus,tabIndex:-1,style:{...ellipsis,color:secondary},children:t(side)}),
        jsx('div',{role:'status',title:label,style:{...ellipsis,fontWeight:600},children:label}),
      ]}),
    ]}),
    jsxs('div',{style:bar,children:[
      jsx('span',{style:{...ellipsis,flex:1,color:secondary,fontSize:'0.6875rem'},title:accessLabel,children:accessLabel}),
      toolbarButton(t('refresh'),'refresh',()=>{clear();setNeedsRefresh(false);void onReload()},busy||current.status==='loading'),
      toolbarButton(t(server?'serverBack':'revoke'),server?'close':'unlink',onClose,busy),
    ]}),
    current.status==='ready'?jsxs('div',{children:[
      jsxs('div',{style:bar,children:[
        jsx(Input,{disabled:busy,value:filter,onChange:e=>{setFilter(e.target.value);clear()},'aria-label':t('filter'),placeholder:t('filter'),style:{minWidth:0,flex:1}}),
        toolbarButton(t(descending?'descending':'ascending'),descending?'arrow-down':'arrow-up',()=>setDescending(v=>!v)),
      ]}),
      current.truncated && note('truncated'),
      onRead && selected && !operation && jsx(Download,{file:selected,onRead,writer},JSON.stringify([selected.path,writer?.key])),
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
      rows.length?jsx('ul',{'aria-labelledby':heading,style:{padding:'0.25rem',margin:0,listStyle:'none'},children:
        rows.map(e=>jsx('li',{children:e.isDirectory?jsxs(Button,{
          type:'button',variant:'ghost',disabled:busy,onClick:()=>visit(e.path),title:e.name,
          style:{...line,justifyContent:'flex-start',width:'100%',paddingInline:'0.375rem'},
          children:[icon('folder'),jsx('span',{style:ellipsis,children:e.name})],
        }):(onAction||onRead)?jsxs(Button,{type:'button',variant:'ghost',disabled:busy,'aria-pressed':picked===e.path,title:e.name,
          onClick:()=>{setPicked(picked===e.path?null:e.path);setOperation(null);setMessage(null)},
          style:{...line,justifyContent:'flex-start',width:'100%',paddingInline:'0.375rem'},
          children:[icon('file'),jsx('span',{style:ellipsis,children:e.name})],
        }):jsxs('span',{title:e.name,style:{...line,color:secondary,padding:'0.375rem'},
          children:[icon('file'),jsx('span',{style:ellipsis,children:e.name})],
        })},e.path)),
      }):note(filter.trim()?'none':'empty'),
    ]}):note(current.status,current.status==='loading'?'status':'alert'),
  ]})
}

const gatewayScope = () => JSON.stringify([
  host.state.connectionId?.get(), host.state.profile.get(), host.state.gateway.get(),
])

const MAX_PARALLEL=8
const WALK_LIMIT=500,WALK_DEPTH=12
const reservedName=name=>name.startsWith('.filedeck-')||name.startsWith('.hermes-plugin-transfer-')
const joinRel=(...parts)=>parts.filter(part=>typeof part==='string'&&part&&part!=='/').join('/')
const targetFolder=(base,rel)=>joinRel(base,parentPath(rel))
const levelSet=rels=>{
  const levels=new Set()
  for(const rel of rels){
    const parent=parentPath(rel)
    if(parent){const parts=parent.split('/');for(let i=1;i<=parts.length;i++)levels.add(parts.slice(0,i).join('/'))}
  }
  return [...levels].sort((a,b)=>a.split('/').length-b.split('/').length||a.localeCompare(b))
}

async function walkLocal(ctx,source,dirRel,prefix,out,depth=0){
  if(out.length>=WALK_LIMIT||depth>=WALK_DEPTH) return
  const result=await ctx.files.list(source.grant.id,dirRel)
  if(!result.ok) throw Error('Folder walk failed')
  for(const child of result.entries){
    if(reservedName(child.name)) continue
    const rel=prefix?`${prefix}/${child.name}`:child.name
    if(child.isDirectory) await walkLocal(ctx,source,child.path,rel,out,depth+1)
    else out.push({name:child.name,rel,sourcePath:child.path})
  }
}

async function walkServer(ctx,root,scope,dirRel,prefix,out,depth=0){
  if(out.length>=WALK_LIMIT||depth>=WALK_DEPTH) return
  const query=new URLSearchParams({root:root.id,path:dirRel,scope})
  const response=await ctx.rest(`/workspace-entries?${query}`,{timeoutMs:8000})
  if(!response.ok) throw Error('Folder walk failed')
  for(const child of Array.isArray(response.entries)?response.entries:[]){
    if(reservedName(child.name)) continue
    const rel=prefix?`${prefix}/${child.name}`:child.name
    if(child.isDirectory) await walkServer(ctx,root,scope,child.path,rel,out,depth+1)
    else out.push({name:child.name,rel,sourcePath:child.path})
  }
}

async function prepareServerDirs(ctx,target,catalog,rels,{dirs=[],live=()=>true}={}){
  for(const level of new Set([...dirs,...levelSet(rels)])){
    if(!live()) return
    const reply=await ctx.rest('/workspace-mkdir',{method:'POST',timeoutMs:8000,body:{root:target.grant.id,scope:catalog.scope,path:level}})
    if(!reply?.ok) throw Error('Destination preparation failed')
  }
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

async function prepareLocalDirs(ctx,grantId,rels){
  for(const level of levelSet(rels)){
    const result=await ctx.files.mkdir(grantId,level)
    if(!result?.ok) throw Error('Destination preparation failed')
  }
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
  const set=(id,patch)=>{const job=jobsRef.current.find(row=>row.id===id); if(!job) return; Object.assign(job,patch); publish()}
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
  const isActive=job=>job.status==='queued'||job.status==='reading'||job.status==='sending'||job.status==='finishing'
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
    cancelAll(){for(const job of jobsRef.current) if(job.status==='queued'||['reading','sending','finishing'].includes(job.status)){job.cancelled=true; if(job.status==='queued') set(job.id,{status:'cancelled'})}},
    clear(){jobsRef.current=[]; publish()},
    retry(id){const job=jobsRef.current.find(row=>row.id===id); if(!job||isActive(job)) return; Object.assign(job,{status:'queued',received:0,total:null,error:null,cancelled:false}); publish(); pumpRef.current()},
  }
}

function JobRow({job,t,onCancel,onRetry,onAlternate}){
  const active=job.status==='reading'||job.status==='sending'||job.status==='finishing'
  return jsxs('div',{style:{...line,flexWrap:'wrap',padding:'0.125rem 0'},children:[
    jsx('span',{style:{...ellipsis,flex:'1 1 4rem'},title:job.rel,children:job.rel}),
    active&&jsx(Button,{type:'button',size:'sm',onClick:()=>onCancel(job.id),children:t('cancel')}),
    active&&job.total!==null&&job.total!==undefined&&jsx('span',{role:'status',children:t('streamProgress',job.received,job.total)}),
    job.status==='reading'&&jsx('span',{role:'status',children:t('uploadRead')}),
    job.status==='sending'&&job.total==null&&jsx('span',{role:'status',children:t('uploadSend')}),
    job.status==='finishing'&&jsx('span',{role:'status',children:t('streamFinish')}),
    job.status==='done'&&jsx('span',{role:'status',children:t('uploadDone')}),
    job.status==='cancelled'&&jsx('span',{role:'status',children:t('cancelled')}),
    job.status==='conflict'&&jsx('span',{role:'alert',children:t('actionExists')}),
    job.status==='error'&&jsx('span',{role:'alert',children:t(job.error||'actionUnknown')}),
    job.status==='conflict'&&jsx(Input,{value:job.alternate,onChange:e=>onAlternate(job.id,e.target.value),maxLength:255,'aria-label':t('alternateName'),placeholder:t('alternateName')}),
    (job.status==='conflict'||job.status==='error')&&jsx(Button,{type:'button',size:'sm',onClick:()=>onRetry(job.id),children:t('retry')}),
  ]})
}

function Upload({ctx, navigation, opposite, route, target, catalog, onReload}) {
  const t=usePluginI18n(ID)
  const source=useValue(navigation.local)[opposite]
  const [picked,setPicked]=useState('')
  const [alternate,setAlternate]=useState('')
  const [status,setStatus]=useState(null)
  const [progress,setProgress]=useState(null)
  const stream=catalog?.chunkTransfer===true&&typeof ctx.files?.readChunk==='function'
  const alive=useRef(false)
  const lock=useRef(null)
  useEffect(()=>{alive.current=true; return ()=>{alive.current=false; lock.current=null}},[])
  const [checked,setChecked]=useState([])
  const [notice,setNotice]=useState(null)
  const [preparing,setPreparing]=useState(false)
  const queue=useTransferQueue(alive)
  const dropSeq=useRef(0)
  const folderDrop=useRef(false)
  const file=source?.entries.find(row=>row.path===picked&&!row.isDirectory)
  const busy=status==='uploadRead'||status==='uploadSend'||status==='streamFinish'
  const upload=async e=>{
    e.preventDefault()
    if(lock.current || !file || status==='actionUnknown' || gatewayScope()!==route || (stream&&!plainName(alternate||file.name))) return
    const request={}
    lock.current=request
    const live=()=>alive.current&&lock.current===request&&gatewayScope()===route
    setStatus('uploadRead')
    setProgress(null)
    let staged=null,committing=false
    const send=(op,fields)=>ctx.rest('/workspace-upload-chunk',{method:'POST',timeoutMs:8000,body:{
      root:target.grant.id,scope:catalog.scope,op,...fields,
    }})
    try {
      if(stream) {
        let received=0,total=null,version=''
        do {
          const reply=await ctx.files.readChunk(source.grant.id,file.path,received,version||undefined)
          if(!live()) return
          if(navigation.local.get()[opposite]!==source) throw Error('Source changed')
          const bytes=verifyChunk(reply,received,total,version,transferLimit)
          total=reply.size
          version=reply.version
          if(staged===null) {
            const start=await send('begin',{folder:target.path,name:alternate||file.name,size:total})
            if(start?.ok) staged=start.id
            if(!live()) return
            if(!staged) {setStatus(start?.error==='exists'?'actionExists':'uploadFail'); return}
          }
          setStatus('uploadSend')
          if(bytes.length) {
            const step=await send('chunk',{id:staged,offset:received,data:reply.data})
            if(!live()) return
            if(!step?.ok || step.received!==received+bytes.length) throw Error('Chunk not confirmed')
          }
          received+=bytes.length
          setProgress({received,total})
        } while(received<total)
        if(navigation.local.get()[opposite]!==source) throw Error('Source changed')
        committing=true
        setStatus('streamFinish')
        const result=await send('commit',{id:staged})
        if(result?.ok) staged=null
        if(!live()) return
        setStatus(result?.ok?'uploadDone':result?.error==='exists'?'actionExists':'uploadFail')
        if(result?.ok) void onReload()
        return
      }
      const read=await ctx.files.readDataUrl(source.grant.id,file.path)
      if(!live()) return
      if(navigation.local.get()[opposite]!==source) {setStatus('uploadFail'); return}
      const comma=read.url?.indexOf(',')??-1
      if(!read.ok || comma<0 || !read.url.slice(0,comma).endsWith(';base64')) {setStatus('uploadFail'); return}
      setStatus('uploadSend')
      const result=await ctx.rest('/workspace-upload',{method:'POST',timeoutMs:30000,body:{
        root:target.grant.id,scope:catalog.scope,folder:target.path,name:file.name,data:read.url.slice(comma+1),
      }})
      if(!live()) return
      setStatus(result?.ok?'uploadDone':result?.error==='exists'?'actionExists':'uploadFail')
      if(result?.ok) void onReload()
    } catch {if(live()) setStatus(!stream||committing?'actionUnknown':'uploadFail')}
    finally {
      if(staged&&gatewayScope()===route) await send('abort',{id:staged}).catch(()=>{})
      if(lock.current===request) lock.current=null
    }
  }
  const uploadRunner=async (job,set,jobLive)=>{
    const isLive=()=>jobLive()&&gatewayScope()===route
    const send=(op,fields)=>ctx.rest('/workspace-upload-chunk',{method:'POST',timeoutMs:8000,body:{
      root:target.grant.id,scope:catalog.scope,op,...fields,
    }})
    let staged=null,committing=false
    const name=job.alternate||job.name
    const folder=targetFolder(target.path,job.rel)
    try {
      if(!isLive()) return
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
        if(result?.ok){set(job.id,{status:'done',received,total}); void onReload()}
        else set(job.id,{status:result?.error==='exists'?'conflict':'error',error:result?.error==='exists'?null:'uploadFail'})
        return
      }
      if(stream){
        set(job.id,{status:'reading'})
        let received=0,total=null,version=''
        do {
          const reply=await ctx.files.readChunk(source.grant.id,job.sourcePath,received,version||undefined)
          if(!isLive()) return
          if(navigation.local.get()[opposite]!==source) throw Error('Source changed')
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
        if(navigation.local.get()[opposite]!==source) throw Error('Source changed')
        committing=true
        set(job.id,{status:'finishing'})
        const result=await send('commit',{id:staged})
        if(result?.ok) staged=null
        if(!isLive()) return
        if(result?.ok){set(job.id,{status:'done',received,total}); void onReload()}
        else set(job.id,{status:result?.error==='exists'?'conflict':'error',error:result?.error==='exists'?null:'uploadFail'})
        return
      }
      set(job.id,{status:'reading'})
      const read=await ctx.files.readDataUrl(source.grant.id,job.sourcePath)
      if(!isLive()) return
      if(navigation.local.get()[opposite]!==source) throw Error('Source changed')
      const comma=read.url?.indexOf(',')??-1
      if(!read.ok || comma<0 || !read.url.slice(0,comma).endsWith(';base64')){set(job.id,{status:'error',error:'uploadFail'}); return}
      set(job.id,{status:'sending'})
      const result=await ctx.rest('/workspace-upload',{method:'POST',timeoutMs:30000,body:{
        root:target.grant.id,scope:catalog.scope,folder,name,data:read.url.slice(comma+1),
      }})
      if(!isLive()) return
      if(result?.ok){set(job.id,{status:'done'}); void onReload()}
      else set(job.id,{status:result?.error==='exists'?'conflict':'error',error:result?.error==='exists'?null:'uploadFail'})
    } catch {if(isLive()) set(job.id,{status:'error',error:!stream||committing?'actionUnknown':'uploadFail'})}
    finally {
      if(staged&&gatewayScope()===route) await send('abort',{id:staged}).catch(()=>{})
    }
  }
  const acceptFiles=files=>{
    if(!files.length) return false
    if(!catalog?.chunkTransfer || target.status!=='ready' || gatewayScope()!==route){setNotice('dropUnavailable'); return true}
    setNotice(null)
    queue.run(files.map(file=>({key:`drop:${++dropSeq.current}`,name:file.name,rel:file.name,sourcePath:null,file})),uploadRunner)
    return true
  }
  const acceptDrop=async e=>{
    const data=e.dataTransfer
    if(!data?.types?.includes('Files')) return
    e.preventDefault()
    if(folderDrop.current||preparing) return
    const roots=[...data.items].filter(item=>item.kind==='file').map(item=>({entry:item.webkitGetAsEntry?.(),file:item.getAsFile()}))
    if(!roots.some(root=>root.entry?.isDirectory)){acceptFiles([...data.files]); return}
    const live=()=>alive.current&&gatewayScope()===route
    if(!catalog?.chunkTransfer || target.status!=='ready' || !live()){setNotice('dropUnavailable'); return}
    folderDrop.current=true
    setPreparing(true)
    setNotice(null)
    try {
      const {files,dirs}=await readDroppedTree(roots,live)
      if(!live()) return
      await prepareServerDirs(ctx,target,catalog,[],{dirs,live})
      if(!live()) return
      queue.run(files.map(file=>({...file,key:`drop:${++dropSeq.current}`})),uploadRunner)
      if(dirs.length) void onReload()
      if(!files.length&&dirs.length) setNotice('dropFoldersDone')
    } catch {if(live()) setNotice('dropFolderFail')}
    finally {folderDrop.current=false; if(alive.current) setPreparing(false)}
  }
  const startQueue=async e=>{
    e.preventDefault()
    if(!source || preparing || folderDrop.current || gatewayScope()!==route || target.status!=='ready') return
    const entries=source.entries.filter(row=>checked.includes(row.path))
    if(!entries.length) return
    setPreparing(true)
    setNotice(null)
    try {
      const specs=[]
      for(const entry of entries){
        if(entry.isDirectory){
          const out=[]
          await walkLocal(ctx,source,entry.path,entry.name,out)
          for(const item of out) specs.push({key:`u:${item.rel}`,name:item.name,rel:item.rel,sourcePath:item.sourcePath})
        } else specs.push({key:`u:${entry.path}`,name:entry.name,rel:entry.name,sourcePath:entry.path})
      }
      if(specs.length) await prepareServerDirs(ctx,target,catalog,specs.map(spec=>spec.rel))
      if(specs.length) queue.run(specs,uploadRunner)
      setChecked([])
    } catch {if(alive.current) setNotice('prepareFail')}
    finally {if(alive.current) setPreparing(false)}
  }
  const hasSource=Boolean(source?.entries?.length)
  return jsxs('form',{'data-filedeck-dropzone':'',onSubmit:e=>{checked.length?startQueue(e):upload(e)},
    onDragOver:e=>{if(e.dataTransfer?.types?.includes('Files')) e.preventDefault()},
    onDrop:acceptDrop,
    onPaste:e=>{if(acceptFiles([...(e.clipboardData?.files??[])])) e.preventDefault()},
    style:{...line,padding:'0.25rem 0.375rem',flexWrap:'wrap'},children:[
    jsx('span',{style:{width:'100%'},children:t('destinationPath',[target.grant.name,target.path].filter(Boolean).join(' / '))}),
    catalog?.chunkTransfer===true&&jsx('span',{style:{width:'100%',color:secondary,fontSize:'0.75rem'},children:t('dropTreeHint')}),
    preparing&&jsx('span',{role:'status',style:{width:'100%'},children:t('preparing')}),
    notice&&jsx('span',{role:notice==='dropFoldersDone'?'status':'alert',style:{width:'100%'},children:t(notice)}),
    hasSource&&jsxs('div',{role:'group','aria-label':t('multiPick'),style:{width:'100%',maxHeight:'6.75rem',overflowY:'auto',border:`1px solid ${stroke}`,borderRadius:'0.25rem',padding:'0.125rem 0.25rem',marginBottom:'0.25rem'},children:
      source.entries.map(entry=>jsxs('label',{style:{...line,padding:'0.125rem 0'},children:[
        jsx('input',{type:'checkbox',checked:checked.includes(entry.path),disabled:preparing,'aria-label':entry.name,
          onChange:()=>{setChecked(prev=>prev.includes(entry.path)?prev.filter(p=>p!==entry.path):[...prev,entry.path]);setNotice(null)},
        }),
        icon(entry.isDirectory?'folder':'file'),
        jsx('span',{style:ellipsis,children:entry.name}),
      ]},entry.path)),
    }),
    ...(checked.length||queue.jobs.length?[jsxs('div',{style:{width:'100%'},children:[
      jsx(Button,{type:'submit',size:'sm',disabled:preparing||target.status!=='ready'||gatewayScope()!==route,children:t('streamUpload')}),
      queue.jobs.some(job=>queue.isActive(job))&&jsx(Button,{type:'button',size:'sm',onClick:queue.cancelAll,children:t('cancelAll')}),
      ...queue.jobs.map(job=>jsx(JobRow,{job,t,onCancel:queue.cancelJob,onRetry:queue.retry,onAlternate:queue.setAlternate},job.id)),
      queue.jobs.length>0&&jsx('span',{role:'status',style:{width:'100%'},children:t('queueDone',queue.jobs.filter(row=>row.status==='done').length,queue.jobs.length)}),
      queue.jobs.length>0&&!queue.jobs.some(job=>queue.isActive(job))&&jsx(Button,{type:'button',size:'sm',onClick:()=>{queue.clear();setChecked([])},children:t('dismissQueue')}),
    ]})]:(hasSource||busy)?[
      jsx('select',{'aria-label':t('uploadPick'),value:file?.path??'',disabled:busy||status==='actionUnknown',
        style:{maxWidth:'100%',color:'var(--ui-text-primary)',background:'var(--ui-editor-surface-background)',border:`1px solid ${stroke}`},
        onChange:e=>{setPicked(e.target.value);setStatus(null);setAlternate('')},children:[
          jsx('option',{value:'',disabled:true,children:t('uploadPick')},'prompt'),
          ...(source?.entries??[]).filter(row=>!row.isDirectory).map(row=>jsx('option',{value:row.path,children:row.name},row.path)),
        ],
      }),
      stream&&status==='actionExists'&&jsx(Input,{value:alternate,onChange:e=>setAlternate(e.target.value),maxLength:255,'aria-label':t('alternateName'),placeholder:t('alternateName')}),
      jsx(Button,{type:'submit',size:'sm',disabled:!file||busy||target.status!=='ready'||status==='actionUnknown'||(stream&&!plainName(alternate||file.name)),children:t(stream?'streamUpload':'upload')}),
      (status==='uploadRead'||stream&&status==='uploadSend') && jsx(Button,{type:'button',size:'sm',onClick:()=>{lock.current=null;setStatus('cancelled')},children:t('cancel')}),
      progress && jsx('span',{role:'status',children:t('streamProgress',progress.received,progress.total)}),
      status==='actionUnknown' && jsx(Button,{type:'button',size:'sm',onClick:()=>{setStatus(null);void onReload()},children:t('refresh')}),
      status && jsx('span',{role:status==='actionUnknown'?'alert':'status',style:{width:'100%'},children:t(status)}),
    ]:[]),
  ]})
}

function DownloadQueue({ctx, route, catalog, current, localTarget, opposite, navigation, onCommitted}){
  const t=usePluginI18n(ID)
  const [checked,setChecked]=useState([])
  const [notice,setNotice]=useState(null)
  const [preparing,setPreparing]=useState(false)
  const alive=useRef(false)
  useEffect(()=>{alive.current=true; return ()=>{alive.current=false}},[])
  const queue=useTransferQueue(alive)
  if(catalog?.download!==true || catalog?.chunkTransfer!==true || typeof ctx.files?.beginWrite!=='function' ||
    localTarget?.status!=='ready' || current?.status!=='ready') return null
  // A completed job reloads the local pane, which replaces the state object;
  // compare grant and path so a reload cannot look like a changed target.
  const sameTarget=()=>{const row=navigation.local.get()[opposite]; return Boolean(row && localTarget &&
    row.grant.id===localTarget.grant.id && row.path===localTarget.path)}
  const downloadRunner=async (job,set,isLive)=>{
    let id=null,committing=false
    try {
      set(job.id,{status:'reading'})
      let received=0,total=null,version=''
      do {
        const query=new URLSearchParams({root:current.grant.id,path:job.sourcePath,scope:catalog.scope,offset:String(received),version})
        const reply=await ctx.rest(`/workspace-download?${query}`,{timeoutMs:8000})
        if(!isLive()) return
        if(!sameTarget()) throw Error('Target changed')
        const data=verifyChunk(reply,received,total,version,transferLimit)
        total=reply.size
        version=reply.version
        if(id===null){
          // rel already ends with the file name; an alternate name replaces
          // just that last segment inside the folder the transfer prepared.
          const destRel=job.alternate?joinRel(parentPath(job.rel),job.alternate):job.rel
          const started=await ctx.files.beginWrite(localTarget.grant.id,joinRel(localTarget.path,destRel),total)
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
      if(result?.ok){set(job.id,{status:'done',received,total}); void onCommitted?.()}
      else set(job.id,{status:result?.error==='exists'?'conflict':'error',error:result?.error==='exists'?null:'downloadFail'})
    } catch {if(isLive()) set(job.id,{status:'error',error:committing?'actionUnknown':'downloadFail'})}
    finally {if(id) await ctx.files.abortWrite(id).catch(()=>{})}
  }
  const startQueue=async e=>{
    e?.preventDefault()
    if(preparing || gatewayScope()!==route) return
    const entries=current.entries.filter(row=>checked.includes(row.path))
    if(!entries.length) return
    setPreparing(true)
    setNotice(null)
    try {
      const specs=[]
      for(const entry of entries){
        if(entry.isDirectory){
          const out=[]
          await walkServer(ctx,current.grant,catalog.scope,entry.path,entry.name,out)
          for(const item of out) specs.push({key:`d:${item.rel}`,name:item.name,rel:item.rel,sourcePath:item.sourcePath})
        } else specs.push({key:`d:${entry.path}`,name:entry.name,rel:entry.name,sourcePath:entry.path})
      }
      if(specs.length) await prepareLocalDirs(ctx,localTarget.grant.id,specs.map(spec=>spec.rel))
      if(specs.length) queue.run(specs,downloadRunner)
      setChecked([])
    } catch {if(alive.current) setNotice('prepareFail')}
    finally {if(alive.current) setPreparing(false)}
  }
  return jsxs('div',{style:{...line,flexWrap:'wrap',padding:'0.25rem 0.375rem'},children:[
    jsx('span',{style:{width:'100%'},children:t('destinationPath',[localTarget.grant.name,localTarget.path].filter(Boolean).join(' / '))}),
    current.entries.length>0&&jsxs('div',{role:'group','aria-label':t('multiPickServer'),style:{width:'100%',maxHeight:'6.75rem',overflowY:'auto',border:`1px solid ${stroke}`,borderRadius:'0.25rem',padding:'0.125rem 0.25rem',marginBottom:'0.25rem'},children:
      current.entries.map(entry=>jsxs('label',{style:{...line,padding:'0.125rem 0'},children:[
        jsx('input',{type:'checkbox',checked:checked.includes(entry.path),disabled:preparing,'aria-label':entry.name,
          onChange:()=>{setChecked(prev=>prev.includes(entry.path)?prev.filter(p=>p!==entry.path):[...prev,entry.path]);setNotice(null)},
        }),
        icon(entry.isDirectory?'folder':'file'),
        jsx('span',{style:ellipsis,children:entry.name}),
      ]},entry.path)),
    }),
    (checked.length>0||queue.jobs.length>0)&&jsxs('div',{style:{width:'100%'},children:[
      preparing&&jsx('span',{role:'status',style:{width:'100%'},children:t('preparing')}),
      notice&&jsx('span',{role:'alert',style:{width:'100%'},children:t(notice)}),
      jsx(Button,{type:'button',size:'sm',disabled:preparing||gatewayScope()!==route,onClick:()=>void startQueue(),children:t('transferSelection')}),
      queue.jobs.some(job=>queue.isActive(job))&&jsx(Button,{type:'button',size:'sm',onClick:queue.cancelAll,children:t('cancelAll')}),
      ...queue.jobs.map(job=>jsx(JobRow,{job,t,onCancel:queue.cancelJob,onRetry:queue.retry,onAlternate:queue.setAlternate},job.id)),
      queue.jobs.length>0&&jsx('span',{role:'status',style:{width:'100%'},children:t('queueDone',queue.jobs.filter(row=>row.status==='done').length,queue.jobs.length)}),
      queue.jobs.length>0&&!queue.jobs.some(job=>queue.isActive(job))&&jsx(Button,{type:'button',size:'sm',onClick:()=>{queue.clear();setChecked([])},children:t('dismissQueue')}),
    ]}),
  ]})
}

function ServerExplorer({ ctx, side, onClose, route, navigation, canUpload }) {
  const t = usePluginI18n(ID)
  const [catalog,setCatalog] = useState(null)
  const [current,setCurrent] = useState(null)
  const [notice,setNotice] = useState(null)
  const request = useRef(0)
  const [connection,profile,gateway] = JSON.parse(route)
  const display = `${t('server')} · ${profile || 'default'}${connection && connection !== 'local' ? ` · ${connection}` : ''}`
  useEffect(()=>{
    let active = true
    if(gateway !== 'open') setNotice('serverOffline')
    else ctx.rest('/workspaces',{timeoutMs:8000}).then(result=>{
      if(!active || gatewayScope()!==route) return
      if(typeof result?.scope!=='string' || !Array.isArray(result.roots)) {setNotice('serverOffline'); return}
      setCatalog(result)
      if(!result.roots.length) setNotice('serverEmpty')
    }).catch(()=>{if(active && gatewayScope()===route) setNotice('serverOffline')})
    return ()=>{active=false; request.current++}
  },[ctx,gateway,route])
  async function visit(root,path) {
    if(!catalog || gatewayScope()!==route || !root || !relative(path)) return
    const seq=++request.current
    setNotice(null)
    setCurrent({grant:root,path,entries:[],status:'loading',truncated:false})
    try {
      const query=new URLSearchParams({root:root.id,path,scope:catalog.scope})
      const response=await ctx.rest(`/workspace-entries?${query}`,{timeoutMs:8000})
      if(seq!==request.current || gatewayScope()!==route) return
      if(response.error==='scope' || response.error==='not-granted') {
        setCurrent(null); setCatalog(null); setNotice('serverChanged'); return
      }
      const entries=response.ok && Array.isArray(response.entries)?response.entries.filter(e=>typeof e.name==='string' &&
        typeof e.isDirectory==='boolean' && relative(e.path) && parentPath(e.path)===path && e.path.split('/').at(-1)===e.name):[]
      setCurrent({grant:root,path,entries,status:response.ok?'ready':response.error==='not-found'?'missing':'failed',truncated:response.truncated===true})
    } catch {
      if(seq===request.current && gatewayScope()===route) {
        setCurrent(null); setCatalog(null); setNotice('serverOffline')
      }
    }
  }
  async function act(op,path,name) {
    if(gatewayScope()!==route || !catalog || !current?.grant.writable) return {ok:false,error:'not-granted'}
    const body={root:current.grant.id,scope:catalog.scope}
    if(op==='restore') return ctx.rest('/workspace-restore',{method:'POST',body:{...body,receipt:name},timeoutMs:8000})
    if(!current.entries.some(row=>row.path===path&&!row.isDirectory)) return {ok:false,error:'not-granted'}
    return ctx.rest(op==='rename'?'/workspace-rename':'/workspace-trash',{
      method:'POST',body:op==='rename'?{...body,path,name}:{...body,path},timeoutMs:8000,
    })
  }
  function read(path,offset,version) {
    if(gatewayScope()!==route || !catalog || !current?.entries.some(row=>row.path===path&&!row.isDirectory))
      return {ok:false,error:'not-granted'}
    const query=new URLSearchParams({root:current.grant.id,path,scope:catalog.scope,offset:String(offset),version})
    return ctx.rest(`/workspace-download?${query}`,{timeoutMs:8000})
  }
  const opposite=side==='source'?'target':'source'
  const localTarget=useValue(navigation.local)[opposite]
  const writer=canUpload&&catalog?.chunkTransfer===true&&localTarget?.status==='ready'&&typeof ctx.files?.beginWrite==='function'?{
    key:JSON.stringify([localTarget.grant.id,localTarget.path]),
    label:[localTarget.grant.name,localTarget.path].filter(Boolean).join(' / '),
    begin:(name,size)=>navigation.local.get()[opposite]===localTarget&&gatewayScope()===route?
      ctx.files.beginWrite(localTarget.grant.id,[localTarget.path,name].filter(Boolean).join('/'),size):{ok:false},
    write:(id,offset,data)=>navigation.local.get()[opposite]===localTarget&&gatewayScope()===route?
      ctx.files.writeChunk(id,offset,data):{ok:false},
    commit:id=>navigation.local.get()[opposite]===localTarget&&gatewayScope()===route?
      ctx.files.commitWrite(id).then(result=>{if(result.ok&&navigation.local.get()[opposite]===localTarget) void navigation.navigate(opposite,localTarget.path);return result}):{ok:false},
    abort:id=>ctx.files.abortWrite(id),
  }:null
  return jsxs('div',{children:[
    jsxs('div',{style:{...line,padding:'0.25rem 0.375rem'},children:[
      jsx('span',{title:display,style:{...ellipsis,flex:1,color:secondary},children:display}),
      !current && toolbarButton(t('serverBack'),'close',onClose),
    ]}),
    Boolean(catalog?.roots.length) && jsx('select',{
      'aria-label':`${t('serverRoot')}: ${t(side)}`,value:current?.grant.id??'',
      style:{maxWidth:'calc(100% - 0.75rem)',margin:'0.25rem 0.375rem',color:'var(--ui-text-primary)',background:'var(--ui-editor-surface-background)',border:`1px solid ${stroke}`},
      onChange:e=>visit(catalog.roots.find(r=>r.id===e.target.value),''),
      children:[jsx('option',{value:'',disabled:true,children:t('serverRoot')},'prompt'),
        ...catalog.roots.map(r=>jsx('option',{value:r.id,children:r.name},r.id))],
    }),
    notice?jsx('p',{role:'status',style:{color:secondary,margin:'0.5rem'},children:t(notice)}):
      !catalog && jsx('p',{role:'status',style:{color:secondary,margin:'0.5rem'},children:t('loading')}),
    canUpload && current?.grant.writable===true && jsx(Upload,{ctx,navigation,opposite:side==='source'?'target':'source',route,target:current,catalog,
      onReload:()=>visit(current.grant,current.path)},JSON.stringify(['upload',current.grant.id,current.path])),
    canUpload && current && jsx(DownloadQueue,{ctx,route,catalog,current,localTarget,opposite,navigation,
      onCommitted:()=>{void navigation.navigate(opposite,localTarget.path)}},JSON.stringify(['download',current.grant.id,current.path])),
    current && jsx(FolderListing,{side,current,server:true,onClose,onVisit:path=>visit(current.grant,path),onReload:()=>visit(current.grant,current.path),
      writer,onRead:catalog?.download===true?read:null,onAction:current.grant.writable===true?act:null},JSON.stringify([current.grant.id,current.path])),
  ]})
}

function Explorer({model,navigation,side,hidden,ctx,serverMode,setServerMode,canUpload}) {
  const t = usePluginI18n(ID)
  const local = useValue(navigation.local)
  const current = local[side]
  useValue(host.state.connectionId)
  useValue(host.state.profile)
  useValue(host.state.gateway)
  const route=gatewayScope()
  return jsxs('div',{
    id:regionFor(side),hidden,
    style:{display:hidden?'none':'block',flex:'1 1 11rem',minWidth:0,overflow:'hidden',border:`1px solid ${stroke}`,borderRadius:'0.375rem'},
    children:[
      serverMode ? jsx(ServerExplorer,{ctx,side,route,navigation,canUpload,onClose:()=>setServerMode(false)},route) :
      jsxs('div',{style:{...line,justifyContent:'flex-end',paddingInline:'0.375rem'},children:
        [!current && jsx('span',{key:'sample',style:{...ellipsis,flex:1,color:secondary},children:t('sampleFolder')}),
          toolbarButton(`${t('choose')}: ${t(side)}`,'folder-opened',()=>navigation.choose(side),local.picking),
          toolbarButton(`${t('serverChoose')}: ${t(side)}`,'server',()=>setServerMode(true))],
      }),
      !serverMode && local.notice[side] && jsx('p',{role:'alert',style:{color:secondary,margin:'0.25rem 0.5rem'},children:t(local.notice[side])}),
      !serverMode && (current?jsx(FolderListing,{current,side,onVisit:path=>navigation.navigate(side,path),
        onAction:typeof ctx.files?.trash==='function'?(_,path)=>navigation.trash(side,current,path):null,
        onReload:()=>navigation.navigate(side,current.path),onClose:()=>navigation.revoke(side)},JSON.stringify([current.grant.id,current.path])):jsx(DemoExplorer,{model,side})),
    ],
  })
}

function FileDeck({ model, navigation, ctx }) {
  const t = usePluginI18n(ID)
  const { dual } = useValue(model)
  const label = t(dual ? 'hide' : 'show')
  const local = useValue(navigation.local)
  const [serverModes,setServerModes]=useState({})
  const hasServer=serverModes.source || (dual && serverModes.target)
  const toggle = () => { const state = model.get(); model.set({ ...state, dual: !state.dual }); navigation.persist() }
  return jsxs('section', {
    'aria-label': 'FileDeck für Hermes',
    style: { minWidth: 0, minHeight: 0, height: '100%', display: 'flex', flexDirection: 'column', fontSize: '0.8125rem' },
    children: [
      jsxs('header', {
        style: { ...line, justifyContent: 'space-between', padding: '0.25rem 0.5rem', borderBottom: `1px solid ${stroke}` },
        children: [
          jsx('span', { style: { ...ellipsis, color: secondary }, children: t(hasServer||local.source||(dual&&local.target)?'actions':'demo') }),
          jsx(Tip, { label, children: jsx(Button, {
            type: 'button', size: 'icon', variant: 'ghost', 'aria-label': label,
            'aria-controls': regionFor('target'), 'aria-expanded': dual, onClick: toggle,
            style: { flex: '0 0 auto' }, children: icon(dual ? 'chevron-left' : 'chevron-right'),
          }) }),
        ],
      }),
      jsxs('div', {
        style: { display: 'flex', flexWrap: 'wrap', alignContent: 'flex-start', gap: '0.5rem', overflow: 'auto', minHeight: 0, minWidth: 0, flex: 1, padding: '0.5rem' },
        children: sides.map(side=>jsx(Explorer,{model,navigation,side,ctx,hidden:side==='target'&&!dual,
          canUpload:dual&&!serverModes[side==='source'?'target':'source'],
          serverMode:serverModes[side],setServerMode:value=>setServerModes(modes=>({...modes,[side]:value}))},side)),
      }),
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
      id: 'pane', area: 'panes', title: 'FileDeck für Hermes',
      data: { placement: 'right', dock: { pane: 'workspace', pos: 'right' }, collapsible: true },
      render: () => jsx(FileDeck, { model, navigation, ctx }),
    })
    void navigation.restore()
  },
}