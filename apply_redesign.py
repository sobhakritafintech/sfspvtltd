from bs4 import BeautifulSoup
from pathlib import Path
import re
root=Path('/mnt/data/loan_redesign')
for fname, section_id, title, desc in [
 ('enquiry.html','journey','What happens next','No pressure, and every charge in writing. Here is the exact sequence.'),
 ('insurance-enquiry.html','insurance-journey','What happens next','Clear guidance at every stage. We explain your options before you decide.')]:
 p=root/fname
 html=p.read_text()
 soup=BeautifulSoup(html,'html.parser')
 section=soup.find(id=section_id)
 if not section: raise Exception(f'missing {section_id}')
 slides=section.select('.journey-slide')
 if len(slides)!=7: raise Exception(f'{fname}: expected 7 steps, found {len(slides)}')
 stages=[]
 for i,slide in enumerate(slides):
  content=slide.select_one('.journey-slide-content')
  icon=content.select_one('.journey-icon') if content else None
  h=content.find(['h3','h2']) if content else None
  para=content.find('p') if content else None
  stages.append((str(icon) if icon else '', h.get_text(' ',strip=True) if h else f'Stage {i+1}', para.get_text(' ',strip=True) if para else ''))
 timeline=BeautifulSoup('''<aside class="next-steps-panel" data-next-steps aria-label="What happens next">
  <div class="next-steps-heading"><h2>What happens next</h2><p>'''+desc+'''</p></div>
  <div class="next-steps-track" role="list" aria-label="Seven stages">
  </div>
  <div class="next-steps-controls"><span class="next-steps-counter" aria-live="polite">01 / 07</span><button type="button" class="next-steps-toggle" aria-pressed="false" aria-label="Pause automatic stage highlight">Ⅱ</button></div>
</aside>''','html.parser')
 track=timeline.select_one('.next-steps-track')
 for i,(icon,heading,paragraph) in enumerate(stages):
  item=soup.new_tag('div',attrs={'class':'next-step'+(' is-active' if i==0 else ''),'role':'listitem','data-stage':str(i)})
  iconwrap=soup.new_tag('span',attrs={'class':'next-step-icon','aria-hidden':'true'})
  icon_soup=BeautifulSoup(icon,'html.parser') if icon else None
  if icon_soup and icon_soup.select_one('svg'): iconwrap.append(icon_soup.select_one('svg'))
  else: iconwrap.string='•'
  body=soup.new_tag('span',attrs={'class':'next-step-copy'})
  strong=soup.new_tag('strong'); strong.string=f'{i+1}. {heading}'
  para=soup.new_tag('span'); para.string=paragraph
  body.append(strong); body.append(para); item.append(iconwrap); item.append(body); track.append(item)
 # Put form left and timeline right, remove separate old journey section.
 formsec=soup.find(id='loan-enquiry-form') if fname=='enquiry.html' else soup.find(id='insurance-enquiry-form')
 if not formsec:
  formsec=soup.select_one('.enquiry-form-section')
 if not formsec: raise Exception(f'form section missing {fname}')
 layout=formsec.select_one('.enquiry-form-layout')
 if not layout: raise Exception('layout missing')
 # remove old secondary support column and place timeline in its place
 children=[x for x in layout.find_all(recursive=False) if getattr(x,'name',None)]
 if len(children)>=2:
  children[1].replace_with(timeline)
 else: layout.append(timeline)
 section.decompose()
 # section layout and title align with screenshot, ensure left side heading.
 first=layout.find('div',recursive=False)
 if first:
  h2=first.find(['h2','h1'])
  if h2:
   h2.string='A few details to get started'
  lead=first.find('p',class_='lead')
  if lead: lead.string='This takes about three minutes. Nothing is submitted to a lender until we have spoken to you and you have agreed to the terms.'
 p.write_text(str(soup))

# Add timeline style and script reference to the shared stylesheet.
css=root/'assets/css/style.css'
css.write_text(css.read_text()+'''\n/* Compact seven-stage enquiry timeline, matching the enquiry form layout. */
.enquiry-form-section{padding-top:42px;padding-bottom:64px}
.enquiry-form-layout{grid-template-columns:minmax(0,1fr) minmax(390px,.98fr);gap:clamp(28px,4vw,64px);align-items:start}
.enquiry-form-layout>.reveal:first-child{max-width:760px}
.enquiry-form-layout>.next-steps-panel{position:relative;align-self:start;margin:0;padding:34px 34px 26px;border-radius:30px;background:#102b43;color:#fff;overflow:hidden;box-shadow:0 20px 55px rgba(13,39,61,.14)}
.next-steps-panel:after{content:"";position:absolute;width:190px;height:190px;border:34px solid rgba(220,143,50,.11);border-radius:50%;right:-88px;bottom:-105px;pointer-events:none}
.next-steps-heading{position:relative;z-index:1;margin-bottom:24px}
.next-steps-heading h2{font-family:Georgia,serif;font-size:clamp(1.5rem,2vw,1.9rem);line-height:1.2;margin:0 0 9px;color:#fff}
.next-steps-heading p{margin:0;color:rgba(255,255,255,.76);line-height:1.55;font-size:.98rem}
.next-steps-track{position:relative;display:grid;gap:0;z-index:1}
.next-steps-track:before{content:"";position:absolute;left:23px;top:25px;bottom:25px;width:2px;background:linear-gradient(to bottom,#d58a32 0%,rgba(255,255,255,.22) 100%);opacity:.9}
.next-step{position:relative;display:grid;grid-template-columns:48px minmax(0,1fr);gap:14px;align-items:start;padding:7px 0 13px;min-height:75px;opacity:.76;transition:opacity .35s ease,transform .35s ease}
.next-step-icon{position:relative;z-index:1;display:grid;place-items:center;width:48px;height:48px;border-radius:14px;background:rgba(255,255,255,.10);color:#f5a23e;transition:background .35s ease,box-shadow .35s ease,transform .35s ease}
.next-step-icon svg{width:21px;height:21px}
.next-step-copy{display:block;padding-top:3px;min-width:0}
.next-step-copy strong{display:block;color:#fff;font-size:.96rem;line-height:1.35;margin-bottom:4px}
.next-step-copy>span{display:block;color:rgba(255,255,255,.76);font-size:.94rem;line-height:1.55}
.next-step.is-active{opacity:1;transform:translateX(3px)}
.next-step.is-active .next-step-icon{background:rgba(241,151,48,.18);box-shadow:0 0 0 4px rgba(241,151,48,.10),0 0 24px rgba(241,151,48,.24);animation:nextStepPulse 1.1s ease-in-out 1}
.next-step.is-active .next-step-copy strong{color:#fff}
@keyframes nextStepPulse{0%,100%{transform:scale(1)}45%{transform:scale(1.12)}}
.next-steps-controls{display:flex;justify-content:space-between;align-items:center;margin:8px 0 0 62px;color:rgba(255,255,255,.64);font-size:.78rem;font-variant-numeric:tabular-nums}
.next-steps-toggle{border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.08);color:#fff;border-radius:9px;padding:6px 11px;cursor:pointer}
.next-steps-toggle:hover{background:rgba(255,255,255,.16)}
@media(max-width:900px){.enquiry-form-layout{grid-template-columns:minmax(0,1fr);gap:28px}.enquiry-form-layout>.next-steps-panel{width:100%;max-width:760px}.next-step{min-height:66px}}
@media(max-width:560px){.enquiry-form-layout>.next-steps-panel{padding:25px 20px 20px;border-radius:22px}.next-steps-heading h2{font-size:1.5rem}.next-step{grid-template-columns:43px minmax(0,1fr);gap:12px}.next-step-icon{width:43px;height:43px}.next-steps-track:before{left:20px}.next-step-copy strong{font-size:.9rem}.next-step-copy>span{font-size:.87rem}.next-steps-controls{margin-left:55px}}
@media(prefers-reduced-motion:reduce){.next-step,.next-step-icon{transition:none;animation:none!important}}
''')

# Replace old carousel script include with the compact timeline behavior.
js=root/'assets/js/next-steps.js'
js.write_text('''(() => {\n  'use strict';\n  document.querySelectorAll('[data-next-steps]').forEach(panel => {\n    if (panel.dataset.initialized) return; panel.dataset.initialized='true';\n    const steps=[...panel.querySelectorAll('.next-step')], button=panel.querySelector('.next-steps-toggle'), counter=panel.querySelector('.next-steps-counter');\n    if(!steps.length) return;\n    const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;\n    let active=0,paused=!!reduced,timer=null,hover=false,focus=false;\n    const render=()=>{steps.forEach((el,i)=>{el.classList.toggle('is-active',i===active);el.setAttribute('aria-current',i===active?'step':'false');});if(counter)counter.textContent=String(active+1).padStart(2,'0')+' / '+String(steps.length).padStart(2,'0');};\n    const stop=()=>{if(timer)clearInterval(timer);timer=null;};\n    const start=()=>{stop();if(paused||hover||focus||document.hidden||steps.length<2)return;timer=setInterval(()=>{active=(active+1)%steps.length;render();},4200);};\n    button?.addEventListener('click',()=>{paused=!paused;button.textContent=paused?'▶':'Ⅱ';button.setAttribute('aria-pressed',String(paused));button.setAttribute('aria-label',paused?'Resume automatic stage highlight':'Pause automatic stage highlight');start();});\n    panel.addEventListener('mouseenter',()=>{hover=true;stop();});panel.addEventListener('mouseleave',()=>{hover=false;start();});\n    panel.addEventListener('focusin',()=>{focus=true;stop();});panel.addEventListener('focusout',()=>{setTimeout(()=>{focus=panel.contains(document.activeElement);start();},0);});\n    document.addEventListener('visibilitychange',()=>document.hidden?stop():start());\n    if(button){button.textContent=paused?'▶':'Ⅱ';button.setAttribute('aria-pressed',String(paused));}\n    render();start();\n  });\n})();\n''')
for fname in ['enquiry.html','insurance-enquiry.html']:
 p=root/fname; h=p.read_text(); h=re.sub(r'<script src="assets/js/journey-slider\.js[^>]*></script>', '<script src="assets/js/next-steps.js?v=20261129a" defer></script>', h); p.write_text(h)
