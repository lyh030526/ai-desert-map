// 시험 화면 /new/: AI 여섯 곳의 지역 답변을 모아 '딱 한 곳'을 고르는 새 서비스. build.mjs가 끝날 때 부른다
import fs from 'node:fs';
const P='data/raw/';const regs=JSON.parse(fs.readFileSync(P+'regions.json')).regions,by=Object.fromEntries(regs.map(r=>[r.id,r])),bs=Object.fromEntries(regs.map(r=>[r.slug,r]));
const S={서울특별시:'서울',부산광역시:'부산',대구광역시:'대구',인천광역시:'인천',광주광역시:'광주',대전광역시:'대전',울산광역시:'울산',세종특별자치시:'세종',경기도:'경기',강원특별자치도:'강원',충청북도:'충북',충청남도:'충남',전북특별자치도:'전북',전라남도:'전남',경상북도:'경북',경상남도:'경남',제주특별자치도:'제주'};
const M=['anthropic','google/gemini','openai','google-ai-overview','naver-ai-mode','naver'];const ids=new Set();const Q={},R={};let week='',split=0,tie=0,abst=0,n=0;
const K=[];// 이름에 메뉴 말이 들어간 가게: [낱말, 업종 정규식, 이름 정규식]
const MENU=JSON.parse(fs.readFileSync('src/new/menu.json'));
const files=fs.readdirSync(P+'region');const order=JSON.parse(fs.readFileSync(P+'region/'+files[0])).models.map(m=>m.model_id);
for(const f of files){const q=JSON.parse(fs.readFileSync(P+'region/'+f)),[cat,rs]=q.question.slug.split('--'),r=bs[rs];const t=q.question.text.replace(/ 추천해 줘$/,'').split(' ');const place=t[0],what=t.slice(1).join(' ');week=q.week_start>week?q.week_start:week;
 q.models.forEach(m=>ids.add(m.model_id));
 const nm=new Map(),mk=s=>s.replace(/\([^)]*\)/g,'').replace(/\s+/g,'').toLowerCase();const m4={};for(const [id,,m] of q.cells)m4[id]=(m4[id]||0)+m;
 let ans=0;for(const a of q.responses){const i=order.indexOf(a.model_id);if(i<0)continue;if(a.entities.length)ans|=1<<i;for(const [id,name] of a.entities){const k=mk(name),o=nm.get(k)??{n:name,b:0,ids:new Set()};o.b|=1<<i;o.ids.add(id);nm.set(k,o)}}
 const L=[...nm.values()].map(o=>({...o,v:o.b.toString(2).replace(/0/g,'').length,m:[...o.ids].reduce((a,i)=>a+(m4[i]||0),0)})).sort((a,b)=>b.v-a.v||b.m-a.m);
 if(!L.length)continue;n++;for(const o of L)if(MENU.some(([,c,re])=>cat===c&&new RegExp(re).test(o.n.replace(/\s/g,''))))K.push([o.n,o.b,o.m,rs,cat,ans]);{const now=new Set(L.flatMap(o=>[...o.ids]));for(const [id,name] of q.entities){if(now.has(id)||!MENU.some(([,c,re])=>cat===c&&new RegExp(re).test(name.replace(/\s/g,''))))continue;let b=0,m=0;for(const [e,mo,k] of q.cells)if(e===id&&k>0&&order.includes(mo)){b|=1<<order.indexOf(mo);m+=k}if(b)K.push([name,b,m,rs,cat,63,1])}}if(L[0].v<3)split++;if(L[1]&&L[0].v>=3&&L[0].v===L[1].v)tie++;if(ans!==63)abst++;
 R[rs]??=[place,S[(r.level==='sido'?r:by[r.parent_id])?.name_ko]??'',r.level==='sido'?0:1];(Q[rs]??={})[cat]=[what,ans,L.length,L.slice(0,10).map(o=>[o.n,o.b,o.m])];}
const pl=JSON.parse(fs.readFileSync('dist/data/places.json')),RC=JSON.parse(fs.readFileSync('data/region.json')).regions,GJ=['12210','12240','12270','12300','12330'];
const code={};for(const lv of [1,0])for(const k in R)if(R[k][2]===lv)for(const c of RC[k].codes)(code[c]??=[]).push(k);
const G=[],gi={},T={};for(const p of pl)if(!p[3]){gi[p[2]]=G.length;G.push([p[0],GJ.includes(p[2])?'광주':S[p[1]]??'전남',code[p[2]]??[],0,0,0])}
for(const p of pl)if(p[3]&&p[4]!=null){const i=gi[p[2]];if(i==null)continue;G[i][3]+=p[4];G[i][4]+=p[5];G[i][5]++;const l=(T[p[0]]??=[]);if(!l.includes(i))l.push(i)}
for(const g of G){const n=g.pop()||1;g[3]=+(g[3]/n).toFixed(3);g[4]=+(g[4]/n).toFixed(3)}
const A={};for(const r of regs)if(R[r.slug])A[r.slug]=r.aliases??[];
fs.mkdirSync('dist/new',{recursive:true});
fs.writeFileSync('dist/new/index.html',fs.readFileSync('src/new/page.html','utf8').replaceAll('__SITE__',(process.env.SITE_URL||'').replace(/\/$/,'')).replace('__WEEK__',week.split('-').map(Number).map((v,i)=>v+'년월일'[i]).join(' ')).replace('__DATA__',()=>JSON.stringify({week,R,Q,G,T,A,K,MENU}).replace(/</g,'\\u003c')));
console.log(`dist/new/ 질문 ${n}개, 지역 ${Object.keys(R).length}곳, ${week} 주`);
