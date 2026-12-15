/* Regressao: filtro de PI seleciona contratos, nao fatias dos valores. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const dir=process.argv[2]||'.';
const window={},document={addEventListener(){}};
const context=vm.createContext({window,document,console});
for(const name of ['contracts-data.js','contracts-panel.js']){
  vm.runInContext(fs.readFileSync(path.join(dir,name),'utf8'),context,{filename:name});
}
const root=window.CABW_CONTRACTS_DATA,t=window.CABW_CONTRACTS_PANEL_TEST;
assert.equal(root.meta.criterioPiContrato,'DIGITO_PI_V1');
const blank={numero:[],empresa:[],unidade:[],gc:[],ordenador:[],acao:[],moeda:[],status:[],valueRange:[],search:'',pi:[]};
const id=r=>String(r.contrato);
const unknown='PI não identificado';
const po=r=>root.poDetails[id(r)]||[];
const expectedPis=r=>new Set(po(r).map(p=>String(p.planoInterno||'').trim()||unknown));
for(const cat of ['administrativos','finalisticos']){
  const rows=root.records.filter(r=>r.category===cat);
  const options=Array.from(t.contractPiOptions(rows));
  const expectedOpts=new Set(rows.flatMap(r=>Array.from(expectedPis(r))));
  assert.equal(new Set(options).size,options.length);
  assert.equal(options.length,expectedOpts.size);
  options.forEach(pi=>assert(expectedOpts.has(pi)));
  assert.equal(rows.filter(r=>t.rowMatches(r,blank,cat)).length,rows.length);
  function check(pis){
    const expected=rows.filter(r=>pis.some(pi=>expectedPis(r).has(pi)));
    const actual=rows.filter(r=>t.rowMatches(r,{...blank,pi:pis},cat));
    assert.deepEqual(actual.map(id),expected.map(id));
    assert.equal(new Set(actual.map(id)).size,actual.length);
    const a=t.agg(actual);
    for(const [key,field] of [['value','valorContrato'],['paid','totalEmpenhadoUsd'],['billed','totalFaturadoUsd']]){
      assert.equal(a[key],expected.reduce((s,r)=>s+Number(r[field]||0),0));
    }
    assert.equal(t.poRowsForContracts(actual).length,expected.reduce((s,r)=>s+new Set(po(r).map(p=>p.po)).size,0));
    t.contractActionExecution(actual);
    if(actual.length){
      const empresa=actual[0].empresa;
      assert.deepEqual(rows.filter(r=>t.rowMatches(r,{...blank,pi:pis,empresa:[empresa]},cat)).map(id),actual.filter(r=>r.empresa===empresa).map(id));
    }
  }
  options.forEach(pi=>check([pi]));
  if(options.length)check(options);
  const multiple=rows.find(r=>Array.from(expectedPis(r)).filter(pi=>pi!==unknown).length>1);
  if(multiple)check(Array.from(expectedPis(multiple)).filter(pi=>pi!==unknown));
  console.log(cat+': '+options.length+' opções validadas, filtros e totais coerentes.');
}
