import React,{useEffect,useState} from 'react';
import {View,Text,TextInput,Pressable,StatusBar,TextInputProps} from 'react-native';
import api,{setToken,loadSession,saveUser} from './api';
import Dashboard from './Dashboard';
import type {User,AuthResponse} from './types';
import {c} from './theme';

function Auth({onDone}:{onDone:(u:User)=>void}){
  const[reg,setReg]=useState(false),[f,setF]=useState({name:'',email:'',password:''}),[err,setErr]=useState(''),[busy,setBusy]=useState(false);
  const go=async()=>{setErr('');setBusy(true);
    try{const d=await api.post<AuthResponse>(reg?'/auth/register':'/auth/login',f);await setToken(d.token);await saveUser(d.user);onDone(d.user)}
    catch(e){setErr((e as Error).message)}setBusy(false)};
  const In=(k:'name'|'email'|'password',p:string,x:TextInputProps={})=><TextInput value={f[k]} onChangeText={v=>setF({...f,[k]:v})} placeholder={p} placeholderTextColor={c.muted} autoCapitalize="none" {...x}
    style={{backgroundColor:'#0B0B0B',borderWidth:1,borderColor:c.line,borderRadius:8,color:c.text,padding:12,marginBottom:12}}/>;
  return <View style={{flex:1,backgroundColor:c.bg,alignItems:'center',justifyContent:'center',padding:20}}>
    <View style={{width:'100%',maxWidth:380,backgroundColor:c.panel,borderWidth:1,borderColor:c.line,borderRadius:12,padding:28}}>
      <Text style={{color:c.text,fontSize:34,fontWeight:'600',marginBottom:4}}>.Lumen</Text>
      <Text style={{color:c.muted,marginBottom:24}}>{reg?'Crie sua conta para começar.':'Seu dinheiro, com clareza.'}</Text>
      {reg&&In('name','Nome')}{In('email','E-mail',{keyboardType:'email-address'})}{In('password','Senha',{secureTextEntry:true,onSubmitEditing:go})}
      {!!err&&<Text style={{color:c.red,marginBottom:12}}>{err}</Text>}
      <Pressable onPress={go} disabled={busy} style={{backgroundColor:c.gold,borderRadius:8,padding:13,alignItems:'center'}}><Text style={{fontWeight:'600'}}>{busy?'Aguarde…':reg?'Criar conta':'Entrar'}</Text></Pressable>
      <Pressable onPress={()=>{setReg(!reg);setErr('')}} style={{marginTop:16,alignItems:'center'}}><Text style={{color:c.gold,fontSize:13}}>{reg?'Já tenho conta':'Criar uma conta'}</Text></Pressable>
    </View></View>;
}
export default function App(){
  const[user,setUser]=useState<User|null>(null),[ready,setReady]=useState(false);
  useEffect(()=>{loadSession().then(setUser).finally(()=>setReady(true))},[]);
  if(!ready)return null;
  return <><StatusBar barStyle="light-content"/>{user?<Dashboard user={user} onLogout={async()=>{await setToken(null);setUser(null)}}/>:<Auth onDone={setUser}/>}</>;
}
