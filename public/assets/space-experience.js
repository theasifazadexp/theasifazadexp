/* Space experiences. No accounts, network requests, or saved visitor records. */
(() => {
  'use strict';
  const formats = { amount:new Intl.NumberFormat('en-BD',{minimumFractionDigits:0,maximumFractionDigits:2}), day:new Intl.DateTimeFormat('en',{weekday:'long',month:'short',day:'numeric'}) };
  const money = n => '৳' + formats.amount.format(n/100);
  const esc = x => String(x).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  let seq = 50;
  const initial = {
    sir:()=>({view:'All', items:[{id:1,text:'Thirty-minute walk',group:'Life',top:true,done:true},{id:2,text:'Cut the episode intro',group:'Work',top:true,done:false},{id:3,text:'Draft this week’s essay',group:'Work',top:true,done:false},{id:4,text:'Ask about the studio booking',group:'Work',top:false,done:false}]}),
    bread:()=>({view:'Today', rows:[{id:1,text:'Client payment',n:1200000},{id:2,text:'Groceries',n:-145000},{id:3,text:'Internet bill',n:-50000},{id:4,text:'Coffee',n:-32000},{id:5,text:'Rickshaw',n:-8000}]}),
    be:()=>({water:1600,steps:8420,goal:2500,walk:false,stretch:false}),
    typo:()=>({view:'Recents',rows:[{id:1,text:'Thanks, got it. I’ll reply by tonight.',pin:false},{id:2,text:'hi@asifazad.com',pin:true},{id:3,text:'Can you send me the latest version?',pin:false}]})
  };
  const state={};
  const dots = (name,view,opts) => '<div class="xchoices" role="group" aria-label="'+name+'">'+opts.map(v=>'<button data-x="view" data-value="'+v+'" type="button" aria-pressed="'+(v===view)+'">'+v+'</button>').join('')+'</div>';
  const empty=(str)=>'<p class="xempty">'+str+'</p>';
  const line=(s)=>'<span class="xtext">'+esc(s)+'</span>';
  const btn=(action, label, id, extra='')=>'<button type="button" data-x="'+action+'" '+(id?'data-item="'+id+'" ':'')+extra+'>'+label+'</button>';
  const form=(body,action)=>'<form class="xform" data-form="'+action+'">'+body+'</form>';
  const input=(name,placeholder,max)=>'<input name="'+name+'" aria-label="'+placeholder+'" placeholder="'+placeholder+'" maxlength="'+max+'" required>';
  const heading=(text)=>'<h4>'+text+'</h4>';
  const announce=(root,msg)=>{const el=root.querySelector('[role=status]'); if(el)el.textContent=msg;};
  const shell=(slug,title,inside)=>'<div class="phone xphone"><div class="scr"><div class="sbar" aria-hidden="true"><span>'+new Date().toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})+'</span><i></i></div><div class="pad"><div class="xhead">'+heading(title)+btn('reset','Start over')+'</div>'+inside+'<p class="xstatus" role="status" aria-live="polite"></p></div></div></div>';
  const title={sir:'Three things. Not thirty.',bread:'Every taka has a day.',be:'Small things add up.',typo:'Say it once.'};

  function sir(s){
    const top=s.items.filter(r=>r.top), rest=s.items.filter(r=>!r.top && (s.view==='All'||s.view===r.group));
    const list = (items)=>items.map(r=>'<li class="xrow'+(r.done?' xdone':'')+'"><span>'+line(r.text)+'<small>'+r.group+'</small></span><div class="xactions">'+
      (r.top?btn('done',r.done?'Undo':'Done',r.id,'aria-label="'+(r.done?'Undo completion: ':'Complete: ')+esc(r.text)+'"'):'')+
      btn('top',r.top?'Unpick':'Pick',r.id,'aria-label="'+(r.top?'Remove from Top 3: ':'Pick for Top 3: ')+esc(r.text)+'"')+'</div></li>').join('');
    return '<div class="xpanel">'+heading('Top 3 · '+top.filter(r=>r.done).length+' done')+'<ol class="xlist">'+(list(top)||'<li>'+empty('Pick up to three things below.')+'</li>')+'</ol></div>'+
      form(input('thought','Dump a thought',80)+'<select name="group" aria-label="List"><option>Life</option><option>Work</option></select><button type="submit">Add thought</button>','thought')+
      '<div class="xpanel">'+heading('Brain Dump')+dots('Show thoughts',s.view,['All','Life','Work'])+'<ul class="xlist">'+(list(rest)||'<li>'+empty('Nothing in this list yet.')+'</li>')+'</ul></div>';
  }
  function bread(s){
    const ins=s.rows.filter(r=>r.n>0).reduce((a,r)=>a+r.n,0), outs=s.rows.filter(r=>r.n<0).reduce((a,r)=>a-r.n,0);
    return '<div class="xpanel"><small>'+esc(formats.day.format(new Date()))+'</small><strong class="xbig">'+money(ins-outs)+' left</strong><div class="xsummary"><span>Cash in <b>'+money(ins)+'</b></span><span>Cash out <b>'+money(outs)+'</b></span></div></div>'+
      form(input('entry','What was it?',50)+'<input name="amount" type="number" aria-label="Amount in taka" placeholder="৳ Amount" required min=".01" max="999999" step=".01"><select name="direction" aria-label="Cash direction"><option value="out">Cash out</option><option value="in">Cash in</option></select><button type="submit">Log it</button>','cash')+
      dots('Show entries',s.view,['Today','In','Out'])+'<ul class="xlist">'+(s.rows.filter(r=>s.view==='Today'||(s.view==='In'?r.n>0:r.n<0)).map(r=>'<li class="xrow">'+line(r.text)+'<b>'+ (r.n>0?'+':'−')+money(Math.abs(r.n))+'</b>'+btn('remove','Remove',r.id,'aria-label="Remove: '+esc(r.text)+'"')+'</li>').join('')||'<li>'+empty('No entries here.')+'</li>')+'</ul>';
  }
  const progress=(t,n,g,unit)=>'<label class="xprogress"><span>'+t+' <b>'+formats.amount.format(n)+' / '+formats.amount.format(g)+' '+unit+'</b></span><progress value="'+Math.min(n,g)+'" max="'+g+'"></progress></label>';
  function be(s){
    return '<div class="xpanel">'+heading('Today')+progress('Water',s.water,s.goal,'mL')+progress('Steps',s.steps,10000,'')+'</div>'+
      '<div class="xactions">'+btn('water','+250 mL water')+btn('steps','+500 steps')+'</div>'+
      form('<input name="goal" type="number" aria-label="Water target in millilitres" placeholder="Water target in mL" min="250" max="6000" step="50" required><button type="submit">Set target</button>','goal')+
      '<div class="xpanel">'+heading('Two small wins')+'<div class="xactions">'+btn('walk',s.walk?'✓ Walk':'Take a walk',null,'aria-pressed="'+s.walk+'"')+btn('stretch',s.stretch?'✓ Stretch':'Stretch',null,'aria-pressed="'+s.stretch+'"')+'</div></div>';
  }
  function typo(s){
    return form(input('snippet','Save something you say a lot',120)+'<button type="submit">Save phrase</button>','snippet')+
      dots('Show phrases',s.view,['Recents','Pinned'])+'<ul class="xlist">'+(s.rows.filter(r=>s.view==='Recents'||r.pin).map(r=>'<li class="xrow"><span>'+line(r.text)+'</span><div class="xactions">'+btn('use','Use',r.id,'aria-label="Use phrase: '+esc(r.text)+'"')+btn('pin',r.pin?'Unpin':'Pin',r.id,'aria-label="'+(r.pin?'Unpin: ':'Pin: ')+esc(r.text)+'"')+'</div></li>').join('')||'<li>'+empty('Pin a phrase to keep it here.')+'</li>')+'</ul>'+
      '<label class="xcompose">Try it in a message<textarea aria-label="Message" maxlength="400" placeholder="Write a message…">'+esc(s.compose||'')+'</textarea></label><div class="xactions">'+btn('copy','Copy message')+btn('clear','Clear')+'</div>';
  }
  const pages={sir,bread,be,typo};
  function mount(root,slug){
    if(!root||!Object.hasOwn(pages,slug))return;
    let s=state[slug]||(state[slug]=initial[slug]());
    const key=(e)=>e.dataset.x+':'+(e.dataset.item||e.dataset.value||'');
    function draw({msg='',focus='',inputName='',values={}}={}){
      root.className='xexperience x-'+slug;
      root.innerHTML=shell(slug,title[slug],pages[slug](s));
      for (const [k,v] of Object.entries(values)){const el=root.querySelector('[name="'+k+'"]');if(el)el.value=v;}
      if(msg)announce(root,msg);
      if(inputName)root.querySelector('[name="'+inputName+'"]')?.focus({preventScroll:true});
      else if(focus)(Array.from(root.querySelectorAll('[data-x]')).find(e=>key(e)===focus)||root.querySelector('.xhead button'))?.focus({preventScroll:true});
    }
    root.addEventListener('input',e=>{if(slug==='typo'&&e.target.matches('textarea'))s.compose=e.target.value;});
    root.addEventListener('submit',e=>{
      e.preventDefault();
      const f=e.target;if(!f.reportValidity())return;
      const d=new FormData(f), val=n=>String(d.get(n)||'').trim();
      let msg='', field='',values={};
      if(f.dataset.form==='thought' && val('thought')){if(s.items.length>=30)return announce(root,'Start over to make room for more thoughts.');s.items.unshift({id:++seq,text:val('thought'),group:val('group')==='Work'?'Work':'Life',top:false,done:false}); s.view='All';msg='Thought added.';field='thought';values.group=val('group');}
      if(f.dataset.form==='cash' && val('entry')){const n=Math.round(Number(val('amount'))*100);if(!Number.isSafeInteger(n)||n<1||n>99999900)return;if(s.rows.length>=40)return announce(root,'Start over to make room for more entries.');s.rows.unshift({id:++seq,text:val('entry'),n:n*(val('direction')==='in'?1:-1)});s.view='Today';msg='Entry logged.';field='entry';values.direction=val('direction');}
      if(f.dataset.form==='goal'){const n=Number(val('goal'));if(n<250||n>6000)return;s.goal=n;msg='Water target updated.';field='goal';values.goal=n;}
      if(f.dataset.form==='snippet' && val('snippet')){if(s.rows.length>=25)return announce(root,'Start over to make room for more phrases.');s.rows.unshift({id:++seq,text:val('snippet'),pin:false});s.view='Recents';msg='Phrase saved.';field='snippet';}
      if(msg)draw({msg,inputName:field,values});else announce(root,'Type something first.');
    });
    root.addEventListener('click',async e=>{
      const b=e.target.closest('button[data-x]');if(!b)return;
      const a=b.dataset.x, id=Number(b.dataset.item), r=(s.items||s.rows||[]).find(x=>x.id===id);
      // Retain a half-entered form when pressing another control.
      const values=Object.fromEntries(Array.from(root.querySelectorAll('form input, form select')).map(el=>[el.name,el.value]));
      let msg='', focus=key(b);
      if(a==='reset'){s=state[slug]=initial[slug]();draw({msg:'Back to the start.',focus});return;}
      if(a==='view')s.view=b.dataset.value;
      if(a==='top'&&r){if(!r.top&&s.items.filter(x=>x.top).length>=3)return announce(root,'Top 3 is full. Unpick one first.');r.top=!r.top;if(!r.top)r.done=false;msg=r.top?'Added to Top 3.':'Moved to Brain Dump.';}
      if(a==='done'&&r){r.done=!r.done;msg=r.done?'Marked done.':'Marked unfinished.';}
      if(a==='remove'&&r){s.rows=s.rows.filter(x=>x.id!==id);focus='view:'+s.view;msg='Entry removed.';}
      if(a==='water'){s.water=Math.min(s.water+250,20000);msg='Water updated.';}
      if(a==='steps'){s.steps=Math.min(s.steps+500,100000);msg='Steps updated.';}
      if(a==='walk'||a==='stretch'){s[a]=!s[a];msg=s[a]?'Marked done.':'Marked unfinished.';}
      if(a==='pin'&&r){r.pin=!r.pin;msg=r.pin?'Phrase pinned.':'Phrase unpinned.';if(s.view==='Pinned'&&!r.pin)focus='view:Pinned';}
      if(a==='use'&&r){s.compose=((s.compose?s.compose+' ':'')+r.text).slice(0,400);draw({msg:'Phrase added to the message.',values});const c=root.querySelector('textarea');c.focus({preventScroll:true});c.setSelectionRange(c.value.length,c.value.length);return;}
      if(a==='clear'){s.compose='';msg='Message cleared.';}
      if(a==='copy'){
        if(!(s.compose||'').trim())return announce(root,'Add something to the message first.');
        try{await navigator.clipboard.writeText(s.compose);announce(root,'Message copied.');}
        catch{const c=root.querySelector('textarea');c.focus();c.select();announce(root,'Message selected. Copy it from here.');}
        return;
      }
      draw({msg,focus,values});
    });
    draw();
  }
  window.SpaceExperiences=Object.freeze({mount});
})();
