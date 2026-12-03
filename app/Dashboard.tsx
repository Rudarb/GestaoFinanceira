import React,{useEffect,useState,useCallback,ReactNode,ComponentProps} from 'react';
import {View,Text,ScrollView,Pressable,Modal,TextInput,useWindowDimensions,TextProps,ViewProps,StyleProp,ViewStyle} from 'react-native';
import Svg,{Polyline,Line,Text as SText} from 'react-native-svg';
import {Feather as I} from '@expo/vector-icons';
import api from './api';
import {c} from './theme';
import type {User,Account,Category,Transaction,DashboardData,FlowPoint,TxType} from './types';

type IconName=ComponentProps<typeof I>['name'];

const MESES=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const brl=(n:number)=>Number(n).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const num=(n:number)=>Number(n).toLocaleString('pt-BR');
const pct=(a:number,b:number)=>b?Math.abs((a-b)/b*100).toLocaleString('pt-BR',{maximumFractionDigits:1}):'0';
const T=({style,...p}:TextProps)=><Text {...p} style={[{color:c.text,fontSize:13},style]}/>;
const Card=({style,...p}:ViewProps)=><View {...p} style={[{backgroundColor:c.panel,borderWidth:1,borderColor:c.line,borderRadius:8,padding:24},style]}/>;
const Btn=({icon,label,onPress,gold,style}:{icon:IconName;label:string;onPress:()=>void;gold?:boolean;style?:StyleProp<ViewStyle>})=><Pressable onPress={onPress} style={[{flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:18,height:40,borderRadius:6,borderWidth:1,borderColor:gold?c.gold:c.line,backgroundColor:gold?c.gold:'#0B0B0B'},style]}>
  <I name={icon} size={15} color={gold?'#000':c.text}/><T style={{color:gold?'#000':c.text,fontWeight:gold?'600':'400'}}>{label}</T></Pressable>;

function Stat({label,value,note,icon,hi,gold}:{label:string;value:string;note:string;icon:IconName;hi?:boolean;gold?:boolean}){
  return <Card style={[{flex:1,minWidth:220,padding:24,gap:10},hi&&{borderColor:c.goldDim,backgroundColor:'#14110A'}]}>
    <View style={{flexDirection:'row',justifyContent:'space-between'}}><T style={{color:hi?c.gold:'#C8C8C8'}}>{label}</T><I name={icon} size={13} color={hi?c.gold:c.muted}/></View>
    <T style={{fontSize:30,fontWeight:'700',color:hi?c.gold:c.text}}>{value}</T>
    <T style={{fontSize:11,color:gold?c.gold:c.muted}}>{note}</T></Card>;
}

function Chart({flow,y,m}:{flow:FlowPoint[];y:number;m:number}){
  const[w,setW]=useState(600),H=150,L=46,days=new Date(y,m+1,0).getDate();
  const cum=(t:TxType)=>{let a=0;return Array.from({length:days},(_,i)=>(a+=flow.filter(f=>f.d===i+1&&f.type===t).reduce((s,f)=>s+f.v,0)))};
  const inc=cum('INCOME'),exp=cum('EXPENSE'),max=Math.max(5000,Math.ceil(Math.max(...inc,...exp)/5000)*5000);
  const x=(i:number)=>L+i*(w-L-4)/(days-1),yy=(v:number)=>10+H-v/max*H,pts=(a:number[])=>a.map((v,i)=>`${x(i)},${yy(v)}`).join(' ');
  const ticks:number[]=[];for(let v=0;v<=max;v+=5000)ticks.push(v);
  const mon=MESES[m].slice(0,3).toLowerCase(),xl=[1,5,10,15,20,25,days];
  return <View onLayout={e=>setW(e.nativeEvent.layout.width)}><Svg width={w} height={H+40}>
    {ticks.map(v=><React.Fragment key={v}><Line x1={L} x2={w} y1={yy(v)} y2={yy(v)} stroke={c.line} strokeWidth={1}/><SText x={0} y={yy(v)+4} fill={c.muted} fontSize={11}>{v?`${v/1000} mil`:'0'}</SText></React.Fragment>)}
    <Polyline points={pts(exp)} fill="none" stroke={c.red} strokeWidth={2}/><Polyline points={pts(inc)} fill="none" stroke={c.gold} strokeWidth={2}/>
    {xl.map(d=><SText key={d} x={x(d-1)} y={H+34} fill={c.muted} fontSize={11} textAnchor={d===days?'end':'start'}>{String(d).padStart(2,'0')} {mon}</SText>)}
  </Svg></View>;
}

function MonthPicker({y,m,onPick,onClose}:{y:number;m:number;onPick:(y:number,m:number)=>void;onClose:()=>void}){
  const[yr,setYr]=useState(y);
  return <Modal transparent animationType="fade"><Pressable onPress={onClose} style={{flex:1,backgroundColor:'#000A',justifyContent:'center',alignItems:'center'}}>
    <Pressable style={{backgroundColor:c.panel,borderWidth:1,borderColor:c.line,borderRadius:10,padding:20,width:320}}>
      <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:14}}>
        <Pressable onPress={()=>setYr(yr-1)}><I name="chevron-left" size={20} color={c.text}/></Pressable><T style={{fontSize:16}}>{yr}</T>
        <Pressable onPress={()=>setYr(yr+1)}><I name="chevron-right" size={20} color={c.text}/></Pressable></View>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{MESES.map((n,i)=>{const on=yr===y&&i===m;
        return <Pressable key={n} onPress={()=>onPick(yr,i)} style={{width:'31%',padding:10,borderRadius:6,alignItems:'center',backgroundColor:on?c.gold:c.chip}}><T style={{color:on?'#000':c.text}}>{n.slice(0,3)}</T></Pressable>})}</View>
    </Pressable></Pressable></Modal>;
}

function NewTx({y,m,onClose,onSaved}:{y:number;m:number;onClose:()=>void;onSaved:()=>void}){
  const[cats,setCats]=useState<Category[]>([]),[acc,setAcc]=useState<Account|null>(null),[f,setF]=useState<{description:string;amount:string;type:TxType;category_id:string|null;date:string}>({description:'',amount:'',type:'EXPENSE',category_id:null,date:`${y}-${String(m+1).padStart(2,'0')}-${String(Math.min(new Date().getDate(),28)).padStart(2,'0')}`}),[err,setErr]=useState('');
  useEffect(()=>{api.get<Category[]>('/categories').then(setCats);api.get<Account[]>('/accounts').then(a=>setAcc(a[0]))},[]);
  const save=async()=>{try{
    const amount=parseFloat(String(f.amount).replace(',','.'));
    if(!f.description||!(amount>0))throw new Error('Informe descrição e um valor maior que zero');
    await api.post('/transactions',{...f,amount,account_id:acc?.id,date:f.date+'T12:00:00',status:'COMPLETED'});onSaved()}catch(e){setErr((e as Error).message)}};
  const inp={backgroundColor:'#0B0B0B',borderWidth:1,borderColor:c.line,borderRadius:8,color:c.text,padding:12,marginBottom:12};
  return <Modal transparent animationType="fade"><View style={{flex:1,backgroundColor:'#000A',justifyContent:'center',alignItems:'center',padding:16}}>
    <View style={{backgroundColor:c.panel,borderWidth:1,borderColor:c.line,borderRadius:10,padding:24,width:'100%',maxWidth:400}}>
      <T style={{fontSize:18,marginBottom:16}}>Nova transação</T>
      <View style={{flexDirection:'row',gap:8,marginBottom:12}}>{([['EXPENSE','Despesa'],['INCOME','Receita']] as const).map(([t,l])=>
        <Pressable key={t} onPress={()=>setF({...f,type:t,category_id:null})} style={{flex:1,padding:10,borderRadius:6,alignItems:'center',backgroundColor:f.type===t?c.gold:c.chip}}><T style={{color:f.type===t?'#000':c.text}}>{l}</T></Pressable>)}</View>
      <TextInput style={inp} placeholder="Descrição" placeholderTextColor={c.muted} value={f.description} onChangeText={v=>setF({...f,description:v})}/>
      <TextInput style={inp} placeholder="Valor (ex: 120,50)" placeholderTextColor={c.muted} keyboardType="decimal-pad" value={f.amount} onChangeText={v=>setF({...f,amount:v})}/>
      <TextInput style={inp} placeholder="Data (AAAA-MM-DD)" placeholderTextColor={c.muted} value={f.date} onChangeText={v=>setF({...f,date:v})}/>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:8,marginBottom:12}}>{cats.filter(k=>k.type===f.type).map(k=>
        <Pressable key={k.id} onPress={()=>setF({...f,category_id:k.id})} style={{paddingHorizontal:12,paddingVertical:6,borderRadius:4,backgroundColor:f.category_id===k.id?c.gold:c.chip}}><T style={{fontSize:12,color:f.category_id===k.id?'#000':c.text}}>{k.name}</T></Pressable>)}</View>
      {!!err&&<T style={{color:c.red,marginBottom:10}}>{err}</T>}
      <View style={{flexDirection:'row',gap:10}}><Btn label="Cancelar" icon="x" onPress={onClose} style={{flex:1,justifyContent:'center'}}/><Btn gold label="Salvar" icon="check" onPress={save} style={{flex:1,justifyContent:'center'}}/></View>
    </View></View></Modal>;
}

const NAV=[['grid','Visão geral'],['repeat','Transações'],['credit-card','Carteiras'],['bar-chart-2','Relatórios'],['target','Metas']] as const;
export default function Dashboard({user,onLogout}:{user:User;onLogout:()=>void}){
  const{width}=useWindowDimensions(),wide=width>=1000,now=new Date();
  const[{y,m},setYM]=useState({y:now.getFullYear(),m:now.getMonth()}),[d,setD]=useState<DashboardData|null>(null),[picker,setPicker]=useState(false),[modal,setModal]=useState(false),[tab,setTab]=useState('Mensal'),[err,setErr]=useState('');
  const load=useCallback(()=>api.get<DashboardData>(`/dashboard?month=${y}-${String(m+1).padStart(2,'0')}`).then(r=>{setD(r);setErr('')}).catch(e=>setErr((e as Error).message)),[y,m]);
  useEffect(()=>{load()},[load]);
  const remove=(t:Transaction)=>api.del('/transactions/'+t.id).then(load);
  if(!d)return <View style={{flex:1,backgroundColor:c.bg,justifyContent:'center',alignItems:'center'}}><T style={{color:err?c.red:c.muted}}>{err||'Carregando…'}</T></View>;
  const saved=d.income-d.expense,prevBal=d.balance-saved,mon3=MESES[m].slice(0,3).toLowerCase();
  const top=d.categories.slice(0,3),rest=d.categories.slice(3).reduce((s,k)=>s+k.v,0),rows=[...top,...(rest?[{name:'Outros',color:'#5A5A5A',v:rest}]:[])];
  const shades=[c.gold,'#B8963A','#7A6A2A','#5A5A5A'];
  const dia=(t:string)=>{const x=new Date(t);return x.toDateString()===now.toDateString()?'Hoje':`${x.getDate()} ${MESES[x.getMonth()].slice(0,3).toLowerCase()}`};
  const dnote=(a:number,b:number)=>{const up=a>=b;return `${up?'↗':'↘'} ${pct(a,b)}% em relação ao mês anterior`};
  const Panel=({children,style}:{children:ReactNode;style?:StyleProp<ViewStyle>})=><Card style={[{flex:1},style]}>{children}</Card>;
  const Row=({children}:{children:ReactNode})=><View style={{flexDirection:wide?'row':'column',gap:16,marginBottom:16}}>{children}</View>;
  return <View style={{flex:1,flexDirection:'row',backgroundColor:c.bg}}>
    {wide&&<View style={{width:224,backgroundColor:c.side,borderRightWidth:1,borderColor:c.line,padding:20,justifyContent:'space-between'}}>
      <View>
        <T style={{fontSize:32,fontWeight:'600',marginTop:12,marginBottom:28}}>.Lumen</T>
        <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',backgroundColor:'#161616',borderRadius:6,padding:14,marginBottom:34}}><View style={{flexDirection:'row',gap:10,alignItems:'center'}}><I name="credit-card" size={16} color={c.gold}/><T>Minhas finanças</T></View><I name="chevron-right" size={16} color={c.text}/></View>
        {NAV.map(([ic,l],i)=><View key={l} style={{flexDirection:'row',gap:14,alignItems:'center',padding:14,borderRadius:6,marginBottom:4,backgroundColor:i?'transparent':c.goldBg}}><I name={ic} size={16} color={i?c.muted:c.gold}/><T style={{fontSize:14,color:i?c.muted:c.gold}}>{l}</T></View>)}
      </View>
      <View>
        {([['settings','Configurações'],['help-circle','Central de ajuda']] as const).map(([ic,l])=><View key={l} style={{flexDirection:'row',gap:14,alignItems:'center',padding:12}}><I name={ic} size={16} color={c.muted}/><T style={{fontSize:14,color:c.muted}}>{l}</T></View>)}
        <Pressable onPress={onLogout} style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',borderTopWidth:1,borderColor:c.line,marginTop:24,paddingTop:16}}>
          <View><T style={{fontSize:14}} numberOfLines={1}>{user.name}</T><T style={{fontSize:10,color:c.muted,marginTop:4}}>Conta pessoal / Sair</T></View><I name="log-out" size={16} color={c.text}/></Pressable>
      </View></View>}
    <ScrollView style={{flex:1}} contentContainerStyle={{padding:wide?36:16}}>
      <View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',gap:12,marginBottom:28}}>
        <View><T style={{fontSize:26,fontWeight:'600'}}>Seu dinheiro, com clareza.</T><T style={{color:c.muted,marginTop:6}}>Olá, {user.name.split(' ')[0]}. Aqui está o resumo das suas finanças.</T></View>
        <View style={{flexDirection:'row',gap:12}}><Btn icon="calendar" label={`${MESES[m]}, ${y}`} onPress={()=>setPicker(true)}/><Btn gold icon="plus" label="Nova transação" onPress={()=>setModal(true)}/></View></View>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:16,marginBottom:16}}>
        <Stat hi gold label="Saldo total" icon="arrow-up-right" value={brl(d.balance)} note={dnote(d.balance,prevBal)}/>
        <Stat gold label="Receitas do mês" icon="arrow-up-right" value={brl(d.income)} note={dnote(d.income,d.prevIncome)}/>
        <Stat label="Despesas do mês" icon="arrow-down-right" value={brl(d.expense)} note={dnote(d.expense,d.prevExpense)}/>
        <Stat label="Economizado no mês" icon="arrow-up-right" value={brl(saved)} note={`${d.income?pct(saved,d.income):0}% da sua receita mensal`}/></View>
      <Row>
        <Panel style={{flex:2}}>
          <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:18}}><T style={{fontSize:17}}>Fluxo de caixa</T>
            <View style={{flexDirection:'row',backgroundColor:'#000',borderRadius:6,padding:4}}>{['Mensal','Anual'].map(t=><Pressable key={t} onPress={()=>setTab(t)} style={{paddingHorizontal:18,paddingVertical:7,borderRadius:4,backgroundColor:tab===t?'#2A2A2A':'transparent'}}><T style={{fontSize:11,color:tab===t?c.text:c.muted}}>{t}</T></Pressable>)}</View></View>
          <View style={{flexDirection:'row',gap:40,marginBottom:12}}>{[['Receitas',c.gold],['Despesas',c.red]].map(([l,k])=><View key={l} style={{flexDirection:'row',alignItems:'center',gap:8}}><View style={{width:6,height:6,borderRadius:3,backgroundColor:k}}/><T style={{fontSize:11,color:c.muted}}>{l}</T></View>)}</View>
          <Chart flow={d.flow} y={y} m={m}/></Panel>
        <Panel>
          <View style={{flexDirection:'row',justifyContent:'space-between'}}><T style={{fontSize:17}}>Onde você gastou</T><I name="more-horizontal" size={18} color={c.text}/></View>
          <View style={{flexDirection:'row',alignItems:'baseline',gap:10,marginVertical:16}}><T style={{fontSize:26,fontWeight:'700'}}>{brl(d.expense)}</T><T style={{fontSize:11,color:c.muted}}>neste mês</T></View>
          <View style={{flexDirection:'row',gap:4,marginBottom:18}}>{rows.map((k,i)=><View key={k.name} style={{flex:k.v,height:6,borderRadius:3,backgroundColor:shades[i]}}/>)}</View>
          {rows.map((k,i)=><View key={k.name} style={{flexDirection:'row',alignItems:'center',paddingVertical:8}}><View style={{width:6,height:6,borderRadius:3,backgroundColor:shades[i],marginRight:10}}/><T style={{flex:1,color:'#C8C8C8'}}>{k.name}</T><T>{brl(k.v)}</T><T style={{width:44,textAlign:'right',fontSize:11,color:c.muted}}>{Math.round(k.v/d.expense*100)}%</T></View>)}
          {!rows.length&&<T style={{color:c.muted}}>Nenhuma despesa neste mês.</T>}</Panel></Row>
      <Row>
        <Panel style={{flex:2}}>
          <View style={{flexDirection:'row',justifyContent:'space-between',marginBottom:20}}><T style={{fontSize:17}}>Últimas transações</T><T style={{color:c.gold,fontSize:11}}>Ver todas ↗</T></View>
          {d.last.map(t=>{const inc=t.type==='INCOME';return <Pressable key={t.id} onLongPress={()=>remove(t)} style={{flexDirection:'row',alignItems:'center',paddingVertical:12,borderTopWidth:1,borderColor:'#1E1E1E'}}>
            <View style={{width:36,height:36,borderRadius:6,backgroundColor:inc?c.goldBg:'#1E1E1E',alignItems:'center',justifyContent:'center',marginRight:14}}><I name={inc?'arrow-down':'shopping-cart'} size={15} color={inc?c.gold:c.muted}/></View>
            <View style={{flex:2}}><T>{t.description}</T><T style={{fontSize:11,color:c.muted,marginTop:3}}>{t.account||'—'}</T></View>
            <View style={{flex:1.2,alignItems:'flex-start'}}><T style={{fontSize:11,backgroundColor:inc?c.goldBg:c.chip,color:inc?c.gold:'#C8C8C8',paddingHorizontal:12,paddingVertical:4,borderRadius:3}}>{inc?'Receita':t.category||'Outros'}</T></View>
            {wide&&<T style={{flex:1,color:c.muted}}>{dia(t.date)}</T>}
            <T style={{flex:1.2,textAlign:'right',color:inc?c.gold:c.red}}>{inc?'+':'−'} {brl(t.amount)}</T></Pressable>})}
          {!d.last.length&&<T style={{color:c.muted}}>Sem transações neste mês. Toque em “Nova transação”.</T>}
          {!!d.last.length&&<T style={{fontSize:10,color:c.muted,marginTop:6}}>Dica: segure uma transação para excluir.</T>}</Panel>
        <Panel>
          <View style={{flexDirection:'row',justifyContent:'space-between',marginBottom:18}}><T style={{fontSize:17}}>Suas próximas conquistas</T><I name="plus" size={18} color={c.muted}/></View>
          {d.goals.map((g,i)=>{const p=Math.min(100,Math.round(g.current_amount/g.target_amount*100));return <View key={g.id} style={{marginBottom:22}}>
            <View style={{flexDirection:'row',justifyContent:'space-between'}}><View style={{flexDirection:'row',gap:10,alignItems:'center'}}><I name={i?'send':'shield'} size={15} color={c.gold}/><T>{g.title}</T></View><T style={{fontSize:11,color:c.muted}}>{p}%</T></View>
            <View style={{flexDirection:'row',alignItems:'baseline',gap:6,marginVertical:12}}><T style={{fontSize:15}}>R$ {num(g.current_amount)}</T><T style={{fontSize:11,color:c.muted}}>de R$ {num(g.target_amount)}</T></View>
            <View style={{height:4,borderRadius:2,backgroundColor:c.chip}}><View style={{width:`${p}%`,height:4,borderRadius:2,backgroundColor:c.gold}}/></View></View>})}
          <View style={{flexDirection:'row',gap:10,alignItems:'center',backgroundColor:c.goldBg,borderRadius:6,padding:14,marginTop:'auto'}}><I name="zap" size={14} color={c.gold}/><T style={{fontSize:11,color:'#C8C8C8'}}>Um passo de cada vez. Você está no caminho.</T></View></Panel></Row>
      <View style={{flexDirection:'row',justifyContent:'space-between',marginTop:8}}><T style={{fontSize:10,color:c.muted}}>🔒 Seus dados protegidos. Sua vida financeira sob controle.</T><T style={{fontSize:10,color:c.muted}}>Atualizado agora · Valores em BRL</T></View>
    </ScrollView>
    {picker&&<MonthPicker y={y} m={m} onClose={()=>setPicker(false)} onPick={(yy,mm)=>{setYM({y:yy,m:mm});setPicker(false)}}/>}
    {modal&&<NewTx y={y} m={m} onClose={()=>setModal(false)} onSaved={()=>{setModal(false);load()}}/>}
  </View>;
}
