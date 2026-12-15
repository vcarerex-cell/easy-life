import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet,
  Text, TextInput, View, ActivityIndicator
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';

type SavedLink = {
  id: string;
  title: string;
  url: string;
  platform: string;
  category: string;
  createdAt: string;
};
type Store = { version: 2; links: SavedLink[]; categories: string[] };

const STORE_KEY = '@easy-life/store-v2';
const DEFAULT_CATEGORIES = ['Education','Finance','Health','Technology','Business','Travel','Motivation','Other'];
const C = { bg:'#080D19', panel:'#111B2E', panel2:'#16233A', border:'#263752', blue:'#287BFF', blue2:'#155EEA', text:'#F3F7FF', muted:'#93A4BF', red:'#FF647C', green:'#45D6A0' };

function platformOf(url: string) {
  const h = url.toLowerCase();
  if (h.includes('youtube.com') || h.includes('youtu.be')) return 'YouTube';
  if (h.includes('instagram.com')) return 'Instagram';
  if (h.includes('facebook.com') || h.includes('fb.watch')) return 'Facebook';
  return 'Website';
}
function validUrl(value: string) {
  try { const u = new URL(value); return u.protocol === 'http:' || u.protocol === 'https:'; }
  catch { return false; }
}
function escapeHtml(value: unknown) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c] || c));
}
function message(title: string, body: string) {
  if (Platform.OS === 'web') window.alert(`${title}\n\n${body}`);
  else Alert.alert(title, body);
}

export default function HomeScreen() {
  const [store, setStore] = useState<Store>({version:2, links:[], categories:DEFAULT_CATEGORIES});
  const [ready, setReady] = useState(false);
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Other');
  const [activeCategory, setActiveCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<SavedLink | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState('Other');
  const [newCategory, setNewCategory] = useState('');
  const [showCategory, setShowCategory] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Store;
          if (parsed && Array.isArray(parsed.links)) {
            setStore({version:2, links:parsed.links, categories:Array.from(new Set([...DEFAULT_CATEGORIES, ...(parsed.categories || [])]))});
          }
        }
      } catch (e) { console.error('Storage load error', e); message('Storage error','Saved library could not be loaded.'); }
      finally { setReady(true); }
    })();
  }, []);

  async function persist(next: Store) {
    setStore(next);
    await AsyncStorage.setItem(STORE_KEY, JSON.stringify(next));
  }

  async function saveLink() {
    const clean = url.trim();
    if (!validUrl(clean)) { message('Invalid link','Please enter a complete link beginning with https:// or http://'); return; }
    if (store.links.some(x => x.url.toLowerCase() === clean.toLowerCase())) {
      message('Duplicate link','This link is already saved in your library.'); return;
    }
    const platform = platformOf(clean);
    const item: SavedLink = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2,8)}`,
      title: title.trim() || `${platform} link`,
      url: clean, platform, category,
      createdAt: new Date().toISOString()
    };
    try {
      await persist({...store, links:[item, ...store.links]});
      setUrl(''); setTitle('');
      message('Saved','Your link has been added to My Library.');
    } catch (e) { console.error(e); message('Save failed','Could not save this link on this device.'); }
  }

  async function deleteLink(id: string) {
    const run = async () => { await persist({...store, links:store.links.filter(x=>x.id!==id)}); };
    if (Platform.OS === 'web') { if (window.confirm('Delete this saved link?')) await run(); }
    else Alert.alert('Delete link?','Remove this link from your library?',[
      {text:'Cancel',style:'cancel'},{text:'Delete',style:'destructive',onPress:()=>{run().catch(()=>message('Error','Delete failed.'));}}
    ]);
  }

  function beginEdit(item: SavedLink) {
    setEditing(item); setEditTitle(item.title); setEditCategory(item.category);
  }
  async function saveEdit() {
    if (!editing) return;
    const next = {...store, links:store.links.map(x=>x.id===editing.id?{...x,title:editTitle.trim()||x.title,category:editCategory}:x)};
    await persist(next); setEditing(null);
  }

  async function addCategory() {
    const name = newCategory.trim();
    if (!name) return;
    if (store.categories.some(x=>x.toLowerCase()===name.toLowerCase())) { message('Already exists','That category already exists.'); return; }
    await persist({...store,categories:[...store.categories,name]});
    setNewCategory(''); setShowCategory(false);
  }
  async function removeCategory(name: string) {
    if (DEFAULT_CATEGORIES.includes(name)) { message('Default category','Default categories cannot be removed.'); return; }
    const next = {...store,categories:store.categories.filter(x=>x!==name),links:store.links.map(x=>x.category===name?{...x,category:'Other'}:x)};
    await persist(next);
    if (activeCategory===name) setActiveCategory('All');
  }

  const filtered = useMemo(()=>store.links.filter(x=>
    (activeCategory==='All'||x.category===activeCategory) &&
    (x.title.toLowerCase().includes(search.toLowerCase()) || x.url.toLowerCase().includes(search.toLowerCase()) || x.platform.toLowerCase().includes(search.toLowerCase()))
  ),[store.links,activeCategory,search]);

  async function exportJSON() {
    const payload = JSON.stringify({app:'EASY LIFE',version:2,exportedAt:new Date().toISOString(),categories:store.categories,links:store.links},null,2);
    const filename = `easy-life-backup-${new Date().toISOString().slice(0,10)}.json`;
    if (Platform.OS === 'web') {
      const blob = new Blob([payload],{type:'application/json'});
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click(); URL.revokeObjectURL(a.href);
    } else {
      const path = `${FileSystem.cacheDirectory}${filename}`;
      await FileSystem.writeAsStringAsync(path,payload,{encoding:FileSystem.EncodingType.UTF8});
      await Sharing.shareAsync(path,{mimeType:'application/json',dialogTitle:'EASY LIFE JSON Backup'});
    }
    message('Backup ready','Your JSON backup has been created.');
  }

  async function importJSON() {
    try {
      const picked = await DocumentPicker.getDocumentAsync({type:['application/json','text/plain'],copyToCacheDirectory:true});
      if (picked.canceled || !picked.assets?.[0]) return;
      const text = await FileSystem.readAsStringAsync(picked.assets[0].uri,{encoding:FileSystem.EncodingType.UTF8});
      const parsed = JSON.parse(text);
      const incoming = Array.isArray(parsed) ? parsed : parsed.links;
      if (!Array.isArray(incoming)) throw new Error('Invalid backup format');
      const valid = incoming.filter((x:any)=>x && typeof x.url==='string' && validUrl(x.url));
      const merged = [...store.links];
      let added = 0;
      for (const x of valid) {
        if (merged.some(y=>y.url.toLowerCase()===x.url.toLowerCase())) continue;
        merged.push({id:String(x.id||`${Date.now()}-${Math.random()}`),title:String(x.title||'Imported link'),url:x.url,platform:String(x.platform||platformOf(x.url)),category:String(x.category||'Other'),createdAt:String(x.createdAt||new Date().toISOString())});
        added++;
      }
      const cats = Array.from(new Set([...store.categories,...(Array.isArray(parsed.categories)?parsed.categories:[]),...merged.map(x=>x.category)]));
      await persist({version:2,links:merged,categories:cats});
      message('Import complete',`${added} new links imported. Existing duplicates were skipped.`);
    } catch (e) { console.error(e); message('Import failed','Please select a valid EASY LIFE JSON backup.'); }
  }

  async function exportPDF() {
    if (!store.links.length) { message('Library empty','Save some links before exporting.'); return; }
    setBusy(true);
    try {
      const rows = store.links.map((x,i)=>`<tr><td>${i+1}</td><td>${escapeHtml(x.title)}</td><td>${escapeHtml(x.platform)}</td><td>${escapeHtml(x.category)}</td><td><a href="${escapeHtml(x.url)}">${escapeHtml(x.url)}</a></td></tr>`).join('');
      const html = `<!doctype html><html><head><meta charset="utf-8"><title>EASY LIFE Backup</title><style>@page{size:A4;margin:15mm}body{font-family:Arial;color:#152238;font-size:11px}header{background:#080D19;color:white;padding:22px;border-radius:10px}h1{margin:0;color:#fff}header p{color:#a9c7ff}table{width:100%;border-collapse:collapse;margin-top:20px}th{background:#155EEA;color:white}td,th{padding:8px;border:1px solid #d5deeb;text-align:left;vertical-align:top}a{color:#155EEA;word-break:break-all}</style></head><body><header><h1>EASY LIFE</h1><p>Personal link library backup</p><p>Created: ${escapeHtml(new Date().toLocaleString())} · Total: ${store.links.length}</p></header><table><tr><th>#</th><th>Title</th><th>Platform</th><th>Category</th><th>URL</th></tr>${rows}</table></body></html>`;
      if (Platform.OS === 'web') {
        const w = window.open('','_blank');
        if (!w) throw new Error('Popup blocked. Allow popups for this site.');
        w.document.write(html); w.document.close(); w.focus(); w.print();
      } else {
        const result = await Print.printToFileAsync({html});
        await Sharing.shareAsync(result.uri,{mimeType:'application/pdf',dialogTitle:'EASY LIFE PDF Backup'});
      }
    } catch (e) { console.error(e); message('PDF export failed',String(e)); }
    finally { setBusy(false); }
  }

  async function openLink(link: string) {
    try { await Linking.openURL(link); } catch { message('Cannot open link','Please try again.'); }
  }

  if (!ready) return <View style={s.loading}><ActivityIndicator color={C.blue} size="large"/><Text style={s.muted}>Loading EASY LIFE…</Text></View>;

  return (
    <View style={s.screen}>
      <ScrollView contentContainerStyle={s.container} keyboardShouldPersistTaps="handled">
        <View style={s.topbar}>
          <View><Text style={s.brand}>EASY <Text style={{color:C.blue}}>LIFE</Text></Text><Text style={s.topmeta}>MY PERSONAL LIBRARY</Text></View>
          <View style={s.logo}><Text style={s.logoText}>EL</Text></View>
        </View>

        <View style={s.stats}>
          <View><Text style={s.statNum}>{store.links.length}</Text><Text style={s.statLabel}>SAVED LINKS</Text></View>
          <View><Text style={s.statNum}>{store.categories.length}</Text><Text style={s.statLabel}>CATEGORIES</Text></View>
          <View><Text style={s.statNum}>{new Set(store.links.map(x=>x.platform)).size}</Text><Text style={s.statLabel}>PLATFORMS</Text></View>
        </View>

        <View style={s.panel}>
          <Text style={s.heading}>Save a link</Text>
          <TextInput value={url} onChangeText={setUrl} placeholder="Paste YouTube, Instagram, Facebook or website URL" placeholderTextColor={C.muted} autoCapitalize="none" keyboardType="url" style={s.input}/>
          <TextInput value={title} onChangeText={setTitle} placeholder="Title (optional)" placeholderTextColor={C.muted} style={s.input}/>
          <Text style={s.label}>SAVE TO CATEGORY</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8}}>
            {store.categories.map(x=><Chip key={x} label={x} active={category===x} onPress={()=>setCategory(x)}/>)}
          </ScrollView>
          <Button label="＋  SAVE LINK" onPress={saveLink}/>
        </View>

        <View style={s.rowBetween}><Text style={s.heading}>My Library</Text><Text style={s.muted}>{filtered.length} / {store.links.length}</Text></View>
        <TextInput value={search} onChangeText={setSearch} placeholder="Search title, link or platform…" placeholderTextColor={C.muted} style={s.input}/>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8, paddingBottom:12}}>
          <Chip label="All" active={activeCategory==='All'} onPress={()=>setActiveCategory('All')}/>
          {store.categories.map(x=><Chip key={x} label={x} active={activeCategory===x} onPress={()=>setActiveCategory(x)}/>)}
        </ScrollView>

        {filtered.length===0 ? <View style={s.empty}><Text style={s.emptyTitle}>No saved links yet</Text><Text style={s.muted}>Paste a link above to add it to your library.</Text></View> :
          filtered.map(item=><View key={item.id} style={s.linkCard}>
            <Pressable onPress={()=>openLink(item.url)} style={{flex:1}}>
              <Text style={s.linkTitle}>{item.title}</Text><Text style={s.linkMeta}>{item.platform} · {item.category}</Text><Text style={s.linkUrl} numberOfLines={1}>{item.url}</Text>
            </Pressable>
            <View style={s.actions}><SmallButton label="EDIT" onPress={()=>beginEdit(item)}/><SmallButton label="DELETE" danger onPress={()=>deleteLink(item.id)}/></View>
          </View>)
        }

        <View style={s.panel}>
          <Text style={s.heading}>Backup & Restore</Text>
          <View style={s.actionGrid}><Button label="EXPORT PDF" onPress={exportPDF} secondary/><Button label="EXPORT JSON" onPress={exportJSON} secondary/><Button label="IMPORT JSON" onPress={importJSON} secondary/><Button label="CATEGORIES" onPress={()=>setShowCategory(true)} secondary/></View>
          <Text style={s.note}>Backups contain your saved links, titles and categories. Keep a copy somewhere safe.</Text>
        </View>
        <Text style={s.footer}>EASY LIFE · STORED ON THIS DEVICE</Text>
      </ScrollView>

      <Modal visible={!!editing} transparent animationType="fade" onRequestClose={()=>setEditing(null)}>
        <View style={s.modalShade}><View style={s.modal}>
          <Text style={s.heading}>Edit saved link</Text>
          <TextInput value={editTitle} onChangeText={setEditTitle} placeholder="Link title" placeholderTextColor={C.muted} style={s.input}/>
          <ScrollView horizontal>{store.categories.map(x=><Chip key={x} label={x} active={editCategory===x} onPress={()=>setEditCategory(x)}/>)}</ScrollView>
          <Button label="SAVE CHANGES" onPress={saveEdit}/><SmallButton label="CANCEL" onPress={()=>setEditing(null)}/>
        </View></View>
      </Modal>

      <Modal visible={showCategory} transparent animationType="fade" onRequestClose={()=>setShowCategory(false)}>
        <View style={s.modalShade}><View style={s.modal}>
          <Text style={s.heading}>Manage categories</Text>
          <TextInput value={newCategory} onChangeText={setNewCategory} placeholder="New category name" placeholderTextColor={C.muted} style={s.input}/>
          <Button label="ADD CATEGORY" onPress={addCategory}/>
          <ScrollView style={{maxHeight:260}}>{store.categories.map(x=><View key={x} style={s.catRow}><Text style={s.body}>{x}</Text>{!DEFAULT_CATEGORIES.includes(x)&&<SmallButton label="REMOVE" danger onPress={()=>removeCategory(x)}/>}</View>)}</ScrollView>
          <SmallButton label="CLOSE" onPress={()=>setShowCategory(false)}/>
        </View></View>
      </Modal>
      {busy&&<View style={s.busy}><ActivityIndicator color="#fff"/><Text style={{color:'#fff'}}>Preparing PDF…</Text></View>}
    </View>
  );
}

function Button({label,onPress,secondary=false}:{label:string;onPress:()=>void;secondary?:boolean}) {
  return <Pressable onPress={onPress} style={({pressed})=>[s.button,secondary&&s.buttonSecondary,pressed&&s.pressed]}><Text style={[s.buttonText,secondary&&{color:C.text}]}>{label}</Text></Pressable>;
}
function SmallButton({label,onPress,danger=false}:{label:string;onPress:()=>void;danger?:boolean}) {
  return <Pressable onPress={onPress} style={({pressed})=>[s.smallButton,danger&&{borderColor:'#79364A'},pressed&&s.pressed]}><Text style={{color:danger?C.red:C.muted,fontSize:11,fontWeight:'800'}}>{label}</Text></Pressable>;
}
function Chip({label,active,onPress}:{label:string;active:boolean;onPress:()=>void}) {
  return <Pressable onPress={onPress} style={({pressed})=>[s.chip,active&&s.chipActive,pressed&&s.pressed]}><Text style={{color:active?'#fff':C.muted,fontSize:12,fontWeight:'700'}}>{label}</Text></Pressable>;
}
const s = StyleSheet.create({
  screen:{flex:1,backgroundColor:C.bg},container:{width:'100%',maxWidth:850,alignSelf:'center',padding:20,paddingBottom:50},
  loading:{flex:1,backgroundColor:C.bg,alignItems:'center',justifyContent:'center',gap:12},topbar:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:22},
  brand:{fontSize:27,fontWeight:'900',color:C.text,letterSpacing:-1},topmeta:{fontSize:10,color:C.muted,letterSpacing:2,marginTop:3},
  logo:{width:48,height:48,borderRadius:15,backgroundColor:C.blue,alignItems:'center',justifyContent:'center'},logoText:{color:'#fff',fontSize:17,fontWeight:'900'},
  stats:{flexDirection:'row',justifyContent:'space-between',backgroundColor:C.panel,borderColor:C.border,borderWidth:1,borderRadius:18,padding:18,marginBottom:18},
  statNum:{fontSize:24,fontWeight:'900',color:C.text},statLabel:{fontSize:9,color:C.muted,letterSpacing:1,marginTop:4},
  panel:{backgroundColor:C.panel,borderColor:C.border,borderWidth:1,borderRadius:18,padding:17,marginBottom:20,gap:11},
  heading:{fontSize:18,fontWeight:'900',color:C.text,marginBottom:4},input:{backgroundColor:C.bg,borderColor:C.border,borderWidth:1,borderRadius:11,paddingHorizontal:13,paddingVertical:13,color:C.text,fontSize:14},
  label:{fontSize:10,color:C.muted,fontWeight:'800',letterSpacing:1},button:{backgroundColor:C.blue,borderRadius:11,padding:14,alignItems:'center',justifyContent:'center',marginTop:4},
  buttonSecondary:{backgroundColor:C.panel2,borderWidth:1,borderColor:C.border,flex:1,minWidth:'45%'},buttonText:{color:'#fff',fontWeight:'900',fontSize:12,letterSpacing:.5},
  chip:{paddingHorizontal:13,paddingVertical:9,borderRadius:20,backgroundColor:C.panel2,borderWidth:1,borderColor:C.border,marginRight:6,marginVertical:4},
  chipActive:{backgroundColor:C.blue,borderColor:C.blue},pressed:{opacity:.65,transform:[{scale:.97}]},
  rowBetween:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:10},muted:{color:C.muted,fontSize:12},
  empty:{backgroundColor:C.panel,borderColor:C.border,borderWidth:1,borderRadius:16,padding:24,alignItems:'center',gap:8,marginBottom:18},emptyTitle:{color:C.text,fontWeight:'800',fontSize:16},
  linkCard:{backgroundColor:C.panel,borderColor:C.border,borderWidth:1,borderRadius:14,padding:14,marginBottom:10,flexDirection:'row',gap:12,alignItems:'center'},
  linkTitle:{color:C.text,fontWeight:'800',fontSize:14},linkMeta:{color:C.muted,fontSize:11,marginTop:5},linkUrl:{color:'#75A9FF',fontSize:11,marginTop:6},
  actions:{gap:6},smallButton:{borderWidth:1,borderColor:C.border,borderRadius:8,paddingHorizontal:10,paddingVertical:8,alignItems:'center',marginVertical:2},
  actionGrid:{flexDirection:'row',flexWrap:'wrap',gap:8},note:{color:C.muted,fontSize:11,lineHeight:17},footer:{textAlign:'center',color:'#60718D',fontSize:10,letterSpacing:1.4,marginTop:16},
  modalShade:{flex:1,backgroundColor:'#000B',justifyContent:'center',padding:20},modal:{backgroundColor:C.panel,borderWidth:1,borderColor:C.border,borderRadius:18,padding:18,gap:12,maxWidth:520,width:'100%',alignSelf:'center'},
  catRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingVertical:8,borderBottomWidth:1,borderBottomColor:C.border},body:{color:C.text,fontSize:14},
  busy:{position:'absolute',left:0,right:0,top:0,bottom:0,backgroundColor:'#0009',alignItems:'center',justifyContent:'center',gap:12}
});
