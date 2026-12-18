const $=s=>document.querySelector(s)
const form=$('#entry'),editor=$('#editor'),dataDialog=$('#data'),list=$('#list')
const statuses=Array.from(form.elements.status.options,o=>o.value)
const fields=['title','kind','status','progress','next','release','notes','source','checked']
const key='prosmotr.v1'
let items=JSON.parse(localStorage.getItem(key)||'[]'),filter=statuses[0],editing=null
function save(rows){
  try{localStorage.setItem(key,JSON.stringify(rows))}
  catch{alert('Не удалось сохранить список. Проверьте доступ к хранилищу браузера.');return false}
  items=rows
  render()
  return true
}
function element(parent,tag,value){
  const node=document.createElement(tag)
  node.textContent=value
  parent.append(node)
  return node
}
const months=['январ','феврал','март','апрел','мая','июн','июл','август','сентябр','октябр','ноябр','декабр']
function releaseOrder(value){
  const text=value.toLowerCase().replace(/май/g,'мая')
  const year=text.match(/(?:19|20)\d{2}/)
  if(!year)return Infinity
  const base=Number(year[0])*10000
  const iso=text.match(/\d{4}-(\d{1,2})-(\d{1,2})/)
  if(iso)return base+Number(iso[1])*100+Number(iso[2])
  const numeric=text.match(/(\d{1,2})[./-](\d{1,2})[./-]\d{4}/)
  if(numeric)return base+Number(numeric[2])*100+Number(numeric[1])
  const month=months.findIndex(name=>text.includes(name))
  if(month>=0){
    const before=text.slice(0,text.indexOf(months[month]))
    const day=before.match(/(?:^|\D)(\d{1,2})\s*$/)
    return base+(month+1)*100+(day?Number(day[1]):32)
  }
  // Неполные даты идут после точных дат соответствующего периода.
  const periods=[[/хэллоуин/,1031],[/начал|первый квартал|1 квартал/,332],
    [/весн/,532],[/первая половина|первое полугодие|2 квартал/,632],
    [/середин|летом|лето/,832],[/3 квартал/,932],[/осен/,1132],
    [/вторая половина|второе полугодие|конец|конц|зим|4 квартал/,1232]]
  return base+(periods.find(([pattern])=>pattern.test(text))?.[1]??1300)
}
function render(){
  const nav=$('nav')
  nav.replaceChildren()
  for(const status of statuses){
    const button=element(nav,'button',status)
    element(button,'span',items.filter(i=>i.status===status).length)
    button.setAttribute('aria-pressed',status===filter)
    button.onclick=()=>{filter=status;render()}
  }
  list.replaceChildren()
  const query=$('#search').value.trim().toLowerCase()
  const visible=items.filter(item=>filter===item.status&&item.title.toLowerCase().includes(query))
  if(filter==='Жду продолжения')visible.sort((a,b)=>releaseOrder(a.release)-releaseOrder(b.release))
  for(const item of visible){
    const card=element(list,'article','')
    const row=element(card,'div','')
    row.className='row'
    if(item.finished)element(row,'b','Закончено').className='finished'
    else element(row,'b',item.status)
    element(row,'button','Изменить').onclick=()=>openEditor(item)
    element(card,'h2',item.title)
    element(card,'p',[item.kind,item.progress].filter(Boolean).join(' · '))
    if(!item.finished&&(item.next||item.release||item.status==='Жду продолжения')){
      element(card,'b',(item.next||'Премьера')+' — '+(item.release||'дата неизвестна'))
    }
    if(item.notes)element(card,'p',item.notes)
    const info=element(card,'p','')
    if(item.source){
      const link=element(info,'a','Источник ↗')
      link.href=item.source
      link.target='_blank'
      link.rel='noopener noreferrer'
    }
    if(item.checked)element(info,'span','  Проверено '+item.checked.split('-').reverse().join('.'))
  }
  if(!list.children.length){
    const empty=element(list,'div','')
    empty.className='empty'
    empty.innerHTML='<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M5 19H43V40H5ZM5 19L3 10L40 2L42 11ZM10 9L17 16M22 6L29 14M33 4L40 11M20 24V35L30 29Z"/></svg>'
    element(empty,'h2',query?'Ничего не найдено':items.length?'В этом разделе пока пусто':'Что будем смотреть?')
    element(empty,'p',query?'Попробуйте другое название.':'Добавьте фильм или сериал, чтобы отмечать прогресс и следить за премьерами.')
  }
}
function openEditor(item){
  form.reset()
  form.elements.finished.checked=item?.finished===true
  editing=item?.id
  $('#editor h2').textContent=item?'Изменить запись':'Добавить в список'
  $('#remove').hidden=!item
  if(item)for(const field of fields)form.elements[field].value=item[field]
  else form.elements.status.value=filter
  editor.showModal()
}
$('#add').onclick=()=>openEditor()
$('#search').oninput=render
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close())
form.onsubmit=e=>{
  e.preventDefault()
  const item={id:editing||crypto.randomUUID(),finished:form.elements.finished.checked}
  for(const field of fields)item[field]=form.elements[field].value.trim()
  const rows=editing?items.map(i=>i.id===editing?item:i):[item,...items]
  filter=item.status
  $('#search').value=''
  if(save(rows))editor.close()
}
$('#remove').onclick=()=>{
  if(confirm('Убрать запись из списка без сохранения в истории?')&&save(items.filter(i=>i.id!==editing)))editor.close()
}
$('#backup').onclick=()=>{$('#result').textContent='';dataDialog.showModal()}
$('#download').onclick=()=>{
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([JSON.stringify(items,null,2)],{type:'application/json'}))
  link.download='prosmotr.json'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
$('#upload').onclick=()=>$('#file').click()
function migrate(item){
  return item?.status==='Смотрю'?{...item,status:statuses[0]}:item
}
function merge(rows){
  if(!Array.isArray(rows)||!rows.length)throw Error()
  const map=new Map(items.map(i=>[i.id,i])),seen=new Set()
  for(const row of rows.map(migrate)){
    if(!row||typeof row.id!=='string'||!row.id||seen.has(row.id)||
      fields.some(k=>typeof row[k]!=='string')||!row.title.trim()||
      !statuses.includes(row.status)||!['Фильм','Сериал'].includes(row.kind)||
      (row.source&&!['https:','http:'].includes(new URL(row.source).protocol)))throw Error()
    seen.add(row.id)
    map.set(row.id,{...Object.fromEntries(['id',...fields].map(k=>[k,row[k]])),finished:row.finished===true})
  }
  return [...map.values()]
}
$('#file').onchange=async e=>{
  const file=e.target.files[0]
  if(!file)return
  e.target.value=''
  try{
    const rows=JSON.parse(await file.text()),merged=merge(rows)
    const added=merged.length-items.length
    if(!confirm('Новых записей: '+added+'. Перезаписать существующих: '+(rows.length-added)+'?'))return
    filter=migrate(rows[0]).status
    $('#search').value=''
    if(save(merged))dataDialog.close()
  }catch{$('#result').textContent='Проверьте файл. Нужен непустой список в формате JSON с сайта «Просмотр».'}
}
if(items.some(item=>item.status==='Смотрю')){
  items=items.map(migrate)
  if(!save(items))render()
}else render()
