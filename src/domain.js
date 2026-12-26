export const TZ='America/Campo_Grande';
export const escapeHtml = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const validSlug = s => typeof s==='string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s) && s.length<=64;
export function inviteUrl(value) {
 if(typeof value!=='string'||value.length>200)return null;
 try {const u=new URL(value);if(u.protocol!=='https:'||u.hostname!=='chat.whatsapp.com'||u.port||u.username||u.password||u.search||u.hash||!/^\/[A-Za-z0-9_-]{10,100}$/.test(u.pathname))return null;return u.href;} catch{return null;}
}
export const campaignKey = value => typeof value==='string' && /^[a-zA-Z0-9_-]{1,64}$/.test(value)?value:'';
export const clockText = n => String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
export function parseClock(v) {if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(v??''))throw new Error('Horário inválido');return Number(v.slice(0,2))*60+Number(v.slice(3));}
export function integer(v,min,max,label) {if(typeof v!=='string'||!/^\d+$/.test(v))throw new Error(label+' inválido');const n=Number(v);if(!Number.isSafeInteger(n)||n<min||n>max)throw new Error(label+' fora do limite');return n;}
export function textField(v,min,max,label) {if(typeof v!=='string'||v.trim().length<min||v.trim().length>max)throw new Error(label+' inválido');return v.trim();}
export function localParts(date) {const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(date).map(x=>[x.type,x.value]));return {day:['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].indexOf(p.weekday),minute:Number(p.hour)*60+Number(p.minute),date:p.year+'-'+p.month+'-'+p.day};}
export function inWindow(s,date=new Date()) {
 if(!s||!s.enabled||s.start_minute===s.end_minute)return false;
 const {day,minute}=localParts(date);if(day<0||!Number.isFinite(minute))return false;
 const bit=d=>Boolean(s.days_mask & (1<<d));
 if(s.start_minute<s.end_minute)return bit(day)&&minute>=s.start_minute&&minute<s.end_minute;
 return (minute>=s.start_minute&&bit(day))||(minute<s.end_minute&&bit((day+6)%7));
}
export function telegramUrl(value){
 if(typeof value!=='string'||value.length>200)return null;
 try{const u=new URL(value);if(u.protocol!=='https:'||!['t.me','telegram.me'].includes(u.hostname)||u.port||u.username||u.password||u.search||u.hash)return null;
 if(!/^\/(?:\+[A-Za-z0-9_-]{10,64}|joinchat\/[A-Za-z0-9_-]{10,64}|[A-Za-z][A-Za-z0-9_]{4,31})$/.test(u.pathname))return null;return 'https://t.me'+u.pathname;}catch{return null;}
}
export function publicEligible(c){return c.status==='active'&&c.invite_verified===1&&c.admins_confirmed===1&&Boolean(inviteUrl(c.invite_url));}
export const providerKeys=['shopee','mercado-livre','amazon','magalu','lomadee','hotmart','aliexpress'];
export function optionalText(value,max,label){return textField(value??'',0,max,label);}
export function listField(value,max,label){
 const raw=optionalText(value,max,label);
 return [...new Set(raw.split(',').map(x=>x.trim()).filter(Boolean))].join(', ');
}
export function campaignInput(f){
 const slug=f.get('slug');if(!validSlug(slug))throw new Error('Identificador inválido');
 const source=campaignKey(f.get('source')),medium=campaignKey(f.get('medium')),creative=f.get('creative')||'';
 if(!source||!medium||(creative&&!campaignKey(creative)))throw new Error('Código de campanha inválido');
 return {slug,name:textField(f.get('name'),2,100,'Nome'),source,medium,creative,status:'active'};
}
export function communityInput(form,previous){
 const get=k=>form.get(k);const checked=k=>get(k)==='on';
 const slug=previous?.slug??get('slug');if(!validSlug(slug))throw new Error('Identificador inválido');
 const kind=get('kind');if(!['segment','offer'].includes(kind))throw new Error('Tipo inválido');
 const status=get('status');if(!['draft','active','paused','archived'].includes(status))throw new Error('Estado inválido');
 const raw=get('invite_url')||'';const invite=raw?inviteUrl(raw):null;if(raw&&!invite)throw new Error('Convite WhatsApp inválido');
 // Nova URL exige nova confirmação explícita na mesma edição.
 const rawTg=(get('telegram_url')||'').trim();const telegram=rawTg?telegramUrl(rawTg):null;if(rawTg&&!telegram)throw new Error('Convite Telegram inválido');
 const verified=Boolean(invite)&&checked('invite_verified');
 const admins=checked('admins_confirmed');
 if(status==='active'&&(!invite||!verified||!admins))throw new Error('Confirme o convite e os dois administradores antes de ativar');
 const start=get('start');const end=get('end');if(Boolean(start)!==Boolean(end))throw new Error('Preencha ambos os horários ou deixe ambos vazios');
 const a=start?parseClock(start):null,b=end?parseClock(end):null;if(a!==null&&a===b)throw new Error('Horários iguais não são permitidos');
 const optional=(k,min)=>get(k)?integer(get(k),min,100000000,k):null;
 const low=optional('min_price_cents',0),high=optional('max_price_cents',1);if(low!==null&&high!==null&&low>high)throw new Error('Faixa de preço inválida');
 let days=0;for(const d of form.getAll('group_day'))days|=1<<integer(d,0,6,'Dia');
 const providers=form.getAll('provider');if(providers.some(x=>!providerKeys.includes(x)))throw new Error('Provedor inválido');
 const members=get('member_count')?integer(get('member_count'),0,1000000,'Membros'):null;
 const memberDate=get('member_count_at')||null;
 if(members!==null&&(!memberDate||!/^\d{4}-\d{2}-\d{2}$/.test(memberDate)||Number.isNaN(Date.parse(memberDate))||new Date(memberDate).toISOString().slice(0,10)!==memberDate))throw new Error('Data de contagem inválida');
 return {telegram_url:telegram,category_include:listField(get('category_include'),400,'Categorias'),category_exclude:listField(get('category_exclude'),400,'Exclusões'),provider_filter:[...new Set(providers)].sort().join(','),editorial_voice:optionalText(get('editorial_voice'),300,'Tom'),group_rules:optionalText(get('group_rules'),1000,'Regras'),welcome_text:optionalText(get('welcome_text'),1000,'Boas-vindas'),member_count:members,member_count_at:members===null?null:memberDate,slug,name:textField(get('name'),2,80,'Nome'),kind,description:textField(get('description'),5,240,'Descrição'),icon:previous?.icon??'✦',status,invite_url:invite,invite_verified:+verified,admins_confirmed:+admins,featured:+checked('featured'),sort_order:integer(get('sort_order'),0,10000,'Ordem'),min_score:integer(get('min_score'),0,100,'Nota'),daily_limit:integer(get('daily_limit'),1,20,'Limite'),interval_minutes:integer(get('interval_minutes'),15,1440,'Intervalo'),cooldown_hours:integer(get('cooldown_hours'),1,720,'Repetição'),requires_history:+checked('requires_history'),requires_coupon:+checked('requires_coupon'),requires_expiry:+checked('requires_expiry'),min_price_cents:low,max_price_cents:high,start_minute:a,end_minute:b,days_mask:days||null};
}
export function settingsInput(f){
 const days=f.getAll('day');let mask=0;for(const d of days)mask|=1<<integer(d,0,6,'Dia');if(!mask)throw new Error('Escolha ao menos um dia');
 const start=parseClock(f.get('start')),end=parseClock(f.get('end'));if(start===end)throw new Error('Horários iguais não são permitidos');
 const interval=integer(f.get('interval_minutes'),5,60,'Intervalo');if(![5,15,30,60].includes(interval))throw new Error('Intervalo inválido');
 return {enabled:+(f.get('enabled')==='on'),days_mask:mask,start_minute:start,end_minute:end,interval_minutes:interval,monthly_budget_cents:integer(f.get('monthly_budget_cents'),0,10000000,'Orçamento')};
}
