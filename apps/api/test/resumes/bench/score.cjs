const fs=require('fs');const people=require('./people.cjs');const [,,set,which='new',verbose]=process.argv;
const D='X:/projects/CareerOS/apps/api/dist/resume-profile/';const {ResumeParserService}=require(D+(which==='old'?'old-parser.js':'resume-parser.service.js'));
const s=new ResumeParserService(null);s.logger={log(){},warn(){},error:console.log};
const slug=p=>p.name.toLowerCase().normalize('NFD').replace(/[^a-z]+/g,'-');
const n=x=>String(x??'').normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").replace(/[^\p{L}\p{N}%+]+/gu,' ').trim();
const y=x=>{if(!x)return '';const m='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ').findIndex(k=>new RegExp('\\b'+k,'i').test(x));const Y=/\d{4}/.exec(x)?.[0];return m>=0?`${Y}-${String(m+1).padStart(2,'0')}`:x};
const tot={};const miss=[];const add=(k,ok,f,want,got)=>{const t=tot[k]??={ok:0,all:0};t.all++;if(ok)t.ok++;else miss.push([f,k,want,got])};
const files={};
(async()=>{for(const p of people){if(p.set!==set)continue;for(const f of fs.readdirSync(__dirname+'/files').filter(f=>f.startsWith(p.set+'_'+slug(p)+'_'))){const b0=[tot,miss.length];let r;try{r=await s.parseFile('w',fs.readFileSync(__dirname+'/files/'+f),undefined,f)}catch(e){r={identity:{}};console.log(f,e.message)}
const c=(k,w,g)=>add(k,n(w)===n(g),f,w,g);const before=miss.length;
c('name',p.name,r.identity.fullName);c('email',p.email,r.identity.email);add('phone',(r.links||[]).some(l=>l.url.replace(/\D/g,'')===p.phone.replace(/\D/g,'')),f,p.phone,(r.links||[]).map(l=>l.label).join());add('location',n(r.identity.location)===n(p.loc),f,p.loc,r.identity.location);if(!/ours|jake/.test(f)&&!/_(?:4|b|10)\./.test(f))c('headline',p.head,r.identity.headline);
if(!/jake|_(?:8|10)\./.test(f)&&which!=='old')c('summary',p.sum,r.summary);
const jobs=r.experiences||[];p.jobs.forEach((j,i)=>{const g=jobs[i]||{};c('job title',j[0],g.title);c('employer',j[1],g.company);c('job dates',`${j[3]} ${j[4]??'now'}`,`${y(g.startDate)} ${g.current?'now':y(g.endDate)}`);j[5].forEach((b,k)=>c('job bullets',b,(g.bullets||[])[k]));if((g.bullets||[]).length>j[5].length)add('job bullets',false,f,'no extra bullet',g.bullets.slice(j[5].length))});for(const g of jobs.slice(p.jobs.length))add('invented entries',false,f,'none',JSON.stringify([g.title,g.company]));
const ed=r.education||[];p.edu.forEach((x,i)=>{const g=ed[i]||{};c('school',x[0],g.institution);c('degree',x[1],[g.degree,g.fieldOfStudy].filter(Boolean).join(' '));c('study dates',x[2]+' '+x[3],`${g.startDate} ${g.endDate}`)});for(const g of ed.slice(p.edu.length))add('invented entries',false,f,'none',JSON.stringify([g.institution,g.degree]));
const pr=r.projects||[];p.prj.forEach((x,i)=>{const g=pr[i]||{};c('project name',x[0],g.name);x[1].forEach((b,k)=>c('project bullets',b,(g.bullets||[])[k]))});for(const g of pr.slice(p.prj.length))add('invented entries',false,f,'none','project '+g.name);
const sk=(r.skills||[]).map(x=>n(x.name));p.skl.forEach(x=>add('skills',sk.includes(n(x)),f,x,sk.join(';').slice(0,120)));for(const g of sk.filter(g=>!p.skl.some(x=>n(x)===g)))add('invented entries',false,f,'none','skill '+g);
const cr=r.certifications||[];p.crt.forEach((x,i)=>{const g=cr[i]||{};c('certificate',x[0],g.name);if(x[1])c('certificate issuer',x[1],g.issuer);if(!/ours/.test(f))c('certificate year',x[2],g.issueDate)});for(const g of cr.slice(p.crt.length))add('invented entries',false,f,'none','cert '+g.name);
files[f]=miss.length-before}}
const T=Object.values(tot).reduce((a,t)=>[a[0]+t.ok,a[1]+t.all],[0,0]);console.log(set,which,'OVERALL',(100*T[0]/T[1]).toFixed(2)+'%',T.join('/'),'| files fully right',Object.values(files).filter(x=>!x).length+'/'+Object.keys(files).length);
for(const k in tot)console.log('  ',k.padEnd(20),(100*tot[k].ok/tot[k].all).toFixed(1).padStart(6)+'%',tot[k].ok+'/'+tot[k].all);
const by={};for(const f in files){const k=f.replace(/^.*?_.*?_/,'');(by[k]??=[0,0])[0]+=files[f];by[k][1]++}console.log(Object.entries(by).map(([k,v])=>k+':'+v[0]).join('  '));
if(verbose){const seen={};for(const m of miss){const k=m[0].replace(/^.*?_.*?_/,'')+m[1];if((seen[k]=(seen[k]||0)+1)>+verbose)continue;console.log(m[0],'|',m[1],'| want:',String(m[2]).slice(0,90),'| got:',String(m[3]).slice(0,110))}}})();
