(function(){
  const data=window.MBT_V6_DATA;
  const norm=value=>String(value||'').normalize('NFKC').toLocaleLowerCase('ko-KR').replace(/[\s·.,()_-]/g,'');
  const money=value=>value==null?'—':value>=10000?(value/10000).toLocaleString('ko-KR',{maximumFractionDigits:1})+'조 원':
    value.toLocaleString('ko-KR',{maximumFractionDigits:1})+'억 원';
  const lookup=new Map(data.industries.map(item=>[item.id,item]));
  const members=id=>data.roster.filter(item=>item.industry.id===id);
  const colors=new Map(window.TASTE_INDUSTRIES.map(item=>[item.id,item]));
  if(!colors.has('game'))colors.set('game',{id:'game',name:'게임',color:'#785793',desc:'국내 게임 개발·퍼블리싱 기업의 공개 재무를 비교합니다.'});
  window.TASTE_INDUSTRIES=[...colors.values()].filter(item=>lookup.has(item.id)).map(item=>{
    const updated=lookup.get(item.id);
    return {...item,name:updated.name,revenue:updated.latestRevenueEok,count:updated.companyCount,growth:updated.growth};
  });
  window.TASTE_IND_SALARY=Object.fromEntries(data.industries.map(item=>[item.id,item.salary]));
  window.TASTE_IND_SUBCATS={...window.TASTE_IND_SUBCATS,living:lookup.get('living').subcategories};
  window.TASTE_SUBCAT=Object.fromEntries(data.roster.map(item=>[item.name,item.subcategory||item.industry.detail]));
  const summary={releaseId:data.releaseId,scopeId:data.scopeId,companyCount:data.roster.length,latestFinancialYear:2025,
    totalLatestRevenueEok:data.industries.reduce((total,group)=>total+(group.latestRevenueEok||0),0),industries:data.industries};
  const common={releaseId:data.releaseId,scopeId:data.scopeId};
  const ids=new Map(data.roster.map(item=>[item.publicId,item]));
  const names=new Map();
  for(const item of data.roster){
    for(const alias of [item.name,...item.aliases]){
      if(!names.has(norm(alias)))names.set(norm(alias),item);
    }
  }
  const industry=id=>lookup.get(id)||{latestRevenueEok:null,geo:[]};
  function href(view){
    const {name,id,query}=view||{};
    if(name==='distribution')return '/distribution/';
    if(name==='industry'||name==='company')return '/index.html#/'+name+'/'+encodeURIComponent(id);
    if(name==='apiCompany')return '/index.html#/companies/'+encodeURIComponent(id);
    if(name==='explorer')return '/index.html#/companies'+(query?'?q='+encodeURIComponent(query):'');
    if(name==='story'||name==='methodology')return '/index.html#/'+name;
    return '/index.html';
  }
  function snapshot(file){
    if(file==='site-summary.json')return {...summary,__mbtSource:'v6-review'};
    if(file==='public-roster.json')return {...common,total:data.roster.length,pageCount:1,items:data.roster,__mbtSource:'v6-review'};
    const id=/^industry-(.+)\.json$/.exec(file)?.[1];
    if(id&&lookup.has(id))return {...common,industry:industry(id),items:members(id),__mbtSource:'v6-review'};
    throw new Error('review_snapshot_unavailable');
  }
  function byName(value){return ids.get(value)||names.get(norm(value));}
  async function api(path){
    const url=new URL(path,'https://review.invalid');
    const q=url.searchParams;
    const route=url.pathname.replace('/api/v1/','').split('/').map(decodeURIComponent);
    if(route[0]==='site-summary'){
      const listed=q.get('listed');
      if(listed==null||listed==='')return summary;
      const isListed=listed==='true'||listed==='listed'||listed==='1';
      const industries=data.industries.map(group=>{
        const rows=members(group.id).filter(c=>c.listed===isListed);
        const top=rows.filter(c=>c.representativeRank!=null);
        return {...group,companyCount:rows.length,latestRevenueEok:group.representativeCount?
          top.reduce((sum,c)=>sum+(c.latestFinancials.revenueEok||0),0):null,topCompanies:top.slice(0,3)};
      });
      return {...summary,industries,companyCount:industries.reduce((sum,c)=>sum+c.companyCount,0)};
    }
    if(route[0]==='industries')return route[1]?snapshot('industry-'+route[1]+'.json'):
      {...common,items:data.industries.map(item=>({...item,color:colors.get(item.id)?.color||'#785793'}))};
    if(route[0]==='company-page'){
      const company=byName(q.get('company'));
      if(!company)throw new Error('review_company_unavailable');
      return {...common,company,financials:company.financials,richProfile:data.profiles[company.publicId]||{available:false}};
    }
    if(route[0]==='companies'){
      const company=byName(route[1]);
      if(route[2]==='market-prices'){
        const items=data.prices[company?.publicId]||[];
        return {...common,available:items.length>0,items};
      }
      if(route[2]==='profile')return {...common,company,...(data.profiles[company?.publicId]||{available:false})};
      if(route[1]&&company)return {...common,company,items:company.financials};
      const query=norm(q.get('q'));
      const category=q.get('industry')||q.get('industryId');
      const listed=q.get('listed');
      const matches=data.roster.filter(item=>(!query||[item.name,item.legalName,...item.aliases].some(s=>norm(s).includes(query)))&&
        (!category||item.industry.id===category)&&(!listed||item.listed===(listed==='true'||listed==='listed'||listed==='1')));
      const pageSize=Number(q.get('pageSize'))||50,page=Number(q.get('page'))||1;
      return {...common,total:matches.length,pageCount:Math.ceil(matches.length/pageSize),items:matches.slice((page-1)*pageSize,page*pageSize)};
    }
    if(route[0]==='compare'){
      const items=(q.get('ids')||'').split(',').map(byName).filter(Boolean).map(company=>({company,financials:company.financials}));
      return {...common,items};
    }
    throw new Error('review_endpoint_unavailable');
  }
  function founding(year,meta){
    const date=meta?.foundDate||(year?year+'년':'—');
    return meta?.age==null?date:date+' · 업력 '+meta.age+'년 (2027년 기준)';
  }
  function geography(meta){
    if(meta?.geoStatus==='split'&&meta.foreign+meta.domestic>0){
      const share=meta.foreign/(meta.foreign+meta.domestic)*100;
      return money(meta.foreign)+' ('+share.toFixed(1)+'%) · 국내 '+money(meta.domestic)+' · '+meta.basis;
    }
    if(meta?.geoStatus==='mismatch')return '참고 '+money(meta.foreign)+' · 표시 매출과 범위 차이';
    return meta?.reference||'동일 범위 공시 미확인';
  }
  function tenure(){
    const rows=data.roster.filter(c=>c.reviewMetrics.tenure!=null);
    const byPublicId=Object.fromEntries(rows.map(c=>[c.publicId,{
      publicId:c.publicId,displayName:c.name,fiscalYear:2025,averageTenureYears:c.reviewMetrics.tenure,
      confidence:'confirmed',sourceNote:'V5 사업보고서 직원 현황',
    }]));
    return {meta:{matchedPublicCompanies:rows.length},byPublicId};
  }
  function nps(){
    const byPublicId=Object.fromEntries(data.nps.metrics.map(row=>[row.publicId,row]));
    const monthlyByPublicId={};
    for(const row of data.nps.monthly)(monthlyByPublicId[row.publicId]||=[]).push(row);
    return {meta:data.nps._meta,byPublicId,monthlyByPublicId};
  }
  function companyLabel(name){
    const match=String(name).match(/^(.+?)\(([^()]*)\)$/);
    return match?match[1].trim():name;
  }
  function brandLabel(name){
    const match=String(name).match(/^(.+?)\(([^()]*)\)$/);
    if(!match)return '';
    const descriptor=match[2].trim();
    if(/부문|구 파리크라상|딜러|합산|사업부|전사/.test(descriptor))return '';
    return descriptor;
  }
  window.MBTReview={href,snapshot,api,industry,founding,geography,tenure,nps,companyLabel,brandLabel};
})();
