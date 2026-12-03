require('dotenv').config();
const express=require('express'),cors=require('cors'),bcrypt=require('bcryptjs'),jwt=require('jsonwebtoken'),pg=require('pg');
pg.types.setTypeParser(1700,Number);
const db=new pg.Pool({connectionString:process.env.DATABASE_URL});
const app=express();app.use(cors(),express.json());
const wrap=f=>(q,s,n)=>f(q,s,n).catch(e=>{console.error(e);s.status(500).json({error:'Erro interno'})});
const sign=u=>jwt.sign({id:u.id},process.env.JWT_SECRET,{expiresIn:'7d'});
const auth=(q,s,n)=>{try{q.uid=jwt.verify((q.headers.authorization||'').slice(7),process.env.JWT_SECRET).id;n()}catch{s.status(401).json({error:'Sessão expirada'})}};

app.post('/auth/register',wrap(async(q,s)=>{
  const{name,email,password}=q.body;
  if(!name||!email||!password||password.length<6)return s.status(400).json({error:'Informe nome, e-mail e senha com 6+ caracteres'});
  try{
    const{rows:[u]}=await db.query('insert into users(name,email,password_hash) values($1,lower($2),$3) returning id,name,email',[name,email,await bcrypt.hash(password,10)]);
    await db.query("insert into accounts(user_id,name) values($1,'Conta principal')",[u.id]);
    for(const[n,t,c]of[['Salário','INCOME','#F5C842'],['Freelance','INCOME','#F5C842'],['Moradia','EXPENSE','#F5C842'],['Alimentação','EXPENSE','#B8963A'],['Transporte','EXPENSE','#7A6A2A'],['Outros','EXPENSE','#5A5A5A']])
      await db.query('insert into categories(user_id,name,type,color) values($1,$2,$3,$4)',[u.id,n,t,c]);
    s.status(201).json({user:u,token:sign(u)});
  }catch(e){if(e.code==='23505')return s.status(409).json({error:'E-mail já cadastrado'});throw e}
}));
app.post('/auth/login',wrap(async(q,s)=>{
  const{rows:[u]}=await db.query('select * from users where email=lower($1)',[q.body.email||'']);
  if(!u||!(await bcrypt.compare(q.body.password||'',u.password_hash)))return s.status(401).json({error:'E-mail ou senha incorretos'});
  s.json({user:{id:u.id,name:u.name,email:u.email},token:sign(u)});
}));

const crud=(path,table,fields,order)=>{
  const r=express.Router(),pick=b=>fields.filter(k=>b[k]!==undefined);
  r.get('/',wrap(async(q,s)=>s.json((await db.query(`select * from ${table} where user_id=$1 order by ${order}`,[q.uid])).rows)));
  r.post('/',wrap(async(q,s)=>{const f=pick(q.body);
    const{rows:[x]}=await db.query(`insert into ${table}(user_id,${f}) values($1,${f.map((_,i)=>'$'+(i+2))}) returning *`,[q.uid,...f.map(k=>q.body[k])]);
    s.status(201).json(x)}));
  r.put('/:id',wrap(async(q,s)=>{const f=pick(q.body);
    if(!f.length)return s.status(400).json({error:'Nada para atualizar'});
    const{rows:[x]}=await db.query(`update ${table} set ${f.map((k,i)=>`${k}=$${i+3}`)} where id=$1 and user_id=$2 returning *`,[q.params.id,q.uid,...f.map(k=>q.body[k])]);
    x?s.json(x):s.status(404).json({error:'Não encontrado'})}));
  r.delete('/:id',wrap(async(q,s)=>{
    const{rowCount}=await db.query(`delete from ${table} where id=$1 and user_id=$2`,[q.params.id,q.uid]);
    rowCount?s.status(204).end():s.status(404).json({error:'Não encontrado'})}));
  app.use(path,auth,r);
};
crud('/transactions','transactions',['account_id','category_id','description','amount','type','date','status'],'date desc');
crud('/accounts','accounts',['name','initial_balance'],'name');
crud('/categories','categories',['name','type','color'],'name');
crud('/goals','goals',['title','target_amount','current_amount','deadline'],'deadline');

app.get('/dashboard',auth,wrap(async(q,s)=>{
  const m=/^\d{4}-\d{2}$/.test(q.query.month)?q.query.month+'-01':new Date().toISOString().slice(0,7)+'-01';
  const u=q.uid,rng="date>=$2::date and date<($2::date+interval '1 month') and status='COMPLETED'";
  const[bal,cur,prev,flow,cats,last,goals]=await Promise.all([
    db.query(`select (select coalesce(sum(initial_balance),0) from accounts where user_id=$1)+(select coalesce(sum(case when type='INCOME' then amount else -amount end),0) from transactions where user_id=$1 and status='COMPLETED') v`,[u]),
    db.query(`select type,sum(amount) v from transactions where user_id=$1 and ${rng} group by type`,[u,m]),
    db.query(`select type,sum(amount) v from transactions where user_id=$1 and date>=($2::date-interval '1 month') and date<$2::date and status='COMPLETED' group by type`,[u,m]),
    db.query(`select extract(day from date)::int d,type,sum(amount) v from transactions where user_id=$1 and ${rng} group by 1,2`,[u,m]),
    db.query(`select c.name,c.color,sum(t.amount) v from transactions t join categories c on c.id=t.category_id where t.user_id=$1 and t.type='EXPENSE' and ${rng} group by 1,2 order by v desc`,[u,m]),
    db.query(`select t.*,c.name category,a.name account from transactions t left join categories c on c.id=t.category_id left join accounts a on a.id=t.account_id where t.user_id=$1 and t.${rng.replace(/ and date</,' and t.date<')} order by t.date desc limit 4`,[u,m]),
    db.query('select * from goals where user_id=$1 order by deadline limit 3',[u])]);
  const sum=(r,t)=>Number(r.rows.find(x=>x.type===t)?.v||0);
  s.json({balance:bal.rows[0].v,income:sum(cur,'INCOME'),expense:sum(cur,'EXPENSE'),prevIncome:sum(prev,'INCOME'),prevExpense:sum(prev,'EXPENSE'),flow:flow.rows,categories:cats.rows,last:last.rows,goals:goals.rows});
}));
app.listen(process.env.PORT||3333,()=>console.log('API rodando'));
