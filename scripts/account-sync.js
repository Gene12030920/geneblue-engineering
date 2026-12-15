import {firebaseConfig} from './firebase-config.js';
import {applyChanges,changesBetween,dataFromEntries,personalData} from './sync-model.js';

const MAX_BATCH = 25;
export const accountAvailable = Boolean(firebaseConfig?.projectId && firebaseConfig?.apiKey && firebaseConfig?.appId && firebaseConfig?.authDomain);
const authMessage = error => ({
  'auth/popup-blocked':'瀏覽器擋住登入視窗。請允許彈出視窗後重試。',
  'auth/popup-closed-by-user':'已關閉登入視窗，可以再試一次。',
  'auth/network-request-failed':'網路無法連線。你仍可在訪客模式使用工具。',
  'auth/unauthorized-domain':'這個網站的網域尚未加到 Firebase 登入設定。'
}[error?.code] ?? '目前無法登入 Google，請稍後再試。');

async function loadFirebase() {
  const [app,auth,firestore]=await Promise.all([
    import('https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js'),
    import('https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js')
  ]);
  const firebase=app.initializeApp(firebaseConfig);
  return {auth,firestore,identity:auth.getAuth(firebase),db:firestore.getFirestore(firebase)};
}

export class AccountSync {
  constructor({storage,onAccount,onData,onStatus,connect=loadFirebase}) {
    this.storage=storage;
    this.onAccount=onAccount;
    this.onData=onData;
    this.onStatus=onStatus;
    this.connect=connect;
    this.current=null;
  }

  start() {
    this.connection ??= this.connect().then(api=>{
      this.api=api;
      api.auth.onAuthStateChanged(api.identity,user=>this.selectUser(user));
      return api;
    }).catch(error=>{
      this.connection=null;
      throw error;
    });
    return this.connection;
  }

  async signIn() {
    try {
      const api=await this.start();
      await api.auth.signInWithPopup(api.identity,new api.auth.GoogleAuthProvider());
    } catch(error) {throw Error(authMessage(error));}
  }

  async signOut() {
    if (this.api) await this.api.auth.signOut(this.api.identity);
  }

  get ready() { return this.current?.connected===true; }

  key(uid) {
    return `geneblue-account:${firebaseConfig?.projectId??'test'}:${uid}`;
  }

  selectUser(user) {
    if (this.current?.uid===user?.uid) return;
    this.current?.stop?.();
    this.current=null;
    if (!user) {
      this.onAccount(null);
      return;
    }
    let cached;
    try {cached=JSON.parse(this.storage?.getItem(this.key(user.uid))??'null');} catch {cached=null;}
    const {firestore,db}=this.api;
    const account={
      uid:user.uid,collection:firestore.collection(db,'users',user.uid,'workspace'),
      base:personalData(cached?.base),pending:new Map(cached?.pending??[]),writing:false,connected:false
    };
    this.current=account;
    this.onAccount({label:user.displayName || user.email || 'Google 帳號'},applyChanges(account.base,account.pending));
    this.onStatus('正在讀取雲端資料');
    account.stop=firestore.onSnapshot(account.collection,{includeMetadataChanges:true},snapshot=>{
      if (this.current!==account || snapshot.metadata.hasPendingWrites) return;
      if(snapshot.metadata.fromCache) {
        if(!account.connected) this.onStatus('目前顯示此裝置的帳號資料，等待連線');
        return;
      }
      account.connected=true;
      account.base=dataFromEntries(snapshot.docs.map(doc=>doc.data()));
      this.persist(account);
      this.onData(applyChanges(account.base,account.pending));
      this.onStatus(account.pending.size?'等待同步':'已同步');
      this.flush();
    },()=>{
      if(this.current===account) this.onStatus('無法讀取雲端資料，變更會保留在此瀏覽器');
    });
  }

  persist(account) {
    try {
      if(!this.storage) return false;
      this.storage.setItem(this.key(account.uid),JSON.stringify({base:account.base,pending:[...account.pending]}));
      return true;
    } catch {return false;}
  }

  save(next) {
    const account=this.current;
    if(!account) return false;
    const changes=changesBetween(applyChanges(account.base,account.pending),personalData(next));
    if (!changes.size) return true;
    for(const [id,value] of changes) account.pending.set(id,value);
    const saved=this.persist(account);
    this.onStatus('等待同步');
    this.flush();
    return saved;
  }

  async flush() {
    const account=this.current;
    if(!account?.connected || account.writing || !account.pending.size) return;
    const {firestore,db}=this.api;
    account.writing=true;
    this.onStatus('正在同步');
    let failed=false;
    try {
      const remaining=[...account.pending].slice(0,MAX_BATCH);
      const batch=firestore.writeBatch(db);
      for(const [id,value] of remaining) {
        const ref=firestore.doc(account.collection,id);
        if(value===null) batch.delete(ref);
        else batch.set(ref,value);
      }
      await batch.commit();
      account.base=applyChanges(account.base,remaining);
      for(const [id,value] of remaining) if(account.pending.get(id)===value) account.pending.delete(id);
      this.persist(account);
    } catch {
      failed=true;
      if(this.current===account) this.onStatus('同步失敗，變更會保留在此瀏覽器');
    } finally {
      account.writing=false;
      if(this.current===account&&!failed) {
        this.onStatus(account.pending.size?'等待同步':'已同步');
        this.flush();
      }
    }
  }
}
