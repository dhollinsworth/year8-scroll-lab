'use strict';
(() => {
  const lessons = window.SCROLL_LESSONS || [];
  const byKey = new Map(lessons.map(x => [x.key, x]));
  const feed = document.querySelector('#feed');
  const stateKey = 'year8-scroll-lab-v1';
  let stored = {};
  try { stored = JSON.parse(localStorage.getItem(stateKey) || '{}') || {}; } catch {}
  const saved = new Set((Array.isArray(stored.saved) ? stored.saved : []).filter(x => byKey.has(x)));
  const solved = new Set((Array.isArray(stored.solved) ? stored.solved : []).filter(x => byKey.has(x)));
  const answers = new Map();
  let filter = 'All';
  let visible = lessons;
  let activeKey = byKey.has(location.hash.slice(1)) ? location.hash.slice(1) : lessons[0]?.key;
  let activePlayer = null;
  let playerKey = null;
  let playerRequest = 0;
  let playerTimer = null;
  let apiPromise;
  let scrollFrame = null;
  let resetArmed = false;
  const escape = value => String(value).replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
  const time = seconds => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  const duration = x => x.approx_duration ? 'About 2½ min' : `${x.end !== undefined ? x.end - x.start : x.duration}s`;
  const range = x => x.end !== undefined ? `${time(x.start)}–${time(x.end)}` : 'Whole short video';
  const watchUrl = x => `https://www.youtube.com/watch?v=${encodeURIComponent(x.id)}${x.start !== undefined ? `&t=${x.start}s` : ''}`;
  const article = key => document.getElementById(`clip-${key}`);
  const announce = text => document.getElementById('announcement').textContent = text;
  const persist = () => { try { localStorage.setItem(stateKey, JSON.stringify({saved:[...saved], solved:[...solved]})); } catch {} };
  function syncProgress() {
    document.querySelectorAll('.progress-count,.mobile-progress').forEach(x => x.textContent = `${solved.size} / ${lessons.length}`);
    document.querySelectorAll('.progress-meter').forEach(x => { x.value = solved.size; x.max = lessons.length; });
    document.querySelectorAll('.saved-count').forEach(x => x.textContent = saved.size);
    document.querySelectorAll('.save-button').forEach(x => {const isSaved=saved.has(x.dataset.key);x.setAttribute('aria-pressed',String(isSaved));x.textContent=isSaved?'Saved':'Save';});
  }
  function posterMarkup(x) {
    return `<div class="poster"><img src="assets/${escape(x.diagram || 'web-concepts.svg')}" alt="${escape(x.imageAlt || x.title+' concept diagram')}" loading="lazy"><button class="play-clip" data-action="play" data-key="${x.key}" aria-label="Play ${escape(x.title)}"><svg aria-hidden="true" viewBox="0 0 32 32"><path d="M7 3.5a1 1 0 0 1 1.5-.86l21 12.5a1 1 0 0 1 0 1.72l-21 12.5A1 1 0 0 1 7 28.5z" fill="currentColor"/></svg></button><div class="poster-caption"><span>Watch the idea click</span><span>${range(x)}</span></div></div>`;
  }
  function cardMarkup(x, i) {
    return `<article class="reel" id="clip-${x.key}" data-key="${x.key}" data-group="${escape(x.group)}" aria-labelledby="title-${x.key}" tabindex="-1">
      <div class="lesson-card"><div class="card-heading"><div class="card-meta"><span class="topic-pill">${escape(x.group)}</span><span class="duration">${duration(x)} · ${escape(x.practiceRef)}</span></div><h2 id="title-${x.key}">${escape(x.title)}</h2></div>
      <div class="media" id="media-${x.key}">${posterMarkup(x)}</div><div class="video-status" id="video-status-${x.key}" role="status"></div>
      <div class="below-video"><div class="byline"><div><span class="creator-label">Video by</span><span class="creator-name">${escape(x.creator)}</span></div><div class="creator-links"><a href="${watchUrl(x)}" target="_blank" rel="noopener" aria-label="Open ${escape(x.title)} on YouTube">Open video</a><button class="save-button" data-action="save" data-key="${x.key}" aria-pressed="${saved.has(x.key)}">${saved.has(x.key)?'Saved':'Save'}</button></div></div>
      <div class="learning-tabs" role="tablist" aria-label="Learning support for ${escape(x.title)}"><button class="learning-tab" role="tab" id="tab-idea-${x.key}" aria-selected="true" aria-controls="idea-${x.key}" data-action="tab" data-tab="idea" data-key="${x.key}">Key idea</button><button class="learning-tab" role="tab" id="tab-quiz-${x.key}" aria-selected="false" aria-controls="quiz-${x.key}" tabindex="-1" data-action="tab" data-tab="quiz" data-key="${x.key}">Quick check${solved.has(x.key)?' · done':''}</button></div>
      <div class="learning-panel" id="idea-${x.key}" role="tabpanel" aria-labelledby="tab-idea-${x.key}"><p class="key-idea">${escape(x.idea)}</p><p class="recall-prompt"><strong>Say it back:</strong> ${escape(x.prompt)}</p></div>
      <div class="learning-panel" id="quiz-${x.key}" role="tabpanel" aria-labelledby="tab-quiz-${x.key}" hidden><p class="question">${escape(x.quiz.question)}</p><div class="choices">${x.quiz.choices.map((c,j)=>`<button class="choice" data-action="answer" data-key="${x.key}" data-choice="${j}"><span aria-hidden="true">${'ABC'[j]}</span><span>${escape(c)}</span></button>`).join('')}</div><div class="feedback" role="status" aria-live="polite"></div></div>
      </div></div><aside class="side-notes" aria-label="Remember this"><span class="lesson-position">${String(i+1).padStart(2,'0')} / ${String(visible.length).padStart(2,'0')} · ${duration(x)}</span><h3>Make this one stick.</h3><ul>${x.takeaways.map(t=>`<li>${escape(t)}</li>`).join('')}</ul><div class="paper-ref">Connect it to your practice paper<strong>${escape(x.practiceRef)}</strong></div><p class="screen-hint">Watch. Pause. Explain it yourself.<br>Then try the quick check.</p><a href="${escape(x.source)}" target="_blank" rel="noopener" class="text-button">Creator source</a></aside></article>`;
  }
  function stopVideo(restore = true) {
    playerRequest++;
    clearInterval(playerTimer);playerTimer=null;
    const previous=playerKey;
    try { activePlayer?.destroy(); } catch {}
    activePlayer=null;playerKey=null;
    if(restore && previous && byKey.has(previous)){
      const media=document.getElementById(`media-${previous}`);
      if(media)media.innerHTML=posterMarkup(byKey.get(previous));
      const status=document.getElementById(`video-status-${previous}`);
      if(status)status.textContent='';
    }
  }
  function syncNavigation() {
    const index=visible.findIndex(x=>x.key===activeKey);
    document.getElementById('clip-position').textContent=visible.length?`${index+1} / ${visible.length}`:'0 / 0';
    document.getElementById('previous').disabled=index<=0;
    document.getElementById('next').disabled=index<0||index>=visible.length-1;
    document.getElementById('next').textContent=index===visible.length-1?'Last clip':'Next clip';
    feed.querySelectorAll('.reel').forEach(x=>{const selected=x.dataset.key===activeKey;x.inert=!selected;if(selected)x.setAttribute('aria-current','true');else x.removeAttribute('aria-current');});
  }
  function setActive(key) {
    if(key!==activeKey){stopVideo();activeKey=key;try{history.replaceState(null,'',`#${key}`);}catch{}}
    syncNavigation();
  }
  function chooseFilter(next, key, moveFocus=false) {
    filter=next;stopVideo(false);
    visible=lessons.filter(x=>next==='All'||(next==='Saved'?saved.has(x.key):x.group===next));
    activeKey=visible.some(x=>x.key===key)?key:visible[0]?.key;
    document.querySelectorAll('.filter').forEach(x=>{const active=x.dataset.filter===filter;x.classList.toggle('active',active);x.setAttribute('aria-pressed',String(active));});
    feed.innerHTML=visible.length?visible.map(cardMarkup).join(''):'<div class="empty-feed"><h2>Your saved clips go here.</h2><p>Use Save on any clip to collect the ideas you want to revisit.</p><button class="next-button" data-action="all">Explore all clips</button></div>';
    syncProgress();syncNavigation();
    requestAnimationFrame(()=>{if(activeKey){feed.scrollTo({top:article(activeKey).offsetTop,behavior:'instant'});if(moveFocus)article(activeKey).focus({preventScroll:true});try{history.replaceState(null,'',`#${activeKey}`);}catch{}}else feed.scrollTop=0;});
  }
  function navigate(direction) {
    const index=visible.findIndex(x=>x.key===activeKey);
    const next=visible[index+direction];
    if(!next)return;
    stopVideo();activeKey=next.key;syncNavigation();
    article(next.key).scrollIntoView({block:'start',behavior:'instant'});
    article(next.key).focus({preventScroll:true});
    try{history.replaceState(null,'',`#${next.key}`);}catch{}
  }
  feed.addEventListener('scroll',()=>{
    if(scrollFrame)return;
    scrollFrame=requestAnimationFrame(()=>{
      scrollFrame=null;
      const cards=[...feed.querySelectorAll('.reel')];
      if(!cards.length)return;
      const closest=cards.reduce((a,b)=>Math.abs(a.offsetTop-feed.scrollTop)<=Math.abs(b.offsetTop-feed.scrollTop)?a:b);
      setActive(closest.dataset.key);
      if(playerKey){const rect=article(playerKey)?.getBoundingClientRect(),root=feed.getBoundingClientRect();if(rect&&Math.min(root.bottom,rect.bottom)-Math.max(root.top,rect.top)<Math.min(rect.height,root.height)*.65)stopVideo();}
    });
  },{passive:true});
  function loadApi(){
    if(window.YT?.Player)return Promise.resolve();
    if(apiPromise)return apiPromise;
    apiPromise=new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(new Error('The video player could not connect.')),14000);
      window.onYouTubeIframeAPIReady=()=>{clearTimeout(timer);resolve();};
      const script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';
      script.onerror=()=>{clearTimeout(timer);reject(new Error('The video player could not connect.'));};document.head.append(script);
    }).catch(error=>{apiPromise=null;throw error;});
    return apiPromise;
  }
  async function playClip(key){
    if(key!==activeKey)setActive(key);
    stopVideo();playerKey=key;const request=playerRequest;
    const x=byKey.get(key),media=document.getElementById(`media-${key}`),status=document.getElementById(`video-status-${key}`);
    if(!x||!media)return;
    status.textContent='Connecting to the video…';
    try{
      await loadApi();
      if(request!==playerRequest||activeKey!==key)return;
      media.innerHTML=`<div class="player-host" id="player-${key}"></div>`;
      const vars={autoplay:1,playsinline:1,controls:1,rel:0,cc_load_policy:1,hl:'en',origin:location.origin,start:x.start||0};
      if(x.end!==undefined)vars.end=x.end;
      activePlayer=new YT.Player(`player-${key}`,{width:'100%',height:'100%',videoId:x.id,playerVars:vars,events:{
        onReady:event=>{if(request!==playerRequest){try{event.target.destroy();}catch{}return;}status.textContent=`${range(x)} · Scroll away to stop. Open video if playback is unavailable.`;event.target.playVideo();},
        onAutoplayBlocked:()=>{status.textContent='Tap play inside the video to start.';},
        onError:()=>{status.textContent='This video cannot play here. Use Open video, or learn from the Key idea and Quick check below.';},
        onStateChange:event=>{
          if(request!==playerRequest)return;
          clearInterval(playerTimer);playerTimer=null;
          if(event.data===YT.PlayerState.PLAYING){
            status.textContent=`Playing ${range(x)} · Captions and volume are in the player.`;
            if(x.end!==undefined)playerTimer=setInterval(()=>{if(activePlayer?.getCurrentTime?.()>=x.end){activePlayer.pauseVideo();clearInterval(playerTimer);playerTimer=null;status.textContent='Clip finished. Try the quick check, or replay the video.';}},250);
          }else if(event.data===YT.PlayerState.ENDED){status.textContent='Clip finished. Try the quick check.';}
        }
      }});
    }catch(error){if(request===playerRequest)status.textContent='The video player could not connect. Use Open video, or try the explanation and quick check.';}
  }
  function selectTab(key,tab,focus=false){
    const el=article(key);if(!el)return;
    el.querySelectorAll('.learning-tab').forEach(x=>{const selected=x.dataset.tab===tab;x.setAttribute('aria-selected',String(selected));x.tabIndex=selected?0:-1;if(selected&&focus)x.focus();});
    el.querySelectorAll('.learning-panel').forEach(x=>x.hidden=x.id!==`${tab}-${key}`);
    if(tab==='quiz'){stopVideo();const previous=answers.get(key);if(previous!==undefined)showAnswer(key,previous,false);}
  }
  function showAnswer(key,index,record=true){
    const x=byKey.get(key),panel=document.getElementById(`quiz-${key}`);if(!x||!panel)return;
    const correct=index===x.quiz.correctIndex;
    answers.set(key,index);
    panel.querySelectorAll('.choice').forEach(button=>{const selected=Number(button.dataset.choice)===index;button.classList.toggle('correct',selected&&correct);button.classList.toggle('wrong',selected&&!correct);button.setAttribute('aria-pressed',String(selected));});
    const feedback=panel.querySelector('.feedback');feedback.className=`feedback ${correct?'correct-feedback':'wrong-feedback'}`;
    feedback.textContent=correct?`That's it. ${x.quiz.explanation}`:`Not quite. ${x.quiz.explanation} Choose again to check your understanding.`;
    if(correct&&record){solved.add(key);persist();syncProgress();document.getElementById(`tab-quiz-${key}`).textContent='Quick check · done';}
  }
  feed.addEventListener('click',event=>{
    const button=event.target.closest('button[data-action]');if(!button)return;
    const {action,key}=button.dataset;
    if(action==='play')playClip(key);
    if(action==='save'){
      if(saved.has(key))saved.delete(key);else saved.add(key);
      persist();syncProgress();announce(saved.has(key)?'Clip saved for later.':'Clip removed from saved clips.');
      if(filter==='Saved')chooseFilter('Saved',key);
    }
    if(action==='tab')selectTab(key,button.dataset.tab);
    if(action==='answer')showAnswer(key,Number(button.dataset.choice));
    if(action==='all')chooseFilter('All');
  });
  feed.addEventListener('keydown',event=>{
    const tab=event.target.closest('[role="tab"]');
    if(tab&&['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){event.preventDefault();selectTab(tab.dataset.key,event.key==='Home'?'idea':event.key==='End'?'quiz':tab.dataset.tab==='idea'?'quiz':'idea',true);return;}
    if(event.target!==feed)return;
    if(event.key==='ArrowDown'||event.key==='PageDown'){event.preventDefault();navigate(1);}
    if(event.key==='ArrowUp'||event.key==='PageUp'){event.preventDefault();navigate(-1);}
  });
  document.querySelectorAll('.filter').forEach(x=>x.addEventListener('click',()=>chooseFilter(x.dataset.filter)));
  document.getElementById('previous').addEventListener('click',()=>navigate(-1));
  document.getElementById('next').addEventListener('click',()=>navigate(1));
  document.getElementById('topic-list').innerHTML=lessons.map(x=>`<button class="topic-item" data-jump="${x.key}"><span><strong>${escape(x.title)}</strong><small>${escape(x.group)} · ${escape(x.practiceRef)}</small></span><span>${duration(x)}</span></button>`).join('');
  document.addEventListener('click',event=>{
    const open=event.target.closest('[data-open]');if(open){stopVideo();open.closest('dialog')?.close();document.getElementById(`${open.dataset.open}-dialog`).showModal();}
    const close=event.target.closest('[data-close]');if(close)close.closest('dialog').close();
    const jump=event.target.closest('[data-jump]');if(jump){jump.closest('dialog').close();chooseFilter('All',jump.dataset.jump,true);}
  });
  document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',event=>{if(event.target===d){const r=d.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)d.close();}}));
  document.getElementById('reset-progress').addEventListener('click',()=>{
    if(!resetArmed){resetArmed=true;document.getElementById('reset-status').textContent='Press Reset again to clear the checks and saved clips on this device.';return;}
    resetArmed=false;saved.clear();solved.clear();answers.clear();persist();chooseFilter('All',activeKey);document.getElementById('reset-status').textContent='Your checks and saved clips have been cleared.';
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopVideo();});
  window.addEventListener('pagehide',()=>stopVideo(false));
  window.addEventListener('hashchange',()=>{const key=location.hash.slice(1);if(byKey.has(key))chooseFilter('All',key);});
  chooseFilter('All',activeKey);
})();
