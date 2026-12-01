(()=>{"use strict";
const home=document.getElementById("demo-home"),screen=document.getElementById("demo-screen");
const lessons=[
["Python","Переменные и типы данных","Теория","Переменные сохраняют значения. Python определяет тип автоматически.","name = 'Студент'\nprint(name)"],
["Python","Условия и циклы","Практика","Напишите цикл, выводящий числа от 1 до 5.","for i in range(1, 6):\n    print(i)"],
["JS","Основы JavaScript","Теория","JavaScript позволяет делать страницы интерактивными.","const name = 'Academy';\nconsole.log(name);"],
["JS","События DOM","Практика","Создайте кнопку и обработчик события click.","button.addEventListener('click', () => alert('Привет'));"],
["CSS","Селекторы и стили","Теория","CSS описывает оформление элементов HTML.",".card { color: #65ddb0; }"],
["CSS","Адаптивная сетка","Практика","Создайте адаптивную сетку карточек.","display: grid;\ngrid-template-columns: repeat(auto-fit, minmax(200px, 1fr));"],
["CPP","Первая программа C++","Теория","Программа начинается с функции main.","#include <iostream>\nint main() { std::cout << \"Hello\"; }"],
["Java","Классы и методы","Теория","Класс объединяет данные и методы.","class Main { public static void main(String[] args) {} }"],
["Go","Первая программа Go","Теория","В Go точка входа — функция main.","package main\nimport \"fmt\"\nfunc main(){ fmt.Println(\"Hello\") }"]
];
const courses=["Python","JS","CSS","CPP","Java","Go"];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem("gca-demo-"+k))??f}catch{return f}};
const write=(k,v)=>{try{localStorage.setItem("gca-demo-"+k,JSON.stringify(v))}catch{}};
let done=read("done",[]),role=read("role","Гость"),submitted=read("submitted",false);
const link=(route,label,cls="btn btn-success")=>'<a class="'+cls+'" href="#'+route+'">'+label+'</a>';
const entry=(l,i)=>'<article class="demo-entry"><small class="studio-eyebrow">'+esc(l[0])+' · '+esc(l[2])+'</small><h3>'+esc(l[1])+'</h3><p>'+esc(l[3])+'</p>'+link("lesson/"+i,"Открыть урок")+(done.includes(i)?' <span class="text-success">✓ Выполнено</span>':'')+'</article>';
const list=filter=>'<div class="demo-list">'+lessons.map((l,i)=>filter(l)?entry(l,i):"").join("")+'</div>';
const page=(title,body)=>{home.hidden=true;screen.hidden=false;screen.innerHTML='<div class="demo-content"><div class="demo-nav">'+link("home","← Главная","btn btn-outline-light btn-sm")+' '+link("profile","Личный кабинет","btn btn-outline-light btn-sm")+'</div><h1>'+title+'</h1><p class="text-secondary">Демонстрационные данные · изменения сохраняются только в этом браузере</p>'+body+'</div>';};
const search=q=>page("Поиск",'<form id="inner-search"><label for="query">Учебные материалы</label><input id="query" class="form-control" value="'+esc(q)+'"><button class="btn btn-success">Найти</button></form>'+ (lessons.some(l=>l.join(" ").toLowerCase().includes(q.toLowerCase()))?list(l=>l.join(" ").toLowerCase().includes(q.toLowerCase())):"<p>Ничего не найдено.</p>"));

const initialLms=()=>({student:{name:"Алексей Смирнов",group:"PY-101",bio:"Изучаю Python и веб-разработку"},teacher:{name:"Ирина Волкова",specialty:"Python · JavaScript",bio:"Помогаю студентам осваивать программирование"},users:[{id:1,name:"Алексей Смирнов",role:"Студент",group:"PY-101",active:true},{id:2,name:"Мария Кузнецова",role:"Студент",group:"PY-101",active:true},{id:3,name:"Ирина Волкова",role:"Преподаватель",group:"PY-101",active:true}],groups:[{id:"PY-101",name:"Python — старт",teacher:"Ирина Волкова"},{id:"WEB-102",name:"Веб-разработка",teacher:"Ирина Волкова"}],tasks:[{id:"t1",title:"Python: первый цикл",course:"Python",group:"PY-101",description:"Выведите числа от 1 до 5 с помощью цикла for.",due:"",solution:"for i in range(1, 6):\n    print(i)"}],submissions:[],audit:[],schedule:[{id:"s1",day:"Понедельник",time:"18:00",title:"Python: основы",group:"PY-101"},{id:"s2",day:"Среда",time:"18:30",title:"Практическое занятие",group:"PY-101"}]});
let lms=read("lms-v2",null)||initialLms();
const saveLms=(message)=>{if(message){lms.audit.unshift({time:new Date().toLocaleString("ru-RU"),message});lms.audit=lms.audit.slice(0,100);}write("lms-v2",lms);};
const btn=(action,label,id="",cls="btn btn-success btn-sm")=>'<button type="button" class="'+cls+'" data-lms="'+action+'" data-id="'+esc(id)+'">'+label+'</button>';
const input=(name,label,value="",type="text",extra="")=>'<label class="form-label" for="lms-'+name+'">'+label+'</label><input id="lms-'+name+'" class="form-control" name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+extra+'>';
const area=(name,label,value="",required="")=>'<label class="form-label" for="lms-'+name+'">'+label+'</label><textarea class="form-control" id="lms-'+name+'" name="'+name+'" rows="4" '+required+'>'+esc(value)+'</textarea>';
const selectField=(name,label,values,current="")=>'<label class="form-label" for="lms-'+name+'">'+label+'</label><select class="form-select" id="lms-'+name+'" name="'+name+'">'+values.map(v=>'<option value="'+esc(v)+'"'+(v===current?' selected':'')+'>'+esc(v)+'</option>').join("")+'</select>';
const form=(kind,contents,label="Сохранить")=>'<form data-lms-form="'+kind+'">'+contents+'<button class="btn btn-success" type="submit">'+label+'</button></form>';
const metric=(label,value,detail="")=>'<div class="lms-metric"><small>'+label+'</small><strong>'+esc(value)+'</strong><span>'+detail+'</span></div>';
const metrics=(...m)=>'<div class="lms-metrics">'+m.join("")+'</div>';
const panel=(title,body)=>'<section class="lms-panel"><h2>'+title+'</h2>'+body+'</section>';
const empty=message=>'<div class="lms-empty">'+message+'</div>';
const table=(heads,rows)=>rows.length?'<div class="table-responsive"><table class="table lms-table"><thead><tr>'+heads.map(h=>'<th scope="col">'+h+'</th>').join("")+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>':empty("Пока нет записей.");
const tag=(s,t="")=>'<span class="lms-tag '+t+'">'+esc(s)+'</span>';
const average=()=>{const grades=lms.submissions.filter(s=>s.grade!==null).map(s=>Number(s.grade));return grades.length?(grades.reduce((a,b)=>a+b,0)/grades.length).toFixed(1):"—"};
const tabs={profile:[["overview","Обзор"],["courses","Мои курсы"],["tasks","Задания"],["grades","Оценки"],["schedule","Расписание"],["settings","Мой профиль"]],teacher:[["overview","Обзор"],["students","Студенты"],["tasks","Задания"],["review","Проверка работ"],["schedule","Расписание"],["settings","Мой профиль"]],admin:[["overview","Обзор"],["users","Пользователи"],["groups","Группы"],["content","Материалы"],["audit","Журнал событий"],["settings","Настройки"]]};
function dashboard(kind,tab,body){
 const titles={profile:"Кабинет студента",teacher:"Кабинет преподавателя",admin:"Административная панель"};
 const names={profile:lms.student.name,teacher:lms.teacher.name,admin:"Администратор"};
 const who={profile:"СТУДЕНТ",teacher:"ПРЕПОДАВАТЕЛЬ",admin:"АДМИНИСТРАТОР"};
 home.hidden=true;screen.hidden=false;
 screen.innerHTML='<div class="lms-shell"><aside class="lms-side"><a href="#home" class="lms-back">← На главную</a><div class="lms-person"><span class="lms-avatar">'+esc(names[kind].split(" ").map(x=>x[0]).slice(0,2).join(""))+'</span><strong>'+esc(names[kind])+'</strong><small>'+who[kind]+'</small></div><nav aria-label="Разделы кабинета">'+tabs[kind].map(([key,label])=>'<a '+(tab===key?'aria-current="page"':'')+' href="#'+kind+'/'+key+'">'+label+'</a>').join("")+'</nav><div class="lms-switch"><small>ПЕРЕКЛЮЧИТЬ ДЕМО-РОЛЬ</small>'+link("profile","Студент","btn btn-outline-light btn-sm")+' '+link("teacher","Преподаватель","btn btn-outline-light btn-sm")+' '+link("admin","Администратор","btn btn-outline-light btn-sm")+'</div></aside><div class="lms-main"><header class="lms-header"><div><span class="studio-eyebrow">GREEN CODE ACADEMY · LMS</span><h1>'+titles[kind]+'</h1><p>Демонстрационный режим · данные хранятся только в этом браузере</p></div>'+tag("DEMO")+'</header><div id="lms-notice" role="status"></div>'+body+'</div></div>';
}
const studentTasks=()=>lms.tasks.filter(t=>t.group===lms.student.group);
const subFor=id=>lms.submissions.find(s=>s.taskId===id);
const status=s=>!s?tag("Не сдано"):s.grade===null?tag("На проверке","wait"):tag("Оценка "+s.grade,"ok");
const taskRows=()=>studentTasks().map(t=>[esc(t.title),esc(t.course),esc(t.due||"Без срока"),status(subFor(t.id)),link("profile/task-"+encodeURIComponent(t.id),"Открыть","btn btn-outline-light btn-sm")]);
const scheduleTable=group=>table(["День","Время","Занятие","Группа"],lms.schedule.filter(s=>!group||s.group===group).map(s=>[esc(s.day),esc(s.time),esc(s.title),esc(s.group)]));
function studentView(tab){
 let body="",tasks=studentTasks(),graded=lms.submissions.filter(s=>s.grade!==null);
 if(tab==="overview"){body=metrics(metric("Пройдено уроков",done.length+" / "+lessons.length,"Учебный прогресс"),metric("Домашние задания",tasks.length,"Назначено группе"),metric("Средний балл",average(),"Из 5"),metric("На проверке",lms.submissions.filter(s=>s.grade===null).length,"Ожидают оценки"))+panel("Продолжить обучение",'<p>Ваш прогресс: '+Math.round(done.length/lessons.length*100)+'%</p><progress value="'+done.length+'" max="'+lessons.length+'" style="width:100%"></progress><div class="demo-actions">'+link("materials","Открыть библиотеку")+link("profile/tasks","Мои задания","btn btn-outline-light")+'</div>')+panel("Ближайшие задания",table(["Задание","Курс","Срок","Статус",""],taskRows()));}
 else if(tab==="courses")body=panel("Мои направления",'<div class="course-grid">'+courses.map(c=>{const ids=lessons.map((l,i)=>l[0]===c?i:-1).filter(i=>i>=0),n=ids.filter(i=>done.includes(i)).length;return '<a class="course-card" href="#course/'+encodeURIComponent(c)+'"><span class="course-icon">'+esc(c)+'</span><h3>'+esc(c)+'</h3><p>'+n+' из '+ids.length+' уроков</p><progress value="'+n+'" max="'+ids.length+'"></progress></a>';}).join("")+'</div>');
 else if(tab==="tasks")body=panel("Домашние задания",table(["Задание","Курс","Срок","Статус",""],taskRows()));
 else if(tab.startsWith("task-")){const t=tasks.find(x=>x.id===tab.slice(5));if(!t)body=empty("Задание не найдено.");else{const s=subFor(t.id);body=panel(esc(t.title),'<p>'+esc(t.description)+'</p><p>'+status(s)+'</p>'+(s&&s.grade!==null?'<p>Комментарий преподавателя: '+esc(s.feedback||"—")+'</p>':'')+form("submit-task",'<input type="hidden" name="task" value="'+esc(t.id)+'">'+area("answer","Решение (тестовый код)",s?.answer||t.solution||"","required maxlength=6000"),s?"Отправить повторно":"Отправить на проверку"));}}
 else if(tab==="grades")body=panel("Журнал оценок",table(["Задание","Оценка","Комментарий"],graded.map(s=>[esc(lms.tasks.find(t=>t.id===s.taskId)?.title||"Задание"),tag(s.grade+" / 5","ok"),esc(s.feedback||"—")])));
 else if(tab==="schedule")body=panel("Моё расписание",scheduleTable(lms.student.group));
 else if(tab==="settings")body=panel("Персональные данные",form("student-settings",input("name","Демонстрационное имя",lms.student.name,"text","required maxlength=80")+selectField("group","Учебная группа",lms.groups.map(g=>g.id),lms.student.group)+area("bio","О себе",lms.student.bio,"maxlength=400")));
 else return studentView("overview");
 dashboard("profile",tab,body);
}
function teacherView(tab){
 let body="",pending=lms.submissions.filter(s=>s.grade===null);
 if(tab==="overview")body=metrics(metric("Студенты",lms.users.filter(u=>u.role==="Студент"&&u.active).length,"Активные"),metric("Задания",lms.tasks.length,"Опубликовано"),metric("На проверке",pending.length,"Новые решения"),metric("Средний балл",average(),"Из 5"))+panel("Рабочий стол",'<div class="demo-actions">'+link("teacher/tasks","Создать задание")+link("teacher/review","Проверить работы","btn btn-outline-light")+link("teacher/students","Список студентов","btn btn-outline-light")+'</div>')+panel("Последние работы",table(["Студент","Задание","Статус"],lms.submissions.map(s=>[esc(lms.student.name),esc(lms.tasks.find(t=>t.id===s.taskId)?.title||"Задание"),status(s)])));
 else if(tab==="students")body=panel("Студенты и группы",table(["Имя","Группа","Статус","Прогресс"],lms.users.filter(u=>u.role==="Студент").map(u=>[esc(u.name),esc(u.group),tag(u.active?"Активен":"Отключён",u.active?"ok":""),u.id===1?done.length+" / "+lessons.length:"—"])));
 else if(tab==="tasks")body=panel("Новое домашнее задание",form("new-task",input("title","Название","","text","required maxlength=120")+selectField("course","Курс",courses)+selectField("group","Группа",lms.groups.map(g=>g.id))+input("due","Срок сдачи","","date")+area("description","Условие задания","","required maxlength=2000"),"Опубликовать задание"))+panel("Мои задания",table(["Название","Курс","Группа","Срок",""],lms.tasks.map(t=>[esc(t.title),esc(t.course),esc(t.group),esc(t.due||"—"),btn("delete-task","Удалить",t.id,"btn btn-outline-danger btn-sm")])));
 else if(tab==="review")body=panel("Проверка домашних работ",lms.submissions.length?lms.submissions.map(s=>'<article class="demo-entry mb-3"><h3>'+esc(lms.tasks.find(t=>t.id===s.taskId)?.title||"Задание")+'</h3><p>'+esc(lms.student.name)+' · '+status(s)+'</p><pre><code>'+esc(s.answer)+'</code></pre>'+form("grade",'<input type="hidden" name="task" value="'+esc(s.taskId)+'">'+selectField("grade","Оценка",["5","4","3","2","1"],String(s.grade??5))+area("feedback","Комментарий",s.feedback||"","maxlength=1500"),"Сохранить оценку")+'</article>').join(""):empty("Работ пока нет. Отправьте решение из кабинета студента."));
 else if(tab==="schedule")body=panel("Расписание",scheduleTable())+panel("Добавить занятие",form("new-schedule",selectField("day","День",["Понедельник","Вторник","Среда","Четверг","Пятница","Суббота","Воскресенье"])+input("time","Время","18:00","time","required")+input("title","Название","","text","required maxlength=120")+selectField("group","Группа",lms.groups.map(g=>g.id)),"Добавить"));
 else if(tab==="settings")body=panel("Профиль преподавателя",form("teacher-settings",input("name","Имя",lms.teacher.name,"text","required maxlength=80")+input("specialty","Специализация",lms.teacher.specialty,"text","maxlength=100")+area("bio","О себе",lms.teacher.bio,"maxlength=400")));
 else return teacherView("overview");
 dashboard("teacher",tab,body);
}
function adminView(tab){
 let body="";
 if(tab==="overview")body=metrics(metric("Пользователи",lms.users.length,"Всего"),metric("Группы",lms.groups.length,"Учебные"),metric("Материалы",lessons.length,"Доступно"),metric("Работы",lms.submissions.length,"Отправлено"))+panel("Управление платформой",'<div class="demo-actions">'+link("admin/users","Пользователи")+link("admin/groups","Группы","btn btn-outline-light")+link("admin/content","Материалы","btn btn-outline-light")+'</div>')+panel("Последние события",table(["Время","Событие"],lms.audit.slice(0,5).map(a=>[esc(a.time),esc(a.message)])));
 else if(tab==="users")body=panel("Пользователи",table(["Имя","Роль","Группа","Статус",""],lms.users.map(u=>[esc(u.name),esc(u.role),esc(u.group),tag(u.active?"Активен":"Отключён",u.active?"ok":""),btn("toggle-user",u.active?"Отключить":"Включить",u.id,"btn btn-outline-light btn-sm")])) )+panel("Добавить пользователя",form("new-user",input("name","Демонстрационное имя","","text","required maxlength=80")+selectField("role","Роль",["Студент","Преподаватель","Администратор"])+selectField("group","Группа",lms.groups.map(g=>g.id)),"Добавить"));
 else if(tab==="groups")body=panel("Учебные группы",table(["Код","Название","Преподаватель","Участники"],lms.groups.map(g=>[esc(g.id),esc(g.name),esc(g.teacher),String(lms.users.filter(u=>u.group===g.id&&u.role==="Студент").length)])))+panel("Создать группу",form("new-group",input("id","Код группы","","text","required maxlength=30")+input("name","Название","","text","required maxlength=80")+input("teacher","Преподаватель",lms.teacher.name,"text","required maxlength=80"),"Создать"));
 else if(tab==="content")body=panel("Каталог учебных материалов",table(["Курс","Название","Тип",""],lessons.map((l,i)=>[esc(l[0]),esc(l[1]),esc(l[2]),link("lesson/"+i,"Просмотр","btn btn-outline-light btn-sm")])))+panel("Добавить демо-материал",form("new-lesson",selectField("course","Направление",courses)+input("title","Название","","text","required maxlength=120")+selectField("type","Тип",["Теория","Практика"])+area("description","Описание","","required maxlength=2000")+area("code","Пример кода","","maxlength=4000"),"Добавить"));
 else if(tab==="audit")body=panel("Журнал действий",table(["Время","Действие"],lms.audit.map(a=>[esc(a.time),esc(a.message)])));
 else if(tab==="settings")body=panel("Настройки демонстрации",'<p>Все роли открыты для тестирования. Настоящих прав доступа, паролей и серверной базы данных нет.</p><p>Сброс удалит только демонстрационные изменения этого браузера.</p>'+btn("reset-all","Сбросить демо-данные","","btn btn-outline-danger"));
 else return adminView("overview");
 dashboard("admin",tab,body);
}
const extraLessons=read("extra-lessons",[]);if(Array.isArray(extraLessons))lessons.push(...extraLessons);
const baseLessonCount=9;
function lmsNotice(message){const n=document.getElementById("lms-notice");if(n){n.textContent=message;n.className="alert alert-success";}}
document.addEventListener("submit",e=>{
 const f=e.target,k=f.dataset.lmsForm;if(!k)return;e.preventDefault();
 const data=Object.fromEntries(new FormData(f)),v=key=>String(data[key]||"").trim();let message="";
 if(k==="student-settings"){lms.student={name:v("name"),group:v("group"),bio:v("bio")};Object.assign(lms.users.find(u=>u.id===1),{name:lms.student.name,group:lms.student.group});message="Профиль студента обновлён";}
 else if(k==="teacher-settings"){const old=lms.teacher.name;lms.teacher={name:v("name"),specialty:v("specialty"),bio:v("bio")};lms.users.find(u=>u.id===3).name=lms.teacher.name;lms.groups.forEach(g=>{if(g.teacher===old)g.teacher=lms.teacher.name});message="Профиль преподавателя обновлён";}
 else if(k==="new-task"){lms.tasks.push({id:"t"+Date.now(),title:v("title"),course:v("course"),group:v("group"),description:v("description"),due:v("due"),solution:""});message="Задание опубликовано: "+v("title");}
 else if(k==="submit-task"){if(!studentTasks().some(t=>t.id===v("task")))return;const s={taskId:v("task"),answer:v("answer"),grade:null,feedback:""};lms.submissions=lms.submissions.filter(x=>x.taskId!==s.taskId);lms.submissions.push(s);message="Студент отправил решение";}
 else if(k==="grade"){const s=subFor(v("task"));if(!s)return;s.grade=Number(v("grade"));s.feedback=v("feedback");message="Преподаватель выставил оценку "+s.grade;}
 else if(k==="new-user"){lms.users.push({id:Date.now(),name:v("name"),role:v("role"),group:v("group"),active:true});message="Создан пользователь: "+v("name");}
 else if(k==="new-group"){if(lms.groups.some(g=>g.id.toLowerCase()===v("id").toLowerCase())){lmsNotice("Группа с таким кодом уже существует.");return;}lms.groups.push({id:v("id"),name:v("name"),teacher:v("teacher")});message="Создана группа "+v("id");}
 else if(k==="new-schedule"){lms.schedule.push({id:"s"+Date.now(),day:v("day"),time:v("time"),title:v("title"),group:v("group")});message="Добавлено занятие: "+v("title");}
 else if(k==="new-lesson"){lessons.push([v("course"),v("title"),v("type"),v("description"),v("code")]);write("extra-lessons",lessons.slice(baseLessonCount));message="Добавлен материал: "+v("title");}
 else return;
 saveLms(message);render();lmsNotice(message);
});
document.addEventListener("click",e=>{const b=e.target.closest("[data-lms]");if(!b)return;const id=b.dataset.id;let message="";
 if(b.dataset.lms==="toggle-user"){const u=lms.users.find(u=>String(u.id)===id);if(!u)return;u.active=!u.active;message="Статус пользователя изменён: "+u.name;}
 else if(b.dataset.lms==="delete-task"){if(!confirm("Удалить демонстрационное задание и его решение?"))return;lms.tasks=lms.tasks.filter(t=>t.id!==id);lms.submissions=lms.submissions.filter(s=>s.taskId!==id);message="Задание удалено";}
 else if(b.dataset.lms==="reset-all"){if(!confirm("Сбросить все локальные демо-данные?"))return;lms=initialLms();lessons.splice(baseLessonCount);done=[];role="Гость";submitted=false;write("done",[]);write("role",role);write("submitted",false);write("extra-lessons",[]);message="Демо-данные сброшены";}
 else return;saveLms(message);render();lmsNotice(message);
});

function render(){
 let hash=location.hash.slice(1)||"home", parts=hash.split("/"),route=parts[0],arg=parts.slice(1).join("/");
 try{arg=decodeURIComponent(arg)}catch{arg=""}
 if(route==="main-content")return;
 if(route==="profile"||route==="teacher"||route==="admin"||route==="assignments"){if(route==="profile"||route==="assignments")studentView(route==="assignments"?"tasks":arg||"overview");else if(route==="teacher")teacherView(arg||"overview");else adminView(arg||"overview");window.scrollTo(0,0);return;}
 if(route==="home"){screen.hidden=true;home.hidden=false;return}
 if(route==="courses")page("Курсы программирования",'<div class="course-grid">'+courses.map(c=>'<a class="course-card" href="#course/'+encodeURIComponent(c)+'"><span class="course-icon">'+esc(c)+'</span><h3>'+esc(c)+'</h3><p>Открыть учебные материалы</p></a>').join("")+'</div>');
 else if(route==="course")page("Курс: "+esc(arg),list(l=>l[0].toLowerCase()===arg.toLowerCase()));
 else if(["theory","practice","materials"].includes(route))page(({theory:"Теория",practice:"Практика",materials:"Библиотека материалов"})[route],list(l=>route==="materials"||l[2]===(route==="theory"?"Теория":"Практика")));
 else if(route==="lesson"&&lessons[Number(arg)]){let i=Number(arg),l=lessons[i];page(esc(l[1]),'<p>'+esc(l[3])+'</p><pre><code>'+esc(l[4])+'</code></pre><button class="btn btn-success" data-done="'+i+'">'+(done.includes(i)?"✓ Выполнено (отменить)":"Отметить выполненным")+'</button> '+link("materials","К материалам","btn btn-outline-light"));}
 else if(route==="search")search(arg);
 else if(route==="login"||route==="register")page(route==="login"?"Вход":"Регистрация",'<p>Это пробный вход без пароля и адреса почты. Настоящая регистрация требует Flask.</p><button class="btn btn-success" data-role="Студент">Войти как демо-студент</button> '+link("reset","Восстановление пароля","btn btn-outline-light"));
 else if(route==="profile-old")page("Личный кабинет",'<h2>Пользователь: '+esc(role)+'</h2><p class="demo-count">'+done.length+' / '+lessons.length+'</p><p>Пройдено демонстрационных уроков</p><progress value="'+done.length+'" max="'+lessons.length+'" style="width:100%"></progress><div class="demo-actions">'+link("materials","Продолжить обучение")+'<button class="btn btn-outline-light" data-role="Гость">Выйти</button><button class="btn btn-outline-light" data-clear>Сбросить демо-прогресс</button></div>');
 else if(route==="assignments-old")page("Домашние задания",'<article class="demo-entry"><h3>Python: первый цикл</h3><p>Выведите числа от 1 до 5. Отправка моделируется в браузере.</p><form id="assignment"><label for="answer">Тестовое решение</label><textarea class="form-control" id="answer" required rows="5">for i in range(1, 6):\n    print(i)</textarea><button class="btn btn-success">Отправить демо-решение</button></form><p id="assignment-status" class="text-success">'+(submitted?"✓ Демо-решение отправлено":"")+'</p></article>');
 else if(route==="videos")page("Видеоуроки",'<article class="demo-entry"><h3>Первое знакомство с Python</h3><p>Предпросмотр каталога. Видеофайлы в эту Pages-сборку не включены.</p>'+link("lesson/0","Открыть текстовый урок")+'</article>');
 else if(route==="admin-old")page("Демо-панель администратора",'<p>Настоящие права доступа и управление БД отсутствуют.</p><div class="demo-entry"><h3>Материалы: '+lessons.length+'</h3><p>Учебные направления: '+courses.length+'</p>'+link("materials","Просмотреть каталог")+'</div><div class="demo-actions">'+link("teacher","Кабинет преподавателя","btn btn-outline-light")+'</div>');
 else if(route==="teacher-old")page("Демо-кабинет преподавателя",'<div class="demo-entry"><h3>Домашние задания</h3><p>'+(submitted?"1 демонстрационное решение на проверке":"Нет демонстрационных решений")+'</p>'+link("assignments","Перейти к заданиям")+'</div>');
 else if(route==="contact")page("Обратная связь",'<p>Демонстрация формы, сообщения никуда не отправляются.</p><form id="contact-form"><label for="msg">Тестовое сообщение (без личных данных)</label><textarea id="msg" class="form-control" required></textarea><button class="btn btn-success">Проверить отправку</button></form><p id="contact-status" class="text-success"></p>');
 else if(route==="reset")page("Восстановление пароля",'<p>В демо нет настоящих аккаунтов и почтового сервера.</p>'+link("login","Вернуться ко входу"));
 else page("Страница не найдена",link("home","На главную"));
 window.scrollTo(0,0);
}
document.addEventListener("submit",e=>{const f=e.target;if(!["demoSearch","inner-search","assignment","contact-form"].includes(f.id))return;e.preventDefault();if(f.id==="demoSearch"||f.id==="inner-search"){const q=f.querySelector("input").value.trim();const h="#search/"+encodeURIComponent(q);if(location.hash===h)render();else location.hash=h;}else if(f.id==="assignment"){submitted=true;write("submitted",true);document.getElementById("assignment-status").textContent="✓ Демо-решение отправлено. Реальной отправки нет.";}else{document.getElementById("contact-status").textContent="✓ Форма проверена. Реальной отправки нет.";f.reset();}});
document.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;if(b.hasAttribute("data-done")){const i=Number(b.dataset.done);done=done.includes(i)?done.filter(x=>x!==i):[...done,i];write("done",done);render();}else if(b.hasAttribute("data-role")){role=b.dataset.role;write("role",role);if(location.hash==="#profile")render();else location.hash="#profile";}else if(b.hasAttribute("data-clear")){done=[];submitted=false;write("done",done);write("submitted",false);render();}});
window.addEventListener("hashchange",render);render();
})();