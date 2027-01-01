const fmt=n=>new Intl.NumberFormat("ru-RU",{maximumFractionDigits:6}).format(n);
function splitNumbers(s){return String(s).split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean)}
function calculateLesson(c,v){
  const rows=c.table?.rows||[];
  const hits=rows.map((r,i)=>r[0]===v.key?i:-1).filter(i=>i>=0);
  if(c.id==="flashfilldocs"){
    const data=rows.map(r=>[...r]);
    if(v.mode==="Есть строка без номера")data[2]=["Счёт от 03.12.2026",""];
    if(v.mode==="Два номера в строке")data[2]=["Счёт №00431 / №00432 от 03.12.2026",""];
    const out=data.map(([s])=>{const m=[...s.matchAll(/№(\d+)/g)];return [s,m.length===1?m[0][1]:m.length===0?"Проверить: нет №":"Проверить: два номера"]});
    return {value:out.filter(r=>r[1].startsWith("Проверить")).length+" строк на проверку",description:"Демонстрация правила после №. Сверь номера, особенно ведущие нули и исключения.",hits:out.map((r,i)=>r[1].startsWith("Проверить")?i:-1).filter(i=>i>=0),flashTable:{headers:["A · Документ","B · Предложенный номер"],rows:out}};
  }
  if(c.id==="flattelemetry"){
    const raw=rows.map((r,i)=>String(v["day"+i]??""));
    const nums=raw.map(x=>/^[+-]?\d+(?:[.,]\d+)?$/.test(x.trim())&&Number.isFinite(Number(x.trim().replace(",",".")))?Number(x.trim().replace(",",".")):null);
    const valid=nums.filter(x=>x!==null),complete=valid.length===rows.length;
    const min=complete?Math.min(...valid):null,max=complete?Math.max(...valid):null,diff=complete?max-min:null;
    const status=!complete?(raw.every(x=>x==="")?"Нет данных.":"Неполный ряд или нечисловое значение."):min===max?(max===0?"Все нули — проверить режим.":"Повтор — сверить источник."):"Объём менялся; это не подтверждает исправность.";
    return {value:complete?(min===max?"0 м³":!Number.isFinite(diff)?"Размах вне диапазона":fmt(diff)==="0"?"< 0,000001 м³":fmt(diff)+" м³"):"Проверь данные",description:"Числовых значений: "+valid.length+" из "+rows.length+". "+(complete?"MAX = "+fmt(max)+", MIN = "+fmt(min)+". ":"")+status,flatTable:{headers:[...c.table.headers,"Статус"],rows:rows.map((r,i)=>[r[0],raw[i]===""?"—":nums[i]===null?raw[i]:nums[i],raw[i]===""?"Нет данных":nums[i]===null?"Не число":"Число"]),numeric:[1]}};
  }
  if(c.id==="countblanktelemetry"){
    const values=rows.map((r,i)=>v["day"+i]??""),missing=values.map((x,i)=>x===""?i:-1).filter(i=>i>=0),zeros=values.filter(x=>x!==""&&Number(x)===0).length;
    const valid=values.every(x=>x===""||Number.isFinite(Number(x)));
    if(!valid)return {value:"Проверь данные",description:"В тренажёре допустимо число или пустая ячейка.",blankTable:{headers:[...c.table.headers,"Статус"],rows:[]},hits:[]};
    return {value:String(missing.length),description:"Пропусков: "+missing.length+" из "+rows.length+". Записано нулей: "+zeros+".",hits:missing,blankTable:{headers:[...c.table.headers,"Статус"],rows:rows.map((r,i)=>[r[0],values[i]===""?"—":Number(values[i]),values[i]===""?"Нет данных":Number(values[i])===0?"Записан 0":"Есть значение"]),numeric:[1]}};
  }
  if(c.id==="trimlookup"){
    const raw=String(v.raw??""),clean=raw.replace(/^ +| +$/g,"").replace(/ +/g," "),show=x=>"["+x.replace(/ /g,"·").replace(/\u00a0/g,"⍽")+"]";
    const find=x=>rows.findIndex(r=>r[0].toLowerCase()===x.toLowerCase()),before=find(raw),after=find(clean);
    const volume=i=>i<0?"#N/A":fmt(rows[i][1])+" м³";
    return {value:volume(after),description:"До очистки: "+volume(before)+". После очистки: "+volume(after)+".",hits:after<0?[]:[after],trimTable:{headers:["Этап","Текст","Поиск"],rows:[["A2 — исходный",show(raw),volume(before)],["B2 — TRIM",show(clean),volume(after)]]}};
  }
  if(c.id==="deadlinecalendar"){
    const year=Number(v.year),month=Number(v.month),valid=Number.isInteger(year)&&year>=1901&&year<=9998&&Number.isInteger(month)&&month>=1&&month<=12;
    if(!valid)return {value:"Проверь год и месяц",description:"Год — целое число от 1901 до 9998, месяц — 1–12.",calendar:null};
    const iso=d=>d.toISOString().slice(0,10),prefix=String(year).padStart(4,"0")+"-"+String(month).padStart(2,"0");
    const active=rows.filter(r=>r[0].startsWith(prefix+"-")&&r[3]!==""),counts=new Map();
    for(const r of active)counts.set(r[0],(counts.get(r[0])||0)+1);
    const first=new Date(Date.UTC(year,month-1,1)),start=new Date(first);
    start.setUTCDate(start.getUTCDate()-(first.getUTCDay()+6)%7);
    const dates=Array.from({length:42},(_,i)=>{const d=new Date(start);d.setUTCDate(d.getUTCDate()+i);const date=iso(d),inMonth=d.getUTCMonth()===month-1&&d.getUTCFullYear()===year;return {date,day:d.getUTCDate(),inMonth,count:inMonth?(counts.get(date)||0):0}});
    return {value:active.length+" "+(active.length%100>=11&&active.length%100<=14?"задач":active.length%10===1?"задача":active.length%10>=2&&active.length%10<=4?"задачи":"задач"),description:"Отмеченных дней: "+counts.size+". Полные даты не смешивают месяцы.",calendar:{dates,month,year,table:{headers:c.table.headers,rows:active.map(r=>[r[0].split("-").reverse().join("."),...r.slice(1)])}}}
  }
  if(c.id==="consolidate"){
    const months=v.months==="Январь + Февраль + Март"?["Январь","Февраль","Март"]:["Январь","Февраль"];
    const selected=rows.filter(r=>months.includes(r[0])),districts=[...new Set(selected.map(r=>r[1]))].sort();
    const total=selected.reduce((sum,r)=>sum+r[2],0);
    const valueFor=(district,month)=>{const a=selected.filter(r=>r[1]===district&&r[0]===month);return a.length?a.reduce((s,r)=>s+r[2],0):"—"};
    return {value:fmt(total)+" м³",description:months.length+" диапазона • "+districts.length+" района. Итог по выбранным данным.",consolidateSources:months.map(m=>({headers:["Район",m+", м³"],rows:selected.filter(r=>r[0]===m).map(r=>[r[1],r[2]]),numeric:[1]})),consolidateResult:{headers:["Район",...months],rows:districts.map(d=>[d,...months.map(m=>valueFor(d,m))]),numeric:months.map((_,i)=>i+1)}}
  }
  if(c.id==="textsplit"){
    const split=s=>String(s??"").split(",").filter(x=>x!=="").map(x=>x.replace(/^ +| +$/g,"").replace(/ +/g," "));
    const ids=split(v.codes),nums=split(v.volumes);
    const valid=nums.length>0&&nums.every(x=>/^-?\d+$/.test(x)&&Number.isSafeInteger(Number(x)));
    const total=valid?nums.reduce((s,n)=>s+Number(n),0):NaN;
    return {value:valid&&Number.isSafeInteger(total)?fmt(total)+" м³":"Проверь список объёмов",description:ids.length+" элемент(а/ов) в списке номеров. "+(valid&&Number.isSafeInteger(total)?"Сумма целых объёмов.":"В демонстрации допустимы только целые числа."),splitTable:{headers:["Номер договора (текст)"],rows:ids.map(x=>[x])}};
  }
  if(c.id==="sheetmenu"){
    const views={
      "Главная":{headers:["Раздел","Назначение"],rows:[["Баланс","Поставка и учтённый объём"],["Телеметрия","Суточные показания"],["Договоры","Статусы регистрации"]]},
      "Баланс":{headers:["Зона","Поставка, м³","Учтено, м³"],rows:[["1",50000,43000],["2",40000,37000]],numeric:[1,2]},
      "Телеметрия":{headers:["Узел","Дата","Объём, м³"],rows:[["УУГ-01","01.12",3200],["УУГ-02","01.12",9700]],numeric:[2]},
      "Договоры":{headers:["Договор","Статус"],rows:[["Д-101","Подписан"],["Д-102","На доработке"]]}
    };
    const sheet=Object.hasOwn(views,v.sheet)?v.sheet:"Главная";
    return {value:sheet+"!A1",description:"Открыт лист «"+sheet+"». Нажми «Главная», чтобы вернуться к меню.",menuTable:views[sheet]};
  }
  if(c.id==="reviewrows"){const marked=rows.map((r,i)=>v["r"+(i+1)]==="Да"?i:-1).filter(i=>i>=0);return {value:marked.length+" из "+rows.length,description:"Отмечено проверенных строк: "+marked.length+". Исходные данные не изменены.",hits:marked,reviewTable:{...c.table,rows:rows.map((r,i)=>[...r,marked.includes(i)?"Да":""])}}}
  if(c.id==="xlookup"){const index=rows.findIndex(r=>String(r[1]).toLowerCase()===String(v.contract??"").toLowerCase());return index<0?{value:"Нет в реестре",description:"Точного совпадения нет.",hits:[]}:{value:rows[index][0],description:"Найден договор в B"+(index+2)+", результат из A"+(index+2)+".",hits:[index]}}
  if(c.id==="powerquerycolumns"){const fresh=v.stage==="После обновления"?[...rows,["Д-104","Мельница","2","Январь",1200,"Подписан"]]:rows;const cols=v.columns==="Все столбцы"?[0,1,2,3,4,5]:[0,2,4];const total=fresh.reduce((s,r)=>s+r[4],0);return {value:fmt(total)+" м³",description:fresh.length+" строк, "+cols.length+" столбца(ов).",pqSource:{...c.table,rows:fresh},pqResult:{headers:cols.map(i=>c.table.headers[i]),rows:fresh.map(r=>cols.map(i=>r[i])),numeric:[cols.indexOf(4)]}}}
  if(c.id==="reportfilterpages"){const selected=rows.filter(r=>r[0]===v.district),group=new Map();for(const r of selected)group.set(r[1],(group.get(r[1])??0)+r[2]);const sum=selected.reduce((s,r)=>s+r[2],0),all=rows.reduce((s,r)=>s+r[2],0),districts=new Set(rows.map(r=>r[0]));return {value:fmt(sum)+" м³",description:districts.size+" листа • Общий объём "+fmt(all)+" м³.",hits:rows.map((r,i)=>r[0]===v.district?i:-1).filter(i=>i>=0),reportTable:{headers:["Потребитель","Сумма объёма, м³"],rows:[...group.entries(),["Итого",sum]],numeric:[1]}}}
  if(c.id==="lookup"){return hits.length?{value:fmt(rows[hits[0]][1])+" м³",description:"Первое точное совпадение.",hits:[hits[0]]}:{value:"#N/A",description:"Такого ИНН в таблице нет.",hits:[]}}
  if(c.id==="sumif"){return {value:fmt(hits.reduce((s,i)=>s+rows[i][2],0))+" м³",description:hits.length?"Сумма по "+hits.length+" совпадениям.":"Совпадений нет; SUMIF возвращает 0.",hits}}
  if(c.id==="sumifs"){const selected=rows.map((r,i)=>r[0]===v.zone&&r[1]===v.month?i:-1).filter(i=>i>=0);return {value:fmt(selected.reduce((sum,i)=>sum+rows[i][2],0))+" м³",description:selected.length?"Совпало по обоим условиям: "+selected.length+" строк(и).":"Совпадений нет; 0 означает отсутствие подходящих строк.",hits:selected}}
  if(c.id==="countif"){return {value:String(hits.length),description:hits.length? "Число строк с выбранным ИНН.":"В исходном реестре этого ИНН нет.",hits}}
  if(c.id==="if"){const yes=v.status==="Да",raw=yes?v.meter:v.estimate;if(raw===""||!Number.isFinite(Number(raw)))return{value:"Введите объём",description:"Заполни выбранный источник числом."};return{value:fmt(Number(raw))+" м³",description:yes?"Взято из J12: условие верно.":"Взято из K12: условие неверно."}}
  if(c.id==="contracts"){const issued=splitNumbers(v.issued),returned=splitNumbers(v.returned),result=issued.map(x=>[x,returned.filter(y=>y===x).length]),missing=result.filter(x=>x[1]===0).length;return{value:missing+" из "+issued.length,description:"Строк выданных договоров без записи о возврате.",contractRows:result}}
  if(c.id==="centeracross"){
    const mode=v.mode, title=String(v.title??"");
    const merged=mode==="Merge & Center";
    const across=mode==="Center Across Selection";
    return {value:merged?"1 объединённая": "4 отдельные",description:merged?"A1:D1 превращаются в одну объединённую область.":across?"Заголовок в A1 отображается по центру диапазона; B1:D1 остаются отдельными пустыми ячейками.":"Обычное Center выравнивает текст только в пределах A1.",centerPreview:{title,merged,across}};
  }
  if(c.id==="autofit"){const name=String(v.name??"");const width=Math.max(14,[...name].length+2);return{value:width+" ≈ зн.",description:"Приблизительная ширина в знаках для демонстрации. Реальная ширина Excel зависит от шрифта и остальных ячеек столбца.",autoPreview:{name,width}}}
  if(c.id==="autoborders"){const formatRows=[[v.r2,"ООО «Пример»","12 000"],[v.r3,"",""],[v.r4,"",""]];const framed=formatRows.map((r,i)=>String(r[0]??"")!==""?i:-1).filter(i=>i>=0);return {value:framed.length+" из "+formatRows.length,description:"Строки, у которых по условию появляются границы.",formatRows,framed}}
  if(c.id==="pivot"){
    const selected=rows.filter(r=>v.month==="Все"||r[1]===v.month),flipped=v.layout==="Месяц / Район",a=flipped?1:0,b=flipped?0:1,
      rowKeys=[...new Set(selected.map(r=>r[a]))],colKeys=[...new Set(selected.map(r=>r[b]))],
      total=selected.reduce((sum,r)=>sum+r[3],0),sumFor=(rk,ck)=>selected.filter(r=>(rk===null||r[a]===rk)&&(ck===null||r[b]===ck)).reduce((sum,r)=>sum+r[3],0);
    const pivotTable={headers:[flipped?"Месяц":"Район",...colKeys,"Итого"],rows:[...rowKeys.map(rk=>[rk,...colKeys.map(ck=>sumFor(rk,ck)),sumFor(rk,null)]),["Итого",...colKeys.map(ck=>sumFor(null,ck)),total]],numeric:colKeys.map((_,i)=>i+1).concat(colKeys.length+1)};
    return {value:fmt(total)+" м³",description:"Сводный итог по "+selected.length+" строкам. Перестановка полей не меняет сумму.",pivotTable,hits:rows.map((r,i)=>selected.includes(r)?i:-1).filter(i=>i>=0)};
  }
  if(c.id==="copilotcanvas"){
    const selected=rows.filter(r=>v.zone==="Все"||r[0]===v.zone),p=selected.reduce((s,r)=>s+r[1],0),u=selected.reduce((s,r)=>s+r[2],0),d=p-u;
    return {value:p?fmt(Math.round(d/p*10000)/100)+"%":"Не определено",description:"Поставка: "+fmt(p)+" м³; учтено: "+fmt(u)+" м³; разность: "+fmt(d)+" м³.",hits:rows.map((r,i)=>selected.includes(r)?i:-1).filter(i=>i>=0)};
  }
  if(c.id==="subtotal"){
    const eligible=rows.map((r,i)=>{
      const filtered=v.district!=="Все"&&r[0]!==v.district;
      const hidden=i===1&&v.hidden==="Скрыта вручную";
      const included=v.method==="SUM"||(!filtered&&(v.method==="SUBTOTAL(9)"||!hidden));
      return {i,included,visible:!filtered&&!hidden,reason:filtered?"Скрыта фильтром":hidden?"Скрыта вручную":"Видна"};
    });
    const sum=eligible.filter(x=>x.included).reduce((a,x)=>a+rows[x.i][2],0);
    return{value:fmt(sum)+" м³",description:v.method+" считает "+eligible.filter(x=>x.included).length+" из "+rows.length+" строк.",subtotalTable:{headers:[...c.table.headers,"Видимость","Учтена"],rows:rows.map((r,i)=>[...r,eligible[i].reason,eligible[i].included?"Да":"Нет"]),numeric:[2]},hits:eligible.filter(x=>x.included).map(x=>x.i)};
  }
  if(c.id==="slicer"){
    const visible=rows.filter(r=>(v.district==="Все"||r[0]===v.district)&&(v.month==="Все"||r[1]===v.month));
    return{value:fmt(visible.reduce((sum,r)=>sum+r[3],0))+" м³",description:"Видимых строк: "+visible.length+" из "+rows.length+".",slicerTable:{...c.table,rows:visible}};
  }
  if(c.id==="dynamicsearch"){
    const needle=String(v.search??""); let pattern="";
    for(let i=0;i<needle.length;i++){
      const ch=needle[i];
      const literal=x=>x.replace(/[\\^$.*+?()[\]{}|]/g,"\\$&");
      if(ch==="~"&&i+1<needle.length&&"*?~".includes(needle[i+1])){pattern+=literal(needle[++i]);}
      else if(ch==="*")pattern+=".*";else if(ch==="?")pattern+=".";else pattern+=literal(ch);
    }
    const re=new RegExp(pattern,"isu"),selected=rows.map((r,i)=>re.test(r.slice(0,3).join("|"))?i:-1).filter(i=>i>=0);
    return {value:selected.length+" из "+rows.length,description:selected.length?"Найдено строк: "+selected.length+".":"Нет совпадений",hits:selected,searchTable:{...c.table,rows:selected.map(i=>rows[i])}};
  }
  if(c.id==="concat"){return{value:String(v.number)+" — "+String(v.name),description:"Текст из двух ячеек с разделителем."}}

  if(c.id==="xlookupiferror"){
    const inserted=v.layout==="Вставлен столбец «Район»";
    const view=rows.map(r=>inserted?[r[0],"Район "+(Number(String(r[0]).slice(-1))%2+1),r[1],r[2]]:[...r]);
    const headers=inserted?["D · Код объекта","E · Район","F · Узел УИРГ","G · Объём УИРГ, м³"]:c.table.headers;
    const code=String(v.code??"").trim(),index=rows.findIndex(r=>r[0]===code),found=index>=0;
    const vlookup=found?view[index][1]:"#N/A";
    const xl=found?rows[index][1]:"#N/A",result=found?xl:"Нет в УИРГ";
    const cell=n=>String.fromCharCode(69+(inserted?1:0))+(n+2);
    const compare={headers:["Формула","Результат","Что вернула"],rows:[
      ["=VLOOKUP(A2;$D$2:$"+(inserted?"G":"F")+"$6;2;0)",typeof vlookup==="number"?fmt(vlookup):vlookup,found?(inserted?"Столбец E «Район» — неверный результат":"Столбец E «Узел УИРГ»"):"Ошибка #N/A"],
      ["=XLOOKUP(A2;$D$2:$D$6;$"+(inserted?"F":"E")+"$2:$"+(inserted?"F":"E")+"$6;\"Нет в УИРГ\")",result,found?"Столбец "+(inserted?"F":"E")+" «Узел УИРГ» ("+cell(index)+")":"4-й аргумент XLOOKUP: не найдено"]
    ]};
    const same=found&&vlookup===xl;
    return {value:result,description:found?(same?"Обе формулы вернули «"+xl+"».":"После вставки столбца ВПР вернул «"+vlookup+"», а ПРОСМОТРX — «"+xl+"»."):"Кода "+code+" нет в выгрузке: ВПР вернёт #N/A, XLOOKUP через четвёртый аргумент — «Нет в УИРГ».",hits:found?[index]:[],xlTable:{headers,rows:view,numeric:[inserted?3:2]},xlCompare:compare};
  }
  if(c.id==="cleanexport"){
    const samples={
      "Чистое значение":"Объект А",
      "Пробелы по краям":"  Объект А  ",
      "Неразрывный пробел внутри":"Объект\u00a0А",
      "Двойной пробел внутри":"Объект  А",
      "ИНН с ведущим нулём":"  0500000001  ",
      "Номер договора с ведущими нулями":"00120 ",
      "Объём текстом с пробелом":"1 200",
      "Другой объект":"Объект Г"
    };
    const raw=Object.hasOwn(samples,v.dirty)?samples[v.dirty]:samples["Чистое значение"];
    const trimOnly=raw.replace(/^ +| +$/g,"").replace(/ +/g," ");
    const isNumber=v.dirty==="Объём текстом с пробелом";
    const isId=v.dirty==="ИНН с ведущим нулём"||v.dirty==="Номер договора с ведущими нулями";
    const cleaned=isNumber?raw.replace(/[\s\u00a0]/g,""):trimOnly.replace(/\u00a0/g," ").replace(/^ +| +$/g,"").replace(/ +/g," ");
    const show=x=>"["+x.replace(/ /g,"·").replace(/\u00a0/g,"⍽")+"]";
    const codes=x=>[...x].map(ch=>ch===" "?"32":ch==="\u00a0"?"160":null).filter(Boolean).join(", ")||"нет пробелов";
    const find=x=>rows.findIndex(r=>String(r[0]).toLowerCase()===String(x).toLowerCase());
    const before=find(raw),after=find(cleaned);
    const vol=i=>i<0?"#N/A":fmt(rows[i][1])+" м³";
    const cleanTable={headers:["Этап","Значение","Коды пробелов","Поиск в справочнике"],rows:[
      ["A2 — из выгрузки",show(raw),codes(raw),vol(before)],
      ["Только TRIM",show(trimOnly),codes(trimOnly),vol(find(trimOnly))],
      [isNumber?"VALUE после удаления пробелов":"SUBSTITUTE + TRIM",show(cleaned)+(isNumber?" → число "+cleaned:isId?" → текст":""),codes(cleaned),vol(after)]
    ]};
    return {value:cleaned,description:"До очистки: "+vol(before)+". После очистки: "+vol(after)+". "+(after<0?"Совпадения нет и после очистки — такого значения нет в справочнике.":before<0?"Теперь совпадение найдено.":"Значение совпадало и до очистки.")+(isId?" Это идентификатор: только очистка текста, ведущие нули сохранены. VALUE здесь не применяется.":isNumber?" Это объём: с помощью VALUE текст преобразован в число.":""),cleanFormula:isNumber?"=VALUE(SUBSTITUTE(SUBSTITUTE(A2;CHAR(160);\"\");\" \";\"\"))":c.formula,hits:after<0?[]:[after],cleanTable};
  }
  if(c.id==="telemetryanomalies"){
    const series={
      "Нормальный ряд":[118,125,121,130,119,127,123,122],
      "Нули":[118,0,121,0,119,127,123,122],
      "Плоский ряд":[120,120,120,120,120,120,120,120],
      "Выброс":[118,125,121,410,119,127,123,122],
      "Пропуски":[118,"",121,130,"",127,123,122],
      "Большинство дней — нули":[0,0,45,0,0,60,0,0]
    };
    const name=Object.hasOwn(series,v.scenario)?v.scenario:"Нормальный ряд",vals=series[name];
    const nums=vals.filter(x=>x!==""),sorted=[...nums].sort((a,b)=>a-b),n=sorted.length;
    const median=n?(n%2?sorted[(n-1)/2]:(sorted[n/2-1]+sorted[n/2])/2):null;
    const zeros=vals.filter(x=>x!==""&&x===0).length,blanks=vals.filter(x=>x==="").length;
    const complete=nums.length===vals.length;
    const flat=complete&&n>0&&Math.max(...nums)===Math.min(...nums);
    const applicable=median!==null&&median>0;
    const limit=applicable?2*median:null;
    const spikes=vals.map((x,i)=>x!==""&&limit!==null&&x>limit?i:-1).filter(i=>i>=0);
    const flags=[];
    if(blanks)flags.push("пропуски: "+blanks);
    if(zeros)flags.push("нули: "+zeros);
    if(flat)flags.push(Math.max(...nums)===0?"все нули":"расчётное, без динамики");
    if(spikes.length)flags.push("выбросы: "+spikes.length);
    const value=flat&&!zeros?"Ровный ряд — проверь, не расчётное ли начисление":flags.length?"Проверить":"Без явных аномалий";
    const status=i=>{const x=vals[i];if(x==="")return "Пропуск";if(x===0)return "Ноль";if(spikes.includes(i))return "Выброс";if(flat)return "Одинаковое значение";return "—";};
    return {value,description:name+". Нули (COUNTIF): "+zeros+". Пропуски (COUNTBLANK): "+blanks+". "+(complete?"MAX = "+fmt(Math.max(...nums))+", MIN = "+fmt(Math.min(...nums))+(flat?": одинаковые значения — повод проверить источник, но не доказательство расчётного начисления.":"."):"Ряд неполный, плоский ряд не проверяется.")+" Медиана: "+(median===null?"—":fmt(median))+" м³. "+(applicable?"Порог 2 × медиана: "+fmt(limit)+" м³. Выбросов: "+spikes.length+".":"Медиана 0 — порог не применим. Выбросы не определялись."),
      hits:[...new Set([...vals.map((x,i)=>x===""||x===0?i:-1).filter(i=>i>=0),...spikes])],
      anomalyTable:{headers:["A · Дата","B · Объём, м³","Проверка"],rows:rows.map((r,i)=>[r[0],vals[i]===""?"—":vals[i],status(i)]),numeric:[1]}};
  }
  if(c.id==="deadlinestatus"){
    const isMeter=v.kind==="Поверка прибора";
    const target=isMeter?"D2":"B2";
    const statusFormula='=IF('+target+'<TODAY();"Просрочено";IF('+target+'-TODAY()<30;"< 30 дней";IF('+target+'-TODAY()<90;"< 90 дней";"В норме")))';
    const deadlineFormulas=isMeter?{headers:["Ячейка","Формула поверки"],rows:[["D2 — следующая поверка","=EDATE(B2;C2)"],["E2 — статус поверки",statusFormula]]}:{headers:["Ячейка","Формула договора"],rows:[["E2 — статус договора",statusFormula]]};
    const dateLabel=isMeter?"B2 · Дата последней поверки":"B2 · Дата окончания договора";
    const s=String(v.date??"");
    const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if(!m)return {value:"Укажи дату",description:"Выбери дату в поле.",deadlineTable:{headers:["Показатель","Значение"],rows:[]},deadlineFormulas,dateLabel};
    const y=+m[1],mo=+m[2],d=+m[3];
    const check=new Date(y,mo-1,d);
    if(check.getFullYear()!==y||check.getMonth()!==mo-1||check.getDate()!==d)return {value:"Укажи дату",description:"Такой даты нет.",deadlineTable:{headers:["Показатель","Значение"],rows:[]},deadlineFormulas,dateLabel};
    const dim=(yy,mm)=>new Date(yy,mm,0).getDate();
    const addMonths=(yy,mm,dd,k)=>{const t=yy*12+(mm-1)+k,ny=Math.floor(t/12),nm=t%12+1;return [ny,nm,Math.min(dd,dim(ny,nm))]};
    const meter=v.kind==="Поверка прибора",months=Number(v.interval)||0;
    const [dy,dm,dd]=meter?addMonths(y,mo,d,months):[y,mo,d];
    const now=new Date(),today=[now.getFullYear(),now.getMonth()+1,now.getDate()];
    const serial=(yy,mm,dd)=>Math.round(Date.UTC(yy,mm-1,dd)/86400000);
    const left=serial(dy,dm,dd)-serial(...today);
    const status=left<0?"Просрочено":left<30?"< 30 дней":left<90?"< 90 дней":"В норме";
    const f=(yy,mm,dd)=>String(dd).padStart(2,"0")+"."+String(mm).padStart(2,"0")+"."+yy;
    const eom=f(dy,dm,dim(dy,dm));
    const rowsOut=[["Сегодня (TODAY)",f(...today)]];
    if(meter)rowsOut.push(["B2 · Последняя поверка",f(y,mo,d)],["C2 · Интервал, месяцев",String(months)],["D2 · Следующая поверка (EDATE)",f(dy,dm,dd)]);
    else rowsOut.push(["B2 · Окончание договора",f(dy,dm,dd)]);
    rowsOut.push(["Конец месяца срока (EOMONTH)",eom],["Дней до срока",String(left)],["E2 · Статус",status]);
    return {value:status,description:(meter?"Следующая поверка "+f(dy,dm,dd)+". ":"Окончание договора "+f(dy,dm,dd)+". ")+(left<0?"Срок прошёл "+(-left)+" дн. назад.":"Осталось дней: "+left+".")+" Расчёт на "+f(...today)+".",deadlineTable:{headers:["Показатель","Значение"],rows:rowsOut},deadlineFormulas,dateLabel};
  }
  if(c.id==="memolists"){
    const t=Number(String(v.threshold??"").replace(",","."));
    if(String(v.threshold??"").trim()===""||!Number.isFinite(t))return {value:"Укажи порог",description:"Порог должен быть числом.",memoFiltered:{headers:c.table.headers,rows:[]},memoUnique:[...new Set(rows.map(r=>r[1]))],memoJoin:rows.filter(r=>r[1]===v.party&&r[3]!=="").map(r=>r[3]).join(", ")||"Нет договоров",memoParty:v.party,hits:[]};
    const hits=rows.map((r,i)=>r[2]>t?i:-1).filter(i=>i>=0);
    const uniq=[...new Set(rows.map(r=>r[1]))];
    const contracts=rows.filter(r=>r[1]===v.party&&r[3]!=="").map(r=>r[3]);
    const joined=contracts.join(", ");
    return {value:hits.length?hits.length+" "+(hits.length%100>=11&&hits.length%100<=14?"узлов":hits.length%10===1?"узел":hits.length%10>=2&&hits.length%10<=4?"узла":"узлов"):"Нет узлов выше порога",description:(hits.length?"Небаланс выше "+fmt(t)+" м³: "+hits.map(i=>rows[i][0]).join(", ")+".":"Ни один узел не превышает "+fmt(t)+" м³.")+" Контрагентов без повторов: "+uniq.length+". Договоры «"+v.party+"»: "+(joined||"Нет договоров")+".",hits,memoFiltered:{headers:c.table.headers,rows:hits.map(i=>rows[i]),numeric:[2]},memoUnique:uniq,memoJoin:joined||"Нет договоров",memoParty:v.party};
  }
  if(c.id==="powerqueryfolder"){
    const jan=rows.map(r=>[...r]);
    const feb=[["Зона_1_февраль.xlsx","1","Д-101",3600],["Зона_1_февраль.xlsx","1","Д-102",4900]];
    const blanks=v.stage==="С пустыми строками до очистки";
    let files=[["Зона_1_январь.xlsx",2],["Зона_2_январь.xlsx",2]];
    let data=[...jan];
    if(v.stage==="Февраль: добавлен 3-й файл"){files=[...files,["Зона_1_февраль.xlsx",2]];data=[...jan,...feb];}
    const source=blanks?[jan[0],jan[1],["","","",""],jan[2],["","","",""],jan[3]]:data;
    if(blanks)files=[["Зона_1_январь.xlsx",2],["Зона_2_январь.xlsx",2]];
    const total=data.reduce((s,r)=>s+r[3],0);
    return {value:fmt(total)+" м³",description:"Файлов в папке: "+files.length+". Строк в результате: "+data.length+(blanks?". Пустые строки удалены: 2.":".")+" Следующий месяц: положи файл в папку и нажми «Обновить всё».",folderFiles:{headers:["Файл в папке","Строк данных"],rows:files,numeric:[1]},folderSource:{headers:c.table.headers,rows:source,numeric:[3]},folderResult:{headers:c.table.headers,rows:data,numeric:[3]}};
  }
  return {value:"",description:""}
}
function calculate(c,v){
  const r=calculateLesson(c,v);
  if(c.id==="xlookupiferror")r.copyFormulas=[{label:"",formula:r.xlCompare.rows[1][0]}];
  if(c.id==="cleanexport")r.copyFormulas=[{label:"",formula:r.cleanFormula}];
  if(c.id==="deadlinestatus")r.copyFormulas=r.deadlineFormulas.rows.map(([label,formula],i)=>({label,cell:v.kind==="Поверка прибора"&&i===0?"D2":"E2",formula}));
  return r;
}
function matches(c,query="",filter="all",favorites=[]){const text=[c.title,c.short,c.fn,c.group,c.keywords,c.summary].join(" ").toLowerCase().replace(/ё/g,"е");return (filter==="all"||filter===c.group||filter==="Избранное"&&favorites.includes(c.id))&&query.toLowerCase().replace(/ё/g,"е").trim().split(/\s+/).every(word=>text.includes(word))}
if(typeof module!=="undefined")module.exports={calculate,matches};


// Lesson 34: preview only; VBA runs in desktop Excel.
const previousCalculateForEmptyRows = calculate;
calculate = function(c,v) {
  if(c.id !== 'removeblankrows') return previousCalculateForEmptyRows(c,v);
  const data = [[2,'Д-101',3200],[3,'',''],[4,'Д-102',0],[5,'','']];
  if(v.mode === 'Ноль вместо пустоты') data[1][2] = 0;
  if(v.mode === 'Формула вместо пустоты') data[1][2] = '="" (формула)';
  c.table.rows = data;
  const hits = data.map((r,i) => r.slice(1).every(x=>x==='') ? i : -1).filter(i=>i>=0);
  return {value: hits.length+' к удалению', description:'Останется строк данных: '+(data.length-hits.length)+'. Ноль и формула остаются.', hits, copyFormulas:[{label:'Код VBA',formula:c.formula}]};
};
if(typeof module!=='undefined') module.exports={calculate,matches};

// Daily lesson 35: cost at different prices
const previousCalculateForCost = calculate;
calculate = function(c,v) {
  if(c.id !== 'sumproductcost') return previousCalculateForCost(c,v);
  const prices = v.scenario === 'Единая цена' ? [9115.96,9115.96,9115.96] : [9115.96,9200,9050];
  if(v.scenario === 'Нет цены в строке 3') prices[1] = '';
  const volumes=[3,2,5];
  c.table.rows = volumes.map((n,i)=>['Зона '+(i+1),n,prices[i]]);
  if(prices.some(p=>p==='')) return {value:'Проверь цену',description:'В C3 нет цены. Итог не показан: пустое значение нельзя считать подтверждённым нулём.'};
  const total=volumes.reduce((s,n,i)=>s+n*prices[i],0);
  return {value:new Intl.NumberFormat('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2}).format(total)+' ₽',description:'Сумма трёх произведений: '+volumes.map((n,i)=>n+' × '+fmt(prices[i])).join(' + ')+'.'};
};
if(typeof module!=='undefined') module.exports={calculate,matches};
