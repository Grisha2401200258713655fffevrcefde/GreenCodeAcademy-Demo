(function application(key) {
 "use strict";
 const root=document.getElementById("root"), notice=document.getElementById("notice"), logout=document.getElementById("logout");
 if(!window.supabase?.createClient){root.textContent="Не удалось загрузить библиотеку авторизации. Проверьте интернет и обновите страницу.";return;}
 const db=window.supabase.createClient("https://yjszvesembgvujvihrwg.supabase.co",key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storage:window.sessionStorage,storageKey:"gca-live-auth-v1"}});
 const redirect=new URL("./",location.href);redirect.search="";redirect.hash="";
 let user=null,profile=null,tab="home",generation=0,busy=false,recovery=false,searchTerm="";
 const E=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 function message(v="",error=false){notice.textContent=v;notice.hidden=!v;notice.className="alert "+(error?"alert-danger":"alert-success");}
 const fail=e=>message(e?.message||"Операция не выполнена.",true);
 async function ok(q){const r=await q;if(r.error)throw r.error;return r.data;}
 const q=(t,cols="*")=>db.from(t).select(cols);
 const all=t=>ok(q(t));
 const roles={student:"Студент",teacher:"Преподаватель",admin:"Администратор"};
 const tabs={student:[["overview","Обзор"],["courses","Курсы"],["tasks","Задания и оценки"],["schedule","Расписание"],["profile","Профиль"]],teacher:[["overview","Обзор"],["groups","Мои группы"],["tasks","Задания"],["review","Проверка работ"],["schedule","Расписание"],["profile","Профиль"]],admin:[["overview","Обзор"],["users","Пользователи"],["groups","Группы"],["courses","Курсы и уроки"],["tasks","Задания"],["review","Проверка работ"],["schedule","Расписание"],["profile","Профиль"]]};
 const learningTabs=[["home","Главная"],["theory","Теория"],["practice","Практика"],["materials","Библиотека"],["search","Поиск"]];
 for(const t of Object.values(tabs)){t.unshift(["home","Главная"]);const where=t.findIndex(([id])=>id==="courses");if(where<0)t.splice(2,0,["courses","Курсы"]);t.splice(t.findIndex(([id])=>id==="courses")+1,0,...learningTabs.slice(1));}
 const field=(n,l,type="text",value="",extra="required")=>`<label class="form-label">${l}<input class="form-control" name="${n}" type="${type}" value="${E(value)}" ${extra}></label>`;
 const area=(n,l,value="",extra="required maxlength=10000")=>`<label class="form-label">${l}<textarea class="form-control" name="${n}" rows="4" ${extra}>${E(value)}</textarea></label>`;
 const choose=(n,l,opts,current="",required=true)=>`<label class="form-label">${l}<select class="form-select" name="${n}" ${required?"required":""}>${opts.map(([id,label])=>`<option value="${E(id)}" ${String(current)===String(id)?"selected":""}>${E(label)}</option>`).join("")}</select></label>`;
 const form=(a,h,label="Сохранить")=>`<form data-act="${a}">${h}<button type="submit" class="btn btn-success btn-sm">${label}</button></form>`;
 const hid=(n,v)=>`<input type="hidden" name="${n}" value="${E(v)}">`;
 const panel=(t,h)=>`<section class="lms-panel"><h2>${t}</h2>${h}</section>`;
 const entry=(t,h)=>`<article class="live-entry"><h3>${t}</h3>${h}</article>`;
 const tag=x=>`<span class="lms-tag">${E(x)}</span>`;
 const empty="<p class=\"lms-empty\">Пока нет записей.</p>";
 const metric=(t,v)=>`<div class="lms-metric"><small>${t}</small><strong>${E(v)}</strong></div>`;
 const metrics=(...m)=>`<div class="lms-metrics">${m.join("")}</div>`;
 const button=(a,t,id="")=>`<button type="button" class="btn btn-outline-light btn-sm" data-action="${a}" data-id="${E(id)}">${t}</button>`;
 const table=(headers,rows)=>rows.length?`<div class="table-responsive"><table class="table lms-table"><thead><tr>${headers.map(x=>`<th scope="col">${x}</th>`).join("")}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`:empty;
 const opts=(r,n="name")=>r.map(x=>[x.id,x[n]]);
 const name=(r,id,n="name")=>r.find(x=>String(x.id)===String(id))?.[n]||"—";
 function auth(mode="login"){
  logout.hidden=true;let h="",title="";
  const email=field("email","Email","email","","required autocomplete=email");
  const pass=field("password","Пароль (от 12 символов)","password","","required minlength=12 maxlength=128 autocomplete=new-password");
  if(mode==="register"){title="Регистрация";h=form("register",field("name","Имя","text","","required maxlength=100 autocomplete=name")+email+pass,"Зарегистрироваться")+"<p>После регистрации подтвердите адрес по письму. Роль студента назначается автоматически.</p>";}
  else if(mode==="reset"){title="Восстановление пароля";h=form("reset",email,"Отправить ссылку");}
  else if(mode==="new-password"){title="Новый пароль";h=form("new-password",pass,"Сохранить пароль");}
  else{title="Вход";h=form("login",email+field("password","Пароль","password","","required autocomplete=current-password"),"Войти");}
  root.innerHTML=`<section class="auth-card"><span class="studio-eyebrow">GREEN CODE ACADEMY · LIVE</span><h1>${title}</h1><p>Настоящие аккаунты и общая база PostgreSQL.</p>${h}<div class="live-actions">${button("auth-login","Вход")}${button("auth-register","Регистрация")}${button("auth-reset","Забыли пароль?")}<a class="btn btn-outline-light btn-sm" href="../">Открыть демо</a></div></section>`;
 }
 function shell(body){
  logout.hidden=false;
  root.innerHTML=`<div class="lms-shell"><aside class="lms-side"><div class="lms-person"><span class="lms-avatar">${E((profile.display_name||"У").slice(0,2).toUpperCase())}</span><strong>${E(profile.display_name||"Пользователь")}</strong><small>${roles[profile.role]}</small></div><nav aria-label="Кабинет">${tabs[profile.role].map(([t,n])=>`<button type="button" data-tab="${t}" ${tab===t?'aria-current="page"':""}>${n}</button>`).join("")}</nav></aside><div class="lms-main"><header class="lms-header"><div><span class="studio-eyebrow">GREEN CODE ACADEMY · LIVE</span><h1>Кабинет: ${roles[profile.role]}</h1><p>${E(user.email)} · общая база данных</p></div>${tag("LIVE")}</header>${body}</div></div>`;
 }
 async function homeView(){
  const [c,l]=await Promise.all([all("courses"),all("lessons")]);
  return "<section class=\"hero-studio\" aria-labelledby=\"liveHeroTitle\">\n  <div>\n    <span class=\"studio-eyebrow\">Твоя точка входа в IT</span>\n    <h1 class=\"hero-title\" id=\"liveHeroTitle\">Кодить может <span class=\"gradient-word\">каждый.</span><br>Начни здесь.</h1>\n    <p class=\"hero-copy\">Изучай языки программирования, закрепляй навыки на задачах и создавай проекты. От первого «Привет, мир!» до уверенного кода — шаг за шагом.</p>\n    <div class=\"hero-actions\"><a class=\"btn btn-success btn-lg\" href=\"#courses\" data-tab=\"courses\">Выбрать направление <span aria-hidden=\"true\">↗</span></a><a class=\"btn btn-outline-light btn-lg\" href=\"#practice\" data-tab=\"practice\">Перейти к практике <span aria-hidden=\"true\">▷</span></a></div>\n    <div class=\"hero-notes\"><span><span class=\"hero-note-dot\">●</span> Теория и практика</span><span><span class=\"hero-note-dot\">●</span> Проверка домашних работ</span><span><span class=\"hero-note-dot\">●</span> Свой темп</span></div>\n  </div>\n  <div class=\"terminal-window\" role=\"img\" aria-label=\"Пример программы на Python: приветствие и первые шаги в IT\">\n    <div class=\"terminal-top\"><span class=\"terminal-dot\"></span><span class=\"terminal-dot\"></span><span class=\"terminal-dot\"></span><span class=\"terminal-title\">first_project.py</span></div>\n    <div class=\"terminal-code\"><span class=\"term-comment\"># Твой первый шаг к новым навыкам</span>\n<span class=\"term-key\">def</span> <span class=\"term-blue\">hello_future</span>():\n    skills <span class=\"term-symbol\">=</span> [<span class=\"term-text\">\"Python\"</span>, <span class=\"term-text\">\"JavaScript\"</span>]\n    passion <span class=\"term-symbol\">=</span> <span class=\"term-text\">True</span>\n\n    <span class=\"term-key\">for</span> skill <span class=\"term-key\">in</span> skills:\n        <span class=\"term-blue\">print</span>(<span class=\"term-text\">f\"Изучаю {skill} 🚀\"</span>)\n\n<span class=\"term-blue\">hello_future</span>()\n<div class=\"terminal-result\">✓ Программа выполнена успешно<br>→ Следующий шаг: твой первый проект</div></div>\n  </div>\n</section>"+metrics(metric("Курсы",c.length),metric("Уроки",l.length))+panel("Выберите направление",'<div class="course-grid">'+c.map(x=>'<article class="course-card"><span class="course-icon">'+E(x.title)+'</span><h3>'+E(x.title)+'</h3><p>'+E(x.description)+'</p>'+button("open-course","Открыть курс",x.id)+'</article>').join("")+'</div>')+panel("Личный кабинет",'<div class="live-actions"><button class="btn btn-success" data-tab="overview">Обзор кабинета</button><button class="btn btn-outline-light" data-tab="tasks">Домашние задания</button><button class="btn btn-outline-light" data-tab="schedule">Расписание</button></div>');
 }
 let selectedCourse=null;
 async function libraryView(){
  const [c,l,p]=await Promise.all([all("courses"),all("lessons"),all("learning_progress")]);const done=new Set(p.map(x=>String(x.lesson_id)));
  const needle=searchTerm.trim().toLowerCase();
  const items=l.filter(x=>tab==="theory"?x.kind==="theory":tab==="practice"?x.kind==="practice":tab==="search"?(!needle||[x.title,x.body,name(c,x.course_id,"title")].join(" ").toLowerCase().includes(needle)):true);
  const title={theory:"Теория",practice:"Практика",materials:"Библиотека учебных материалов",search:"Поиск по материалам"}[tab];
  const finder=tab==="search"?form("search",field("query","Найти урок или курс","search",searchTerm,"maxlength=120"),"Найти"):"";
  return panel(title,finder+(items.length?items.map(x=>entry(E(x.title),'<p>'+E(name(c,x.course_id,"title"))+' · '+E(x.kind==="practice"?"Практика":"Теория")+'</p><p>'+E(x.body)+'</p>'+button("progress",done.has(String(x.id))?"Отменить отметку":"Отметить выполненным",x.id)+(done.has(String(x.id))?" "+tag("Выполнено"):""))).join(""):empty));
 }
 async function overview(){
  const [g,a,s,c]=await Promise.all([all("study_groups"),all("assignments"),all("submissions"),all("courses")]);
  return metrics(metric("Группы",g.length),metric("Задания",a.length),metric("Работы",s.length),metric("Курсы",c.length))+panel("Добро пожаловать",`<p>Ваши данные защищены правилами доступа PostgreSQL.</p>${profile.role==="student"&&!g.length?"<p>Администратор должен добавить вас в учебную группу, чтобы появились задания.</p>":""}<p>Выберите раздел в меню кабинета.</p>`);
 }
 async function courseView(){
  const [c,l,p]=await Promise.all([all("courses"),all("lessons"),all("learning_progress")]);const done=new Set(p.map(x=>x.lesson_id));
  let out=c.filter(x=>selectedCourse===null||String(x.id)===selectedCourse).map(x=>{
    const lessons=l.filter(y=>y.course_id===x.id);
    return panel(E(x.title),`<p>${E(x.description)}</p>`+(lessons.length?lessons.map(y=>entry(E(y.title),`<p>${E(y.kind==="practice"?"Практика":"Теория")}</p><p>${E(y.body)}</p>${button("progress",done.has(String(y.id))?"Отменить отметку":"Отметить выполненным",y.id)} ${done.has(String(y.id))?tag("Выполнено"):""}`)).join(""):empty));
  }).join("")||panel("Курсы",empty);
  if(selectedCourse!==null)out=panel("Навигация",button("all-courses","Все курсы"))+out;
  if(profile.role==="admin"){
   out+=panel("Добавить курс",form("course",field("title","Название","text","","required maxlength=100")+area("description","Описание","","maxlength=5000")));
   if(c.length)out+=panel("Добавить урок",form("lesson",choose("course_id","Курс",opts(c,"title"))+field("title","Название","text","","required maxlength=150")+choose("kind","Тип",[["theory","Теория"],["practice","Практика"]])+area("body","Содержание","","required maxlength=30000")));
  }
  return out;
 }
 async function userView(){
  const p=await all("profiles");
  const rows=p.map(x=>[E(x.display_name||"Без имени"),E(roles[x.role]),x.id===user.id?"Текущий аккаунт":form("role",hid("target",x.id)+choose("role","Роль",Object.entries(roles),x.role),"Изменить")]);
  return panel("Пользователи и роли",table(["Имя","Роль","Назначение роли"],rows));
 }
 async function groupsView(){
  const [g,m,p]=await Promise.all([all("study_groups"),all("group_members"),all("profiles")]);
  const rows=g.map(x=>[E(x.name),E(name(p,x.teacher_id,"display_name")),E(m.filter(y=>y.group_id===x.id).map(y=>name(p,y.student_id,"display_name")).join(", ")||"—")]);
  let out=panel("Учебные группы",table(["Группа","Преподаватель","Участники"],rows));
  if(profile.role==="admin"){
   const teachers=p.filter(x=>x.role==="teacher"),students=p.filter(x=>x.role==="student");
   out+=panel("Создать группу",form("group",field("name","Название","text","","required maxlength=100")+choose("teacher_id","Преподаватель",[["","Не назначен"],...opts(teachers,"display_name")],"",false)));
   if(g.length&&teachers.length)out+=panel("Назначить преподавателя",form("teacher",choose("group_id","Группа",opts(g))+choose("teacher_id","Преподаватель",opts(teachers,"display_name"))));
   if(g.length&&students.length)out+=panel("Добавить студента",form("member",choose("group_id","Группа",opts(g))+choose("student_id","Студент",opts(students,"display_name"))));
  }
  return out;
 }
 async function tasksView(){
  const [a,g,s]=await Promise.all([all("assignments"),all("study_groups"),all("submissions")]);
  const items=a.map(x=>{
   let h=`<p>${E(name(g,x.group_id))} · Срок: ${E(x.due_date||"Без срока")}</p><p>${E(x.description)}</p>`;
   if(profile.role==="student"){
    const sub=s.find(y=>y.assignment_id===x.id&&y.student_id===user.id);
    h+=sub?`<p>${tag(sub.grade==null?"На проверке":"Оценка "+sub.grade+"/5")}</p><pre>${E(sub.answer)}</pre><p>${E(sub.feedback||"")}</p>`:form("submit",hid("assignment_id",x.id)+area("answer","Решение","","required maxlength=20000"),"Отправить на проверку");
   }
   return entry(E(x.title),h);
  }).join("");
  let out=panel("Домашние задания",items||empty);
  if(profile.role==="admin"&&!g.length)out+=panel("Сначала создайте группу",'<p>Чтобы назначить задание, необходимо создать учебную группу.</p><button class="btn btn-success" data-tab="groups">Управление группами</button>');
  if(profile.role!=="student"&&g.length)out+=panel("Новое задание",form("assignment",choose("group_id","Группа",opts(g))+field("title","Название","text","","required maxlength=150")+area("description","Условие")+field("due_date","Срок","date","",""),"Опубликовать"));
  return out;
 }
 async function reviewView(){
  const [s,a,p]=await Promise.all([all("submissions"),all("assignments"),all("profiles")]);
  const items=s.map(x=>entry(E(name(a,x.assignment_id,"title")),`<p>${E(name(p,x.student_id,"display_name"))}</p><pre>${E(x.answer)}</pre>`+form("grade",hid("id",x.id)+choose("grade","Оценка",[1,2,3,4,5].map(i=>[i,i]),x.grade||5)+area("feedback","Комментарий",x.feedback,"maxlength=4000"),"Сохранить оценку"))).join("");
  return panel("Проверка домашних работ",items||empty);
 }
 async function scheduleView(){
  const [s,g]=await Promise.all([all("class_schedule"),all("study_groups")]);
  const rows=s.sort((a,b)=>a.starts_at.localeCompare(b.starts_at)).map(x=>[E(x.title),E(name(g,x.group_id)),E(new Date(x.starts_at).toLocaleString("ru-RU"))]);
  let out=panel("Расписание",table(["Занятие","Группа","Дата и время"],rows));
  if(profile.role!=="student"&&g.length)out+=panel("Добавить занятие",form("schedule",choose("group_id","Группа",opts(g))+field("title","Название","text","","required maxlength=150")+field("starts_at","Дата и время","datetime-local"),"Добавить"));
  return out;
 }
 async function render(){
  const n=++generation;if(!user){auth();return;}
  try{
   const p=await ok(q("profiles").eq("id",user.id).single());if(n!==generation)return;
   profile=p;if(!tabs[p.role])throw Error("Неизвестная роль.");
   if(!tabs[p.role].some(([t])=>t===tab))tab="overview";
   let body="";
   if(tab==="home")body=await homeView();
   else if(["theory","practice","materials","search"].includes(tab))body=await libraryView();
   else if(tab==="overview")body=await overview();
   else if(tab==="courses")body=await courseView();
   else if(tab==="users")body=await userView();
   else if(tab==="groups")body=await groupsView();
   else if(tab==="tasks")body=await tasksView();
   else if(tab==="review")body=await reviewView();
   else if(tab==="schedule")body=await scheduleView();
   else if(tab==="profile")body=panel("Личные данные",form("profile",field("name","Имя","text",p.display_name,"required maxlength=100")+area("bio","О себе",p.bio,"maxlength=1000")));
   if(n===generation)shell(body);
  }catch(e){if(n===generation){fail(e);root.innerHTML=`<section class="auth-card"><h1>Не удалось загрузить кабинет</h1>${button("reload","Повторить")}</section>`;logout.hidden=false;}}
 }
 async function refresh(){
  const r=await db.auth.getUser();
  if(r.error||!r.data.user){user=null;profile=null;auth();return;}
  user=r.data.user;if(recovery){auth("new-password");return;}await render();
 }
 db.auth.onAuthStateChange((event,session)=>{
  if(event==="PASSWORD_RECOVERY"){recovery=true;setTimeout(()=>auth("new-password"),0);}
  else if(event==="SIGNED_OUT"){user=null;profile=null;generation++;setTimeout(()=>auth(),0);}
  else if(event==="SIGNED_IN"||event==="INITIAL_SESSION"){if(!recovery)setTimeout(()=>{if(session)refresh().catch(fail);else auth();},0);}
 });
 document.addEventListener("click",async e=>{
  const b=e.target.closest("[data-tab],[data-action]");if(!b)return;message();
  if(b.dataset.tab){e.preventDefault();tab=b.dataset.tab;selectedCourse=null;await render();return;}
  const a=b.dataset.action;if(a.startsWith("auth-")){auth(a.slice(5));return;}
  if(a==="reload"){await refresh();return;}
  if(a==="open-course"){selectedCourse=String(b.dataset.id);tab="courses";await render();return;}
  if(a==="all-courses"){selectedCourse=null;tab="courses";await render();return;}
  if(a==="progress"&&user){b.disabled=true;try{
   const id=String(b.dataset.id);
   const p=await ok(q("learning_progress").eq("user_id",user.id).eq("lesson_id",id));
   if(p.length)await ok(db.from("learning_progress").delete().eq("user_id",user.id).eq("lesson_id",id));
   else await ok(db.from("learning_progress").insert({user_id:user.id,lesson_id:id}));
   await render();
  }catch(e){fail(e);}finally{b.disabled=false;}}
 });
 logout.addEventListener("click",async()=>{try{await ok(db.auth.signOut());user=null;profile=null;recovery=false;generation++;auth();message("Вы вышли из аккаунта.");}catch(e){fail(e);}});
 document.addEventListener("submit",async e=>{
  const f=e.target;if(!f.matches("form[data-act]"))return;e.preventDefault();if(busy)return;
  busy=true;const b=f.querySelector("button[type=submit]");b.disabled=true;message();
  const v=Object.fromEntries(new FormData(f)),a=f.dataset.act;
  try{
   if(a==="search"){searchTerm=v.query||"";tab="search";await render();return;}
   if(a==="register"){const r=await ok(db.auth.signUp({email:v.email.trim(),password:v.password,options:{data:{display_name:v.name.trim()},emailRedirectTo:redirect.href}}));f.reset();if(r.session)await refresh();else{auth();message("Если регистрация доступна, проверьте письмо подтверждения. Без подтверждения вход невозможен.");}return;}
   if(a==="login"){await ok(db.auth.signInWithPassword({email:v.email.trim(),password:v.password}));f.reset();await refresh();return;}
   if(a==="reset"){await ok(db.auth.resetPasswordForEmail(v.email.trim(),{redirectTo:redirect.href}));message("Если аккаунт существует и отправка почты настроена, проверьте письмо.");f.reset();return;}
   if(a==="new-password"){await ok(db.auth.updateUser({password:v.password}));recovery=false;await refresh();message("Пароль обновлён.");return;}
   if(!user||!profile)throw Error("Войдите в аккаунт.");
   if(a==="profile")await ok(db.from("profiles").update({display_name:v.name.trim(),bio:v.bio}).eq("id",user.id).select("id").single());
   else if(a==="role")await ok(db.rpc("set_academy_role",{target:v.target,new_role:v.role}));
   else if(a==="group")await ok(db.from("study_groups").insert({name:v.name,teacher_id:v.teacher_id||null}));
   else if(a==="teacher")await ok(db.from("study_groups").update({teacher_id:v.teacher_id}).eq("id",v.group_id).select("id").single());
   else if(a==="member")await ok(db.from("group_members").insert({group_id:Number(v.group_id),student_id:v.student_id}));
   else if(a==="course")await ok(db.from("courses").insert({title:v.title,description:v.description}));
   else if(a==="lesson")await ok(db.from("lessons").insert({course_id:Number(v.course_id),title:v.title,body:v.body,kind:v.kind}));
   else if(a==="assignment")await ok(db.from("assignments").insert({group_id:Number(v.group_id),title:v.title,description:v.description,due_date:v.due_date||null}));
   else if(a==="submit")await ok(db.from("submissions").insert({assignment_id:Number(v.assignment_id),answer:v.answer}));
   else if(a==="grade")await ok(db.from("submissions").update({grade:Number(v.grade),feedback:v.feedback}).eq("id",v.id).select("id").single());
   else if(a==="schedule")await ok(db.from("class_schedule").insert({group_id:Number(v.group_id),title:v.title,starts_at:new Date(v.starts_at).toISOString()}));
   else throw Error("Неизвестная операция");
   await render();message("Изменения сохранены в базе данных.");
  }catch(e){fail(e);}finally{busy=false;b.disabled=false;}
 });
})("sb_publishable_5aA-ptioptg2kSJoDrOoHg_2_JqIFxF");
