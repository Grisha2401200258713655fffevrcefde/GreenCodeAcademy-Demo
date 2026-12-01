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
function render(){
 let hash=location.hash.slice(1)||"home", parts=hash.split("/"),route=parts[0],arg=parts.slice(1).join("/");
 try{arg=decodeURIComponent(arg)}catch{arg=""}
 if(route==="main-content")return;
 if(route==="home"){screen.hidden=true;home.hidden=false;return}
 if(route==="courses")page("Курсы программирования",'<div class="course-grid">'+courses.map(c=>'<a class="course-card" href="#course/'+encodeURIComponent(c)+'"><span class="course-icon">'+esc(c)+'</span><h3>'+esc(c)+'</h3><p>Открыть учебные материалы</p></a>').join("")+'</div>');
 else if(route==="course")page("Курс: "+esc(arg),list(l=>l[0].toLowerCase()===arg.toLowerCase()));
 else if(["theory","practice","materials"].includes(route))page(({theory:"Теория",practice:"Практика",materials:"Библиотека материалов"})[route],list(l=>route==="materials"||l[2]===(route==="theory"?"Теория":"Практика")));
 else if(route==="lesson"&&lessons[Number(arg)]){let i=Number(arg),l=lessons[i];page(esc(l[1]),'<p>'+esc(l[3])+'</p><pre><code>'+esc(l[4])+'</code></pre><button class="btn btn-success" data-done="'+i+'">'+(done.includes(i)?"✓ Выполнено (отменить)":"Отметить выполненным")+'</button> '+link("materials","К материалам","btn btn-outline-light"));}
 else if(route==="search")search(arg);
 else if(route==="login"||route==="register")page(route==="login"?"Вход":"Регистрация",'<p>Это пробный вход без пароля и адреса почты. Настоящая регистрация требует Flask.</p><button class="btn btn-success" data-role="Студент">Войти как демо-студент</button> '+link("reset","Восстановление пароля","btn btn-outline-light"));
 else if(route==="profile")page("Личный кабинет",'<h2>Пользователь: '+esc(role)+'</h2><p class="demo-count">'+done.length+' / '+lessons.length+'</p><p>Пройдено демонстрационных уроков</p><progress value="'+done.length+'" max="'+lessons.length+'" style="width:100%"></progress><div class="demo-actions">'+link("materials","Продолжить обучение")+'<button class="btn btn-outline-light" data-role="Гость">Выйти</button><button class="btn btn-outline-light" data-clear>Сбросить демо-прогресс</button></div>');
 else if(route==="assignments")page("Домашние задания",'<article class="demo-entry"><h3>Python: первый цикл</h3><p>Выведите числа от 1 до 5. Отправка моделируется в браузере.</p><form id="assignment"><label for="answer">Тестовое решение</label><textarea class="form-control" id="answer" required rows="5">for i in range(1, 6):\n    print(i)</textarea><button class="btn btn-success">Отправить демо-решение</button></form><p id="assignment-status" class="text-success">'+(submitted?"✓ Демо-решение отправлено":"")+'</p></article>');
 else if(route==="videos")page("Видеоуроки",'<article class="demo-entry"><h3>Первое знакомство с Python</h3><p>Предпросмотр каталога. Видеофайлы в эту Pages-сборку не включены.</p>'+link("lesson/0","Открыть текстовый урок")+'</article>');
 else if(route==="admin")page("Демо-панель администратора",'<p>Настоящие права доступа и управление БД отсутствуют.</p><div class="demo-entry"><h3>Материалы: '+lessons.length+'</h3><p>Учебные направления: '+courses.length+'</p>'+link("materials","Просмотреть каталог")+'</div><div class="demo-actions">'+link("teacher","Кабинет преподавателя","btn btn-outline-light")+'</div>');
 else if(route==="teacher")page("Демо-кабинет преподавателя",'<div class="demo-entry"><h3>Домашние задания</h3><p>'+(submitted?"1 демонстрационное решение на проверке":"Нет демонстрационных решений")+'</p>'+link("assignments","Перейти к заданиям")+'</div>');
 else if(route==="contact")page("Обратная связь",'<p>Демонстрация формы, сообщения никуда не отправляются.</p><form id="contact-form"><label for="msg">Тестовое сообщение (без личных данных)</label><textarea id="msg" class="form-control" required></textarea><button class="btn btn-success">Проверить отправку</button></form><p id="contact-status" class="text-success"></p>');
 else if(route==="reset")page("Восстановление пароля",'<p>В демо нет настоящих аккаунтов и почтового сервера.</p>'+link("login","Вернуться ко входу"));
 else page("Страница не найдена",link("home","На главную"));
 window.scrollTo(0,0);
}
document.addEventListener("submit",e=>{const f=e.target;if(!["demoSearch","inner-search","assignment","contact-form"].includes(f.id))return;e.preventDefault();if(f.id==="demoSearch"||f.id==="inner-search"){const q=f.querySelector("input").value.trim();const h="#search/"+encodeURIComponent(q);if(location.hash===h)render();else location.hash=h;}else if(f.id==="assignment"){submitted=true;write("submitted",true);document.getElementById("assignment-status").textContent="✓ Демо-решение отправлено. Реальной отправки нет.";}else{document.getElementById("contact-status").textContent="✓ Форма проверена. Реальной отправки нет.";f.reset();}});
document.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;if(b.hasAttribute("data-done")){const i=Number(b.dataset.done);done=done.includes(i)?done.filter(x=>x!==i):[...done,i];write("done",done);render();}else if(b.hasAttribute("data-role")){role=b.dataset.role;write("role",role);if(location.hash==="#profile")render();else location.hash="#profile";}else if(b.hasAttribute("data-clear")){done=[];submitted=false;write("done",done);write("submitted",false);render();}});
window.addEventListener("hashchange",render);render();
})();