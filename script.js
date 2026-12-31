const $=s=>document.querySelector(s), app=$('#app');
const rs=p=>'₹'+(p/100).toFixed(2);
const say=t=>$('#msg').textContent=t||'';

const posterData={
"leo":"data:image/jpeg;base64,...(image data removed)...",
"jailer":"data:image/jpeg;base64,...(image data removed)...",
"master":"data:image/jpeg;base64,...(image data removed)...",
"96":"data:image/jpeg;base64,...(image data removed)...",
"3-idiots":"data:image/jpeg;base64,...(image data removed)...",
"interstellar":"data:image/jpeg;base64,...(image data removed)...",
"inception":"data:image/jpeg;base64,...(image data removed)...",
"sholay":"data:image/jpeg;base64,...(image data removed)...",
"premam":"data:image/jpeg;base64,...(image data removed)...",
"manichitrathazhu":"data:image/jpeg;base64,...(image data removed)..."
};

const movies=[
['M2','Leo','Action',8.2,'leo','now'],
['M3','Jailer','Action',8.1,'jailer','now'],
['M4','Master','Action',7.8,'master','now'],
['M21','96','Drama',8.5,'96','now','Tamil'],
['M6','Interstellar','Drama',8.7,'interstellar','now','English'],
['M7','Inception','Action',8.8,'inception','now','English'],
['M10','3 Idiots','Comedy',8.4,'3-idiots','now','Hindi'],
['M22','Sholay','Action',8.1,'sholay','now','Hindi'],
['M13','Premam','Comedy',8.3,'premam','now','Malayalam'],
['M19','Manichitrathazhu','Horror',8.7,'manichitrathazhu','now','Malayalam']
].map(([id,title,genre,rating,img,status,language='Tamil'])=>({
id,title,genre,rating,img,status,language,
duration:150,formats:['2D']
}));

const layout={
rows:[...'ABCDEFGHJK'],
cols:16,
aisleAfter:8,
categories:{
recliner:['A','B'],
gold:['C','D','E','F'],
silver:['G','H','J','K']
}
};

const addonList=[
{id:'combo1',name:'Popcorn + Pepsi',price:45000},
{id:'combo2',name:'Nachos + Coke',price:35000}
];

const BASE={
silver:15000,
gold:22000,
recliner:35000
};

const hash=s=>[...s].reduce(
(h,c)=>(Math.imul(h,31)+c.charCodeAt(0))>>>0,7
);

const iso=d=>
`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;

const dates=Array.from({length:7},(_,i)=>{
const d=new Date();
d.setDate(d.getDate()+i);
return iso(d);
});

const allIds=layout.rows.flatMap(r=>
Array.from({length:layout.cols},(_,i)=>r+(i+1))
);

function makeShow(movieId,cinema,date,time){
const id=[movieId,cinema,date,time].join('|');
const limit=20+hash(id)%65;
return {
id,movieId,cinema,date,time,layout,
booked:allIds.filter(s=>hash(id+s)%100<limit)
};
}

let memory=[];

const load=()=>{
try{
return JSON.parse(localStorage.getItem('bms:bookings'))||memory;
}catch(e){
return memory;
}
};

const save=b=>{
memory=b;
try{
localStorage.setItem('bms:bookings',JSON.stringify(b));
}catch(e){}
};

const rival={};

const bookedSet=show=>new Set([
...show.booked,
...(rival[show.id]||[]),
...load()
.filter(b=>b.showId===show.id&&b.status==='confirmed')
.flatMap(b=>b.seats.map(s=>s.id))
]);

const started=(date,time)=>
new Date(date+'T'+time)<=new Date();

// Seat price calculation
function seatPrice(show,seatId){
const row=seatId.match(/^[A-Z]+/)[0];

const category=Object.keys(show.layout.categories)
.find(k=>show.layout.categories[k].includes(row));

const day=new Date(show.date+'T12:00:00Z').getUTCDay();

const multiplier=(day===0||day===6)&&
+show.time.slice(0,2)>=18?1.2:1;

return {
category,
price:Math.round(BASE[category]*multiplier)
};
}

// Total calculation
function totals(seats,addons,show){
const tickets=seats.reduce(
(s,id)=>s+seatPrice(show,id).price,0
);

const food=addons.reduce(
(s,a)=>s+a.price*a.qty,0
);

const fee=3000*seats.length;
const gst=Math.round(fee*0.18);

return {
tickets,
addons:food,
fee,
gst,
total:tickets+food+fee+gst
};
}

function gaps(booked,selected){
const found=[];

for(const r of layout.rows)
for(const [from,to] of [
[1,layout.aisleAfter],
[layout.aisleAfter+1,layout.cols]
]){
const taken=n=>
n<from||n>to||booked.has(r+n)||selected.has(r+n);

for(let n=from;n<=to;n++)
if(!taken(n)&&taken(n-1)&&taken(n+1))
found.push(r+n);
}

return found;
}

function leavesSingleGap(state){
const before=new Set(gaps(state.booked,new Set()));
return gaps(state.booked,state.selected)
.some(s=>!before.has(s));
}

function toggleSeat(state,id){
if(state.booked.has(id))
return {error:'That seat is already booked.'};

if(!state.selected.has(id)&&state.selected.size>=6)
return {error:'You can select up to 6 seats per booking.'};

state.selected.has(id)?
state.selected.delete(id):
state.selected.add(id);

return {
warn:leavesSingleGap(state)?
'This leaves a single empty seat in a row.':null
};
}

// Screen variables
let show,state,qty,focus='A1';

let filter={
status:'now',
language:'',
genre:'',
format:''
};

let pick={
cinema:'Sivam Cinema',
date:dates[0],
time:''
};

const movie=id=>movies.find(m=>m.id===id);

const opts=(list,sel)=>list.map(([v,t])=>
`<option value="${v}" ${v===sel?'selected':''}>${t}</option>`
).join('');

const poster=m=>
`<div class="poster">${m.title}
<img src="${posterData[m.img]}"
alt="${m.title} poster"
onerror="this.remove()"></div>`;

const chips=(key,list)=>
`<div class="card"><b>${key}</b>
<button data-f="${key}" data-v="">Clear</button>
<div class="row">
${list.map(v=>`
<button class="chip"
data-f="${key}"
data-v="${v}"
aria-pressed="${filter[key]===v}">
${v}
</button>`).join('')}
</div></div>`;

function showMovies(){
say();

const q=$('#search').value.toLowerCase();

const list=movies.filter(m=>
m.status===filter.status&&
m.title.toLowerCase().includes(q)&&
(!filter.language||m.language===filter.language)&&
(!filter.genre||m.genre===filter.genre)&&
(!filter.format||m.formats.includes(filter.format))
);

app.innerHTML=`
<h2>Welcome to CINE TICKET</h2>
<p>Mettupalayam Movie Ticket Booking</p>

<div class="home">
<aside>
<b>Filters</b>

${chips('status',['now','soon'])}
${chips('language',['Tamil','English','Hindi','Malayalam'])}
${chips('genre',['Action','Drama','Comedy','Horror'])}
${chips('format',['2D','3D'])}
</aside>

<div class="grid">
${list.map(m=>`
<div>
${poster(m)}
<h3>${m.title}</h3>
<p>${m.rating?''+m.rating+' / 10<br>':''}
${m.language} | ${m.genre} | ${m.duration} min</p>

${m.status==='now'?
`<button class="go" data-movie="${m.id}">
Book Tickets
</button>`:'Coming soon'}
</div>
`).join('')||'<p>No movies match. Clear a filter.</p>'}
</div>
</div>`;

app.querySelectorAll('[data-f]').forEach(b=>
b.onclick=()=>{
filter[b.dataset.f]=b.dataset.v||
(b.dataset.f==='status'?'now':'');
showMovies();
}
);
}

const about={
M2:[
'Parthiban lives a quiet life with his family and runs a cafe in Himachal Pradesh.',
'A dangerous gang believes he is Leo Das, a man from their past.',
'He must fight to protect his family.'
],
M3:[
'Muthuvel Pandian is a retired jailer living peacefully with his family.',
'His police officer son goes missing while investigating a smuggling gang.',
'The calm father returns to his old ways to find the truth.'
],
M4:[
'JD, a college professor with a drinking habit, is sent to teach at a juvenile home.',
'He finds that a gangster named Bhavani is using the boys for crime.',
'JD decides to stop him and change their lives.'
],
M21:[
'Ram and Janu were in love during their school days.',
'They meet again at a reunion after 22 years.',
'One night brings back memories and unspoken feelings.'
],
M6:[
'Earth is struggling to grow food and humanity is in danger.',
'Cooper, a former pilot, leaves his children to travel through a wormhole.',
'He searches for a new home while time passes differently for him and his family.'
],
M7:[
'Cobb is a thief who steals secrets from people’s dreams.',
'He is offered a chance to return home if he can plant an idea instead.',
'His team goes deep into layers of dreams.'
],
M10:[
'Farhan and Raju set out to find their lost college friend Rancho.',
'They remember how he challenged the pressure of engineering college.',
'It is a fun and emotional story about following your passion.'
],
M22:[
'Thakur hires two small-time criminals, Jai and Veeru.',
'Their mission is to capture the feared bandit Gabbar Singh.',
'It is a story of friendship, courage and revenge.'
],
M13:[
'The story follows George through three stages of his life.',
'Each stage brings a new experience of love.',
'It is a light and nostalgic film about growing up.'
],
M19:[
'Nakulan and Ganga move into an old family mansion with a haunted past.',
'Strange events begin to frighten the family.',
'Psychiatrist Dr. Sunny arrives to uncover the truth.'
]
};

function showDetail(id){
say();
const m=movie(id);

app.innerHTML=`
<div class="hero">
${poster(m)}
<div>
<h1>${m.title}</h1>
<p>${m.rating}/10</p>
<p>${m.genre}<br>${m.language}</p>
<button class="go" id="book">Book tickets</button>
</div>
</div>
<h2>About the movie</h2>
<p>${about[id].join('<br>')}</p>
`;

$('#book').onclick=()=>showSeats(id);
}

function showSeats(id=show.movieId){
say();
const m=movie(id);

const times=['10:00','14:15','18:30','22:00']
.filter(t=>!started(pick.date,t));

if(!times.includes(pick.time))
pick.time=times[0]||'';

app.innerHTML=`
<h2>Book Your Movie</h2>

<div class="card">
<h3>${m.title}</h3>
<p>${m.rating} / 10</p>

<p>
<label>Select Theatre:
<select id="cinema">
${opts([['Sivam Cinema','Sivam Cinema - Mettupalayam']],pick.cinema)}
</select>
</label>
</p>

<p>
<label>Select Date:
<input type="date" id="date"
min="${dates[0]}" max="${dates[6]}"
value="${pick.date}">
</label>
</p>

<p>
<label>Select Showtime:
<select id="time">
${opts(times.map(t=>{
const f=bookedSet(makeShow(id,pick.cinema,pick.date,t)).size/allIds.length;
return [t,`${t} (${f>.7?'Almost full':f>.4?'Filling fast':'Available'})`];
}),pick.time)}
</select>
</label>
</p>

<div id="seats"></div>
</div>`;

$('#date').onchange=e=>{
const v=e.target.value;
pick.date=dates.includes(v)?v:dates[0];
showSeats(id);
};

$('#time').onchange=e=>{
pick.time=e.target.value;
showSeats(id);
};

if(!pick.time){
$('#seats').textContent='No more shows today. Pick another date.';
return;
}

const next=makeShow(id,pick.cinema,pick.date,pick.time);

if(!show||show.id!==next.id){
show=next;
state={
booked:bookedSet(show),
selected:new Set()
};
qty={};
focus='A1';
}else{
state.booked=bookedSet(show);
state.booked.forEach(x=>state.selected.delete(x));
}

$('#seats').innerHTML=`
<h3>Select Seats</h3>

<p>
Rows G–K Silver ${rs(seatPrice(show,'G1').price)},
C–F Gold ${rs(seatPrice(show,'C1').price)},
A–B Recliner ${rs(seatPrice(show,'A1').price)}.
Grey seats are booked.
</p>

<div class="scroll">
<div class="screen">SCREEN THIS SIDE</div>
<div id="map" role="group"
aria-label="Seat map. Arrows move, Space selects.">
</div>
</div>

<p id="sum"></p>

<div class="row">
<button id="clear">Clear selection</button>
<button id="rival">Simulate another user</button>
<button id="next" class="go">Continue</button>
</div>`;

drawMap();
}

function drawMap(){
for(const r of layout.rows){
const row=document.createElement('div');
row.className='srow';
row.innerHTML=`<b>${r}</b>`;

for(let n=1;n<=layout.cols;n++){
const id=r+n;
const b=document.createElement('button');

b.className='seat '+seatPrice(show,id).category;
b.id=id;
b.textContent=n;

b.onclick=()=>{
focus=id;
const res=toggleSeat(state,id);
paint();
say(res.error||res.warn||
`${id} ${state.selected.has(id)?'selected':'removed'}`);
};

row.append(b);

if(n===layout.aisleAfter){
const a=document.createElement('span');
a.className='aisle';
row.append(a);
}
}

$('#map').append(row);
}

$('#map').onkeydown=e=>{
const d={
ArrowLeft:[0,-1],
ArrowRight:[0,1],
ArrowUp:[-1,0],
ArrowDown:[1,0]
}[e.key];

if(!d)return;
e.preventDefault();

const r=layout.rows.indexOf(e.target.id[0])+d[0];
const n=+e.target.id.slice(1)+d[1];

if(layout.rows[r]&&n>=1&&n<=layout.cols){
focus=layout.rows[r]+n;
paint();
document.getElementById(focus).focus();
}
};

$('#clear').onclick=()=>{
state.selected.clear();
paint();
say('Selection cleared.');
};

$('#rival').onclick=()=>{
const id=[...state.selected][0]||
allIds.find(s=>!state.booked.has(s));

if(!id)return;

(rival[show.id]=rival[show.id]||[]).push(id);

const mine=state.selected.delete(id);
state.booked.add(id);
paint();

say(mine?
`Seat ${id} was just booked by someone else. Choose another.`:
`Another user booked ${id}.`);
};

$('#next').onclick=()=>
state.selected.size?
showCheckout():
say('Select at least one seat.');

paint();
}

function paint(){
for(const id of allIds){
const b=document.getElementById(id);
const taken=state.booked.has(id);
const sel=state.selected.has(id);

b.tabIndex=id===focus?0:-1;
b.setAttribute('aria-disabled',taken);
b.setAttribute('aria-pressed',sel);

b.setAttribute('aria-label',
`Row ${id[0]}, seat ${id.slice(1)}, ${seatPrice(show,id).category}, ${taken?'booked':sel?'selected':'available'}`);
}

const s=[...state.selected];

$('#sum').textContent=s.length?
`${s.join(', ')}: ${rs(totals(s,[],show).tickets)} before fees`:
'No seats selected.';
}

const chosen=()=>addonList
.filter(a=>qty[a.id])
.map(a=>({...a,qty:qty[a.id]}));

function showCheckout(){
say();

app.innerHTML=`
<h2>Snacks and checkout</h2>

${addonList.map(a=>`
<p>
<label>${a.name}, ${rs(a.price)}
<input type="number" min="0" max="10"
value="${qty[a.id]||0}" data-add="${a.id}">
</label>
</p>
`).join('')}

<div class="card" id="bill"></div>

<p>
${movie(show.movieId).title},
${pick.cinema}, ${show.date}, ${show.time}
<br>
Seats: ${[...state.selected].join(', ')}
</p>

<form class="card" novalidate>
<p><label>Customer Name
<input id="name" maxlength="40"></label></p>

<p><label>Phone
<input id="phone" inputmode="numeric" maxlength="10">
</label></p>

<p><label>Email
<input id="email" type="email"></label></p>

<p><label>
<input id="terms" type="checkbox">
I accept the terms
</label></p>

<p><label>Payment Method
<select id="pay">
<option>Cash Demo</option>
<option>UPI Demo</option>
<option>Card Demo</option>
</select>
</label></p>

<button class="go">Pay &amp; Confirm</button>
<button type="button" id="back">Back to seats</button>
</form>
`;

const bill=()=>{
const t=totals([...state.selected],chosen(),show);

$('#bill').innerHTML=
['silver','gold','recliner'].map(c=>{
const s=[...state.selected]
.filter(i=>seatPrice(show,i).category===c);

return s.length?
`<div>${s.length} ${c}:
${rs(s.length*seatPrice(show,s[0]).price)}</div>`:'';
}).join('')+
`<div>Snacks: ${rs(t.addons)}</div>
<div>Convenience fee: ${rs(t.fee)}</div>
<div>GST on fee: ${rs(t.gst)}</div>
<strong>Total: ${rs(t.total)}</strong>`;
};

app.querySelectorAll('[data-add]').forEach(i=>
i.oninput=()=>{
qty[i.dataset.add]=Math.max(
0,Math.min(10,Math.floor(+i.value)||0)
);
bill();
}
);

$('#back').onclick=()=>showSeats();

$('form').onsubmit=e=>{
e.preventDefault();

const phone=$('#phone').value.trim();
const email=$('#email').value.trim();
const seats=[...state.selected];
const name=$('#name').value.trim();

if(!/^[\p{L}\p{M} .]{2,40}$/u.test(name))
return say('Enter your name using letters only.');

if(!/^\d{10}$/.test(phone))
return say('Enter a 10-digit phone number.');

if(!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email))
return say('Enter a valid email address.');

if(!$('#terms').checked)
return say('Accept the terms to continue.');

const now=bookedSet(show);

if(started(show.date,show.time))
return say('This show has started. Pick another.');

if(seats.some(s=>now.has(s))){
state={
booked:now,
selected:new Set(seats.filter(s=>!now.has(s)))
};
showSeats();
return say('Some seats were just booked. Choose again.');
}

const all=load();

const booking={
ref:`BMS-${new Date().getFullYear()}-${String(412+all.length).padStart(6,'0')}`,
showId:show.id,
seats:seats.map(id=>({id,...seatPrice(show,id)})),
addons:chosen(),
amounts:totals(seats,chosen(),show),
contact:{phone,email},
name,
payment:$('#pay').value,
bookedAt:new Date().toISOString(),
status:'confirmed'
};

save([...all,booking]);
showTicket(booking);
};

bill();
}

function drawCode(text){
const c=$('canvas').getContext('2d');
const n=25;

for(let y=0;y<n;y++)
for(let x=0;x<n;x++){
c.fillStyle=hash(text+x+','+y)%97%2?'#000':'#fff';
c.fillRect(x*8,y*8,8,8);
}

for(const [x,y] of [[0,0],[18,0],[0,18]])
['#000','#fff','#000'].forEach((col,i)=>{
c.fillStyle=col;
c.fillRect((x+i)*8,(y+i)*8,(7-2*i)*8,(7-2*i)*8);
});
}

function showTicket(b){
say();

const [m,cinema,date,time]=b.showId.split('|');

app.innerHTML=`
<div class="card">
<h2>${movie(m)?.title||'Movie removed'}</h2>
<p>${cinema}, ${date} at ${time}</p>
<h3>Booking Confirmed!</h3>

<p>
Booking ID: ${b.ref}<br>
Name: ${b.name||''}<br>
Payment: ${b.payment||''}<br>
Seats ${b.seats.map(s=>s.id).join(', ')}<br>
Total ${rs(b.amounts.total)}<br>
Status ${b.status}
</p>

<canvas width="200" height="200"
role="img" aria-label="Ticket code"></canvas>

<p style="color:var(--ok);font-weight:700">
BOOKING SUCCESSFUL
</p>
</div>

<button class="noprint go" onclick="print()">
Save or print
</button>
`;

drawCode(JSON.stringify([
b.ref,b.showId,b.seats.map(s=>s.id)
]));
}

function showMine(){
say();
app.innerHTML='<h2>My bookings</h2>';

const all=load();

if(!all.length&&!demoLoad().length)
app.innerHTML+='<p>No bookings yet. Pick a movie to start.</p>';

all.forEach(b=>{
const [m,,date,time]=b.showId.split('|');
const d=document.createElement('div');

d.className='card';

d.innerHTML=`
<p>${b.ref}: ${movie(m)?.title||'Movie removed'},
${date} ${time}, ${b.status}</p>
<button>View ticket</button>`;

d.querySelector('button').onclick=()=>showTicket(b);

if(b.status==='confirmed'&&!started(date,time)){
const c=document.createElement('button');
const refund=Math.max(0,b.amounts.total-5000*b.seats.length);

c.textContent=`Cancel (refund ${rs(refund)})`;

c.onclick=()=>{
if(c.dataset.sure){
b.status='cancelled';
b.refund=refund;
save(all);
showMine();
say('Booking cancelled. Seats released.');
}else{
c.dataset.sure=1;
c.textContent=`Confirm cancel, refund ${rs(refund)}`;
}
};

d.append(c);
}

app.append(d);
});

demoLoad().forEach(b=>{
const d=document.createElement('div');
d.className='card';

d.innerHTML=`
<p>${b.ref}: ${b.title}, ${b.when}, ${b.status}</p>
<button>View ticket</button>`;

d.querySelector('button').onclick=()=>showDemoTicket(b);

if(b.status==='confirmed'){
const c=document.createElement('button');
c.textContent='Cancel';

c.onclick=()=>{
const list=demoLoad();
list.find(x=>x.ref===b.ref).status='cancelled';
demoSave(list);
showMine();
say('Booking cancelled.');
};

d.append(c);
}

app.append(d);
});
}

function showSignIn(){
say();

app.innerHTML=`
<div class="card narrow">
<h2>Get started</h2>
<button>Continue with Google (Demo)</button>
<button>Continue with Email (Demo)</button>
<button>Continue with Apple (Demo)</button>
<p>OR</p>

<input id="ph" inputmode="numeric"
maxlength="10" placeholder="+91 phone number"
aria-label="Phone number">

<button class="go" id="phgo">
Continue with Phone
</button>
</div>`;

app.querySelectorAll('.narrow button').forEach(b=>
b.onclick=()=>{
if(b.id==='phgo'&&!/^\d{10}$/.test($('#ph').value))
return say('Enter a 10-digit phone number.');

showMovies();
say('Signed in (demo).');
}
);
}

const pages={
Mettupalayam:['Sivam Cinema, Mettupalayam'],
Stream:['Watch at home: Leo','Watch at home: Jailer','Watch at home: Master'],
Events:['Sounds Of Harris Jayaraj live in Concert Chennai','Music Night','Comedy Show'],
Plays:['Tamil Stage Drama','Kids Theatre'],
Sports:['Local Cricket Match','Kabaddi Tournament'],
Activities:['Gaming Zone','Weekend Workshop'],
ListYourShow:['List your event with CINE TICKET'],
Corporates:['Group booking for your office'],
Offers:['Weekend snack offer','Student offer'],
'Gift Cards':['₹250 gift card','₹500 gift card']
};

function streamPoster(t){
const m=t.startsWith('Watch at home: ')&&
movies.find(m=>t==='Watch at home: '+m.title);

return m?
`<img class="thumb" src="${posterData[m.img]}" alt="${m.title} poster">`:'';
}

const gifts=[
['Best Partner!','Made with Love',''],
['Best Bestie!','Made with Love',''],
['My Support System!','Made with Love',''],
['Besties, Forever!','Made with Love','✨'],
['I LOVE YOU!','Made with Love',''],
['Forever My Fun!','Entertaining Gifts',''],
['You’re My Happy Place!','Entertaining Gifts',''],
['You’re Older!','Entertaining Gifts',''],
['Happy Pongal!','Festival',''],
['Happy Diwali!','Festival','']
];

function showGifts(theme='All'){
say();

app.innerHTML=`
<div style="text-align:center">
<h2>E-Gift Cards</h2>
<p>Pick a card from one of our themes</p>

<div class="row" style="justify-content:center">
${['All','Made with Love','Entertaining Gifts','Festival']
.map(t=>`
<button class="chip" data-t="${t}"
aria-pressed="${t===theme}">${t}</button>
`).join('')}
</div>
</div>

<div class="gifts">
${gifts.map(([n,t,e],i)=>
theme==='All'||t===theme?
`<button class="gift" data-g="${i}"
style="background:linear-gradient(135deg,hsl(${i*37} 65% 32%),hsl(${i*37+60} 70% 20%))">
<small>CINE TICKET gift card</small>
<span>${e}</span>
<b>${n}</b>
</button>`:''
).join('')}
</div>`;

app.querySelectorAll('[data-t]').forEach(b=>
b.onclick=()=>showGifts(b.dataset.t)
);

app.querySelectorAll('[data-g]').forEach(b=>
b.onclick=()=>buyGift(gifts[b.dataset.g][0])
);
}

function buyGift(name){
say();

app.innerHTML=`
<div class="card narrow">
<h2>${name}</h2>

<p>
<label>Amount
<select id="ga">
<option>250</option>
<option>500</option>
<option>1000</option>
</select>
</label>
</p>

<p>
<label>Receiver email
<input id="ge" type="email">
</label>
</p>

<button class="go" id="gok">Buy (Demo)</button>
<button data-page="Gift Cards">Back</button>
</div>`;

$('#gok').onclick=()=>{
if(!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test($('#ge').value.trim()))
return say('Enter a valid email address.');

const amt=$('#ga').value;

app.innerHTML=`
<div class="card narrow">
<h2>Demo confirmed</h2>
<p>${name}<br>
Amount: ₹${amt}<br>
Code: GIFT-${Date.now()}<br>
No email is sent and no money is charged.
</p>
<button data-go="movies">Home</button>
</div>`;
};
}

const offerTypes=[
'Credit Card','Debit Card','UPI',
'Cinema','Wallet','Pay Later'
];

const offers=offerTypes.flatMap(t=>
[
['Demo Bank','Buy 1 ticket, get 1 free up to ₹200'],
['Sample Bank','Get 10% off on movie tickets'],
['Test Bank','Get ₹100 off above ₹500']
].map(([b,d])=>({
type:t,
bank:b,
text:`${d} with ${b} ${t}`
}))
);

function showOffers(type='Credit Card'){
say();

app.innerHTML=`
<h2>Offers</h2>
<p>Sample offers for demo only.</p>

<div class="home">
<aside>
<input id="bank" placeholder="Search by bank name"
aria-label="Search by bank name">

${offerTypes.map(t=>`
<button class="side chip" data-o="${t}"
aria-pressed="${t===type}">${t}</button>
`).join('')}
</aside>

<div class="olist" id="olist"></div>
</div>`;

const draw=()=>{
const q=$('#bank').value.toLowerCase();

$('#olist').innerHTML=offers
.filter(o=>o.type===type&&o.bank.toLowerCase().includes(q))
.map(o=>`
<div class="card">
<b>${o.bank} ${o.type}</b>
<h3>${o.text}</h3>
<p>Processing fee applicable</p>
<details>
<summary>View details</summary>
Demo offer. It does not change the bill.
</details>
</div>
`).join('')||'<p>No offers found.</p>';
};

$('#bank').oninput=draw;
draw();

app.querySelectorAll('[data-o]').forEach(b=>
b.onclick=()=>showOffers(b.dataset.o)
);
}

function showCorporate(){
say();

app.innerHTML=`
<div class="corp">
<div>
<h1>Entertainment you can gift.</h1>
<p>
Vouchers, promotions, loyalty, employee recognition
and rewards for your business.
</p>
<button id="video">Watch video</button>
<button id="bro">Download Brochure</button>
</div>

<div class="card cform">
${[
['cn','Full Name','text'],
['ce','Company Email','email'],
['cc','Company Name','text'],
['cm','Mobile Number','tel']
].map(([i,l,t])=>`
<p><label>* ${l}<br>
<input id="${i}" type="${t}"
maxlength="${i==='cm'?10:60}">
</label></p>
`).join('')}

<button class="go" id="call">Receive a callback</button>
</div>
</div>`;

$('#video').onclick=()=>say('Demo: video not added yet.');

$('#bro').onclick=()=>{
const a=document.createElement('a');

a.href='data:text/plain;charset=utf-8,'+
encodeURIComponent(
'CINE TICKET Corporate Brochure (Demo)\nVouchers\nGroup bookings\nEmployee rewards'
);

a.download='brochure.txt';
a.click();
};

$('#call').onclick=()=>{
if($('#cn').value.trim().length<2||
$('#cc').value.trim().length<2)
return say('Enter your name and company name.');

if(!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test($('#ce').value.trim()))
return say('Enter a valid email address.');

if(!/^\d{10}$/.test($('#cm').value))
return say('Enter a 10-digit mobile number.');

say('Demo request noted. No real callback will be made.');
};
}

function showPage(name){
if(name==='Offers')return showOffers();
if(name==='Gift Cards')return showGifts();
if(name==='Corporates')return showCorporate();

say();

app.innerHTML=`
<h2>${name}</h2>
${pages[name].concat(openListed(name).map(x=>x.title))
.map(t=>`
<div class="card">
${streamPoster(t)}
<h3>${t}</h3>
<button class="go">View details</button>
</div>
`).join('')}

<button data-go="movies">Back to movies</button>`;

app.querySelectorAll('.card button').forEach(b=>
b.onclick=()=>showDemo(name,b.previousElementSibling.textContent)
);
}

const demoPrice={
Stream:9900,
Events:49900,
Plays:25000,
Sports:20000,
Activities:30000
};

let demoMemory=[];

const demoLoad=()=>{
try{
return JSON.parse(localStorage.getItem('bms:demo'))||demoMemory;
}catch(e){
return demoMemory;
}
};

const demoSave=b=>{
demoMemory=b;
try{
localStorage.setItem('bms:demo',JSON.stringify(b));
}catch(e){}
};

const harrisBanner='data:image/jpeg;base64,...(image data removed)...';

const harris='Sounds Of Harris Jayaraj live in Concert Chennai';

const harrisInfo={
title:harris,
date:'2027-02-27',
time:'19:00',
price:49900,
venue:'YMCA Nandanam, Chennai'
};

const sectionInfo={
Stream:['2 Hours 30 Min','Action, Drama','Online','Movies'],
Events:['3 Hours','Entertainment','Town Hall, Mettupalayam','Live Shows'],
Plays:['2 Hours','Drama','Town Hall, Mettupalayam','Theatre'],
Sports:['4 Hours','Sports','Municipal Ground, Mettupalayam','Matches'],
Activities:['3 Hours','Fun, Learning','Activity Centre, Mettupalayam','Workshops']
};

const liked=new Set();

function showInfo(page,title){
say();

const own=openListed(page).find(x=>x.title===title);
const h=title===harris;
const [dur,genre,venue,tag]=sectionInfo[page];

const soon=h&&new Date()<new Date('2027-01-02T18:00:00+05:30');

const facts=h?
[
['','Sat 27 Feb 2027'],
['','7:00 PM'],
['','3 Hours'],
['','Tamil'],
['','Regional, Romantic'],
['',harrisInfo.venue]
]:
[
['',own?own.date:page==='Stream'?'Watch anytime':'Pick while booking'],
['',own?own.time:page==='Stream'?'Any time':'11:00 AM, 4:00 PM, 7:00 PM'],
['',dur],
['','Tamil'],
['',genre],
['',own?own.venue:venue]
];

app.innerHTML=`
<div class="row" style="justify-content:space-between">
<h1>${title}</h1>
<button id="share" aria-label="Share">Share</button>
</div>

<div class="ev">
<div>
${h?
`<img class="banner" src="${harrisBanner}" alt="${title} banner">`:
streamPoster(title)?
streamPoster(title)+'<br>':
`<div class="banner">${title}</div>`}

<div class="row" style="justify-content:space-between">
<span>
${(h?['Concerts','Music Shows']:[page,tag])
.map(t=>`<span class="tag">${t}</span>`).join(' ')}
</span>

<span class="row">
<span id="count"></span>
<button class="chip" id="like"></button>
</span>
</div>
</div>

<div class="card">
${facts.map(([i,t])=>`<p>${i} ${t}</p>`).join('')}
<hr>

${soon?
'<button disabled style="width:100%">Coming Soon</button><p>Tickets go live on 2 Jan 2027 at 6 PM.</p>':
'<button class="go" id="evbook" style="width:100%">Book Now</button>'}
</div>
</div>

<button data-page="${page}">Back</button>
`;

const paintLike=()=>{
const on=liked.has(title);

$('#like').textContent=on?'✓ Interested':'I’m Interested';

$('#count').textContent=
h?'19.4k are interested':
on?'You are interested':'';
};

paintLike();

$('#like').onclick=()=>{
liked.has(title)?
liked.delete(title):
liked.add(title);

paintLike();
};

$('#share').onclick=()=>
navigator.clipboard?.writeText(title).then(
()=>say('Event name copied.'),
()=>say('Could not copy.')
);

if(!soon)
$('#evbook').onclick=()=>showBooking(page,title);
}

function showBooking(page,title){
say();

const info=title===harris?
harrisInfo:
openListed(page).find(x=>x.title===title);

const each=info?info.price:demoPrice[page];
const stream=page==='Stream';

app.innerHTML=`
<div class="card narrow">
<h2>${title}</h2>

<p>
${rs(each)}
${stream?'per rental':'per ticket'}
(demo, no real payment)
</p>

${stream?'':`
<p><label>Date
<input type="date" id="dd"
min="${dates[1]}" max="${dates[6]}"
value="${dates[1]}">
</label></p>

<p><label>Time
<select id="dt">
<option>11:00</option>
<option>16:00</option>
<option>19:00</option>
</select>
</label></p>

<p><label>Tickets
<input type="number" id="dq"
min="1" max="6" value="1">
</label></p>
`}

<p><label>Name
<input id="dn" maxlength="40">
</label></p>

<p><label>Phone
<input id="dp" inputmode="numeric" maxlength="10">
</label></p>

<p><label>Payment
<select id="dm">
<option>UPI Demo</option>
<option>Card Demo</option>
<option>Cash Demo</option>
</select>
</label></p>

<p><strong id="dtot"></strong></p>

<button class="go" id="dok">Pay &amp; Confirm</button>
<button data-page="${page}">Back</button>
</div>
`;

const count=()=>stream?1:
Math.max(1,Math.min(6,Math.floor(+$('#dq').value)||1));

const total=()=>
$('#dtot').textContent=`Total: ${rs(each*count())}`;

if(!stream)
$('#dq').oninput=total;

total();

if(info){
$('#dd').min=$('#dd').max=$('#dd').value=info.date;
$('#dt').innerHTML=`<option>${info.time}</option>`;
}

$('#dok').onclick=()=>{
const name=$('#dn').value.trim();
const phone=$('#dp').value.trim();

if(!/^[\p{L}\p{M} .]{2,40}$/u.test(name))
return say('Enter your name using letters only.');

if(!/^\d{10}$/.test(phone))
return say('Enter a 10-digit phone number.');

if(!stream&&!info&&!dates.slice(1).includes($('#dd').value))
return say('Pick a date within the next 6 days.');

const all=demoLoad();

const b={
ref:`DEMO-${Date.now()}`,
page,
title,
name,
phone,
payment:$('#dm').value,
qty:count(),
total:each*count(),
when:stream?'Watch anytime':
`${$('#dd').value} at ${$('#dt').value}${info?', '+info.venue:''}`,
status:'confirmed'
};

demoSave([...all,b]);
showDemoTicket(b);
};
}

function showDemoTicket(b){
say();

app.innerHTML=`
<div class="card narrow">
<h2>${b.title}</h2>
<h3>Booking Confirmed!</h3>

<p>
Booking ID: ${b.ref}<br>
${b.when}<br>
Name: ${b.name}<br>
Quantity: ${b.qty}<br>
Payment: ${b.payment}<br>
Total ${rs(b.total)}<br>
Status ${b.status}
</p>

<button data-go="mine">My bookings</button>
<button data-go="movies">Home</button>
</div>
`;
}

let listMemory=[];

const listed=()=>{
try{
return JSON.parse(localStorage.getItem('bms:listed'))||listMemory;
}catch(e){
return listMemory;
}
};

const openListed=page=>
listed().filter(x=>
x.page===page&&dates.slice(1).includes(x.date)
);

function showListForm(){
say();

app.innerHTML=`
<div class="card narrow">
<h2>List your event</h2>
<p>Demo listing. Saved in this browser only.</p>

<p><label>Event name
<input id="ln" maxlength="50">
</label></p>

<p><label>Category
<select id="lc">
<option>Events</option>
<option>Plays</option>
<option>Sports</option>
<option>Activities</option>
</select>
</label></p>

<p><label>Venue
<input id="lv" maxlength="60">
</label></p>

<p><label>Date
<input type="date" id="ld"
min="${dates[1]}" max="${dates[6]}"
value="${dates[1]}">
</label></p>

<p><label>Time
<input type="time" id="lt" value="18:00">
</label></p>

<p><label>Ticket price ₹
<input type="number" id="lr"
min="1" max="10000" value="200">
</label></p>

<p><label>Organizer phone
<input id="lp" inputmode="numeric" maxlength="10">
</label></p>

<button class="go" id="lok">Submit listing</button>
<button data-page="ListYourShow">Back</button>
</div>
`;

$('#lok').onclick=()=>{
const title=$('#ln').value.trim();
const venue=$('#lv').value.trim();
const page=$('#lc').value;
const date=$('#ld').value;
const time=$('#lt').value;
const price=Math.floor(+$(`#lr`).value);
const phone=$('#lp').value.trim();

const ok=/^[\p{L}\p{M}\p{N} .,-]{3,60}$/u;

if(!ok.test(title)||!ok.test(venue))
return say('Enter the event name and venue (letters and numbers, 3 or more).');

if(!dates.slice(1).includes(date)||!time)
return say('Pick a time and a date within the next 6 days.');

if(!(price>=1&&price<=10000))
return say('Price must be ₹1 to ₹10000.');

if(!/^\d{10}$/.test(phone))
return say('Enter a 10-digit phone number.');

if(pages[page].includes(title)||
listed().some(x=>x.page===page&&x.title===title))
return say('That event name is already listed.');

listMemory=[
...listed(),
{title,venue,page,date,time,price:price*100,phone}
];

try{
localStorage.setItem('bms:listed',JSON.stringify(listMemory));
}catch(e){}

showPage(page);
say('Event listed.');
};
}

function showDemo(page,title){
if(page==='ListYourShow')
return showListForm();

if(demoPrice[page])
return showInfo(page,title);

say();

app.innerHTML=`
<div class="card narrow">
<h2>${title}</h2>
<p>Demo details for this item. No real booking or payment.</p>

<p><label>Quantity
<input type="number" id="dq" min="1" max="6" value="1">
</label></p>

<button class="go" id="dok">Confirm (Demo)</button>
<button data-page="${page}">Back</button>
</div>
`;

$('#dok').onclick=()=>{
const n=Math.max(
1,Math.min(6,Math.floor(+$(`#dq`).value)||1)
);

app.innerHTML=`
<div class="card narrow">
<h2>Demo confirmed</h2>
<p>
${title}<br>
Quantity: ${n}<br>
ID: DEMO-${Date.now()}
</p>
<button data-go="movies">Home</button>
</div>
`;
};
}

function showMenu(){
say();

app.innerHTML=`
<div class="card narrow">
<h2>Menu</h2>
<button data-go="movies">Movies</button>
<button data-go="mine">My bookings</button>
<button data-page="Offers">Offers</button>
<button data-page="Gift Cards">Gift Cards</button>
</div>
`;
}

$('#menu').onclick=showMenu;
$('#signin').onclick=showSignIn;
$('#search').oninput=showMovies;

app.onclick=e=>{
if(e.target.dataset.movie)
showDetail(e.target.dataset.movie);
};

document.addEventListener('click',e=>{
const t=e.target.closest('[data-go],[data-page]');
if(!t)return;

t.dataset.page?
showPage(t.dataset.page):
t.dataset.go==='mine'?
showMine():
showMovies();
});

$('.logo').onkeydown=e=>{
if(e.key==='Enter')showMovies();
};

const setMode=d=>{
document.documentElement.classList.toggle('dark',d);
$('#mode').textContent=d?'Light':'Dark';
};

let dark=false;

try{
dark=localStorage.getItem('bms:mode')==='dark';
}catch(e){}

setMode(dark);

$('#mode').onclick=()=>{
dark=!dark;
setMode(dark);

try{
localStorage.setItem('bms:mode',dark?'dark':'light');
}catch(e){}
};

showMovies();
