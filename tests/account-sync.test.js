import test from 'node:test';
import assert from 'node:assert/strict';
import {applyChanges,changesBetween,mergeGuest,personalData,documentId} from '../scripts/sync-model.js';
import {AccountSync} from '../scripts/account-sync.js';

const blank = personalData();
const item = (id,name=id)=>({id,name,tool:'glass',date:'2026-12-15T00:00:00Z',data:{rows:[{width:'900'}]}});

test('Guest import preserves account records and deduplicates IDs',()=>{
  const account=personalData({favorites:['glass'],records:[item('one','account')]});
  const guest=personalData({favorites:['glass','steel'],records:[item('one','guest'),item('two')]});
  const result=mergeGuest(account,guest);
  assert.deepEqual(result.favorites,['glass','steel']);
  assert.deepEqual(result.records.map(record=>record.name),['account','two']);
  assert.deepEqual(mergeGuest(result,guest),result);
});

test('Diff creates independent document operations and preserves concurrent additions',()=>{
  const current=personalData({favorites:['glass'],records:[item('a')]});
  const next=personalData({favorites:['steel']});
  const changes=changesBetween(current,next);
  assert.equal(changes.get(documentId('record','a')),null);
  const peer=personalData({favorites:['glass','slope'],records:[item('a'),item('b')]});
  const combined=applyChanges(peer,changes);
  assert.deepEqual(combined.favorites,['slope','steel']);
  assert.deepEqual(combined.records.map(record=>record.id),['b']);
  assert.equal(documentId('record','a/b'),'r-a%2Fb');
});

function fakeFirebase() {
  const subscriptions=new Map();
  const writes=[];
  return {
    watches: subscriptions,writes,db:{},
    firestore:{
      collection:(_,root,uid,folder)=>[root,uid,folder].join('/'),
      onSnapshot:(path,_,callback)=>{
        subscriptions.set(path,callback);
        return ()=>subscriptions.delete(path);
      },
      doc:(path,id)=>path+'/'+id,
      writeBatch:()=>{
        const batch=[];
        return {set:(path,value)=>batch.push({path,value}),delete:path=>batch.push({path,value:null}),commit:async()=>writes.push(...batch)};
      }
    },
    snapshot(uid,entries=[],fromCache=false){
      subscriptions.get(`users/${uid}/workspace`)({metadata:{fromCache,hasPendingWrites:false},docs:entries.map(value=>({data:()=>value}))});
    }
  };
}

test('Account sync keeps pending writes per user and never writes in guest mode',async()=>{
  const memory=new Map(),api=fakeFirebase(),accounts=[];
  const sync=new AccountSync({
    storage:{getItem:key=>memory.get(key),setItem:(key,data)=>memory.set(key,data)},
    onAccount:(user,data)=>accounts.push({user,data}),onStatus(){},onData(){}
  });
  sync.api=api;
  assert.equal(sync.save(personalData({favorites:['glass']})),false);
  sync.selectUser({uid:'one',displayName:'Account A'});
  api.snapshot('one',[],true);
  assert.equal(sync.save(personalData({favorites:['steel']})),true);
  assert.equal(api.writes.length,0);
  sync.selectUser(null);
  sync.selectUser({uid:'two',displayName:'Account B'});
  assert.deepEqual(accounts.at(-1).data,blank);
  api.snapshot('two');
  await sync.flush();
  assert.equal(api.writes.length,0);
  sync.selectUser({uid:'one',displayName:'Account A'});
  assert.deepEqual(accounts.at(-1).data.favorites,['steel']);
  api.snapshot('one');
  await sync.flush();
  assert.deepEqual(api.writes,[{path:'users/one/workspace/f-steel',value:{kind:'favorite',value:'steel'}}]);
  assert.deepEqual([...api.watches.keys()],['users/one/workspace']);
});
