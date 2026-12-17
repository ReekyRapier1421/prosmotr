const $=s=>document.querySelector(s)
const form=$('#entry'),editor=$('#editor'),dataDialog=$('#data'),list=$('#list')
const statuses=['Все',...Array.from(form.elements.status.options,o=>o.value)]
const fields=['title','kind','status','progress','next','release','notes','source','checked']
const key='prosmotr.v1'
let items=JSON.parse(localStorage.getItem(key)||'[]'),filter='Все',editing=null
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
function render(){
  const nav=$('nav')
  nav.replaceChildren()
  for(const status of statuses){
    const button=element(nav,'button',status)
    element(button,'span',items.filter(i=>status==='Все'||i.status===status).length)
    button.setAttribute('aria-pressed',status===filter)
    button.onclick=()=>{filter=status;render()}
  }
  list.replaceChildren()
  const query=$('#search').value.trim().toLowerCase()
  for(const item of items){
    if((filter!=='Все'&&filter!==item.status)||!item.title.toLowerCase().includes(query))continue
    const card=element(list,'article','')
    const row=element(card,'div','')
    row.className='row'
    element(row,'b',item.status)
    element(row,'button','Изменить').onclick=()=>openEditor(item)
    element(card,'h2',item.title)
    element(card,'p',[item.kind,item.progress].filter(Boolean).join(' · '))
    if(item.next||item.release||item.status==='Жду продолжения'){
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
  editing=item?.id
  $('#editor h2').textContent=item?'Изменить запись':'Добавить в список'
  $('#remove').hidden=!item
  if(item)for(const field of fields)form.elements[field].value=item[field]
  else form.elements.status.value=filter==='Все'?'Хочу посмотреть':filter
  editor.showModal()
}
$('#add').onclick=()=>openEditor()
$('#search').oninput=render
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close())
form.onsubmit=e=>{
  e.preventDefault()
  const item={id:editing||crypto.randomUUID()}
  for(const field of fields)item[field]=form.elements[field].value.trim()
  const rows=editing?items.map(i=>i.id===editing?item:i):[item,...items]
  if(filter!=='Все')filter=item.status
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
function merge(rows){
  if(!Array.isArray(rows)||!rows.length)throw Error()
  const map=new Map(items.map(i=>[i.id,i])),seen=new Set()
  for(const row of rows){
    if(!row||typeof row.id!=='string'||!row.id||seen.has(row.id)||
      fields.some(k=>typeof row[k]!=='string')||!row.title.trim()||
      !statuses.slice(1).includes(row.status)||!['Фильм','Сериал'].includes(row.kind)||
      (row.source&&!['https:','http:'].includes(new URL(row.source).protocol)))throw Error()
    seen.add(row.id)
    map.set(row.id,Object.fromEntries(['id',...fields].map(k=>[k,row[k]])))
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
    filter='Все'
    $('#search').value=''
    if(save(merged))dataDialog.close()
  }catch{$('#result').textContent='Проверьте файл. Нужен непустой список в формате JSON с сайта «Просмотр».'}
}
render()
