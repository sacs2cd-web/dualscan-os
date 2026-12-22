'use strict';
const tour = [
 {label:'The desktop',title:'Five apps in the dock.',image:'tour-20261022/home-20261022.jpg',path:['Desktop'],description:'The Galaxy reference layout puts messaging, payments and checkout on the home screen. Keep these five apps in this order, from left to right.',dock:true,details:['Typelocker Gmail','Dualscan™ Chat','USPS Postal Cash™ Wallet','VisaUSD™ PoS','VisaUSD™ Wallet']},
 {label:'The app library',title:'Meet the ecosystem.',image:'tour-20261023/apps-203157.jpg',path:['Desktop','App library'],description:'Open the app library to find wallets, Typelocker for Gmail, Dualscan Chat, and Diamond Player.',details:['Your apps remain individually accessible.','Pictured third-party services keep their own accounts and terms.']},
 {label:'USPS® Postal Cash™ with Zelle QR Register/Restore',title:'A familiar QR. A new account.',image:'tour-20261025/postal-cash-registration-233330.jpg',path:['Desktop','App library','USPS® Postal Cash™','Register / Restore'],description:'Create a separate on-device Postal Cash account from your public Zelle QR, with private QR recovery and a four-digit PIN.',details:['Register: upload your public Zelle QR, then match its associated mobile number or email locally on the device.','Back up: open an email draft with your private Postal Cash recovery QR and Typelocker™ Cypher. Save or send it to yourself, then enter the six-digit code from the draft.','Finish: choose a four-digit PIN. The QR setup flow never displays a 12-word phrase.','Restore: upload your private Postal Cash recovery QR, match the associated Zelle mobile number or email, and set a new PIN.']},
 {label:'USPS® Postal Cash™',title:'Postal Cash, in your pocket.',image:'tour-20261025/postal-cash-wallet-234448.jpg',path:['Desktop','App library','USPS® Postal Cash™'],description:'USD / Postal Cash™ and native USDC on Polygon, together in a simple wallet.',details:['Send, Receive and history for each token. No app fee; network fees use POL.','The Polygon card holds network fees only and stays outside the combined USD + USDC balance.','Choose your language, reference currency, local background and card transparency in the menu.']},
 {label:'Biometric unlock',title:'Open with a touch.',image:'tour-20261022/biometric-20261022.jpg',path:['Desktop','App library','VisaUSD™ Wallet','Unlock'],description:'Native Android biometrics open the VisaUSD™ Wallet. The original wallet PIN remains available as a fallback.',details:['Enrollment is optional for wallet unlock.','Pay → Send separately requires a fresh biometric confirmation.']},
 {label:'VisaUSD™ Wallet',title:'Your everyday wallet.',image:'tour-20261023/visausd-wallet-175424.jpg',path:['Desktop','App library','VisaUSD™ Wallet'],description:'The local VisaUSD™ Wallet interface brings Pay, Receive, supported assets and wallet personalization into one place.',details:['PIN and optional native biometric unlock.','Retail Code, Typelocker Cypher recovery and Sypher URL scanning.']},
 {label:'Retail Code',title:'Your code, in the wallet.',image:'tour-20261022/retail-20261022.jpg',path:['Desktop','App library','VisaUSD™ Wallet','Retail Code'],description:'Open the wallet panel for Retail Code access, address controls, PIN settings and the biometric-unlock switch.',details:['The supplied screenshot shows a timed Retail Code.','Authentication and local wallet controls stay in the app.']},
 {label:'Scan & pay',title:'Bring a code into view.',image:'tour-20261022/scanner-20261022.jpg',path:['Desktop','App library','VisaUSD™ Wallet','Pay / Scan'],description:'Access the wallet’s code and payment tools through the VisaUSD™ Wallet interface.',details:['Typelocker™ Sypher™ is for ordinary in-app URL scans.','Typelocker™ Cypher remains exclusive to recovery scanning.']},
 {label:'Gaming Credits',title:'Tap into the community.',image:'tour-20261023/gaming-credits-175433.jpg',path:['Desktop','App library','VisaUSD™','Gaming Credits'],description:'VisaUSD’s Gaming Credits panel supports whole-credit NFC transfers between compatible devices.',details:['20,580 credits each day, resetting at 9am New York.','Gaming Credits are separate from cryptocurrency payments.']},
 {label:'Community manual',title:'The rulebook is built in.',image:'manual.jpg',path:['Desktop','App library','VisaUSD™','Gaming Credits','Manual'],description:'Select the U.S. Gamer icon to open the packaged Community Manual inside the app.',details:['59 pages with zoom and navigation.','Return with Android Back or the viewer’s back control.']},
 {label:'Wallpaper library',title:'191+ ways to make it yours.',image:'gallery.jpg',path:['Desktop','App library','Gallery','Wallpapers'],description:'Browse the Dualscan Wallpaper Library in Gallery and choose the artwork for your home or lock screen.',details:['191+ wallpapers in the Dualscan library, as supplied by Dualscan LLC.','Open an image, then choose Set as wallpaper from its menu.']},
];
let active=0;
const $=id=>document.getElementById(id);
const steps=$('tourSteps');
const picker=$('tourSelect');
tour.forEach((step,index)=>{
 const li=document.createElement('li'),button=document.createElement('button');
 const n=document.createElement('span'),label=document.createElement('span');
 n.className='tour-step-number';
 n.textContent=String(index+1).padStart(2,'0');
 label.className='tour-step-label';
 label.textContent=step.label;
 button.append(n,label);
 button.type='button';
 button.addEventListener('click',()=>showStep(index));
 li.append(button);
 steps.append(li);
 picker.add(new Option(n.textContent+'  '+step.label,String(index)));
});
picker.addEventListener('change',()=>showStep(picker.selectedIndex));
function showStep(index){
 if(!Number.isInteger(index)||index<0||index>=tour.length)return;
 active=index;const step=tour[index];
 steps.querySelectorAll('button').forEach((button,i)=>{if(i===index)button.setAttribute('aria-current','step');else button.removeAttribute('aria-current');});
 $('tourImage').src='assets/'+step.image;$('tourImage').alt=step.description;
 $('tourTitle').textContent=step.title;$('tourKicker').textContent=step.label.toUpperCase();$('tourDescription').textContent=step.description;
 const details=document.createElement(step.dock?'ol':'ul');
 if(step.dock)details.className='dock-order';
 step.details.forEach(text=>{
  const item=document.createElement('li');
  item.textContent=text;
  details.append(item);
 });
 $('tourDetail').replaceChildren(details);
 picker.selectedIndex=index;
 $('tourCount').textContent=String(index+1).padStart(2,'0')+' / '+tour.length;
 $('tourPrev').disabled=index===0;$('tourNext').disabled=index===tour.length-1;
 const breadcrumb=$('tourBreadcrumb');
 breadcrumb.replaceChildren();
 step.path.forEach((text,i)=>{
  const crumb=document.createElement('span');crumb.className='tour-crumb';
  if(i){const sep=document.createElement('span');sep.textContent='/';sep.setAttribute('aria-hidden','true');crumb.append(sep);}
  const label=document.createElement(i===0&&index>0?'button':'span');label.textContent=text;
  if(label.tagName==='BUTTON'){label.type='button';label.addEventListener('click',()=>showStep(0));}
  crumb.append(label);breadcrumb.append(crumb);
 });
}
$('tourPrev').addEventListener('click',()=>{if(active>0)showStep(active-1);});
$('tourNext').addEventListener('click',()=>{if(active<tour.length-1)showStep(active+1);});
document.querySelectorAll('[data-tour-target]').forEach(button=>button.addEventListener('click',()=>{showStep(Number(button.dataset.tourTarget));steps.closest('.tour-layout').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}));
const dialog=$('screenDialog');
function openScreenshot(src,alt,caption){$('dialogImage').src=src;$('dialogImage').alt=alt;$('dialogCaption').textContent=caption;dialog.showModal();}
document.querySelectorAll('[data-screenshot]').forEach(button=>button.addEventListener('click',()=>openScreenshot(button.dataset.screenshot,button.dataset.screenshotAlt||button.querySelector('img')?.alt||button.getAttribute('aria-label')||'Screenshot',button.dataset.screenshotCaption||button.getAttribute('aria-label')||button.textContent.trim())));
$('expandScreen').addEventListener('click',()=>{const step=tour[active];openScreenshot('assets/'+step.image,step.description,step.path.join(' / ')+' — '+step.title);});
document.querySelectorAll('[data-authoring-image]').forEach(button=>button.addEventListener('click',()=>openScreenshot(button.dataset.authoringImage,button.querySelector('img').alt,button.dataset.authoringCaption)));
$('closeScreen').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
const menuToggle=$('menuToggle'),mainNavigation=$('mainNavigation');
function closeNavigation(){menuToggle.setAttribute('aria-expanded','false');mainNavigation.classList.remove('is-open');}
menuToggle.addEventListener('click',()=>{const open=menuToggle.getAttribute('aria-expanded')!=='true';menuToggle.setAttribute('aria-expanded',String(open));mainNavigation.classList.toggle('is-open',open);});
mainNavigation.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>{closeNavigation();const href=link.getAttribute('href');const target=href&&href.startsWith('#')?document.querySelector(href):null;if(target&&matchMedia('(max-width: 1240px)').matches){target.setAttribute('tabindex','-1');target.focus({preventScroll:true});}}));
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&menuToggle.getAttribute('aria-expanded')==='true'){closeNavigation();menuToggle.focus();}});
document.addEventListener('click',event=>{if(!event.target.closest('.header'))closeNavigation();});
showStep(0);
