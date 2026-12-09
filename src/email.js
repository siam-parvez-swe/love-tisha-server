const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function template(d){const feedback=d.type==='feedback';const answer={yes:'হ্যাঁ, আমি রাজি ❤️','need-time':'আমাকে একটু সময় দাও',no:'না, আমি রাজি নই'}[d.answer]||d.answer;const title=feedback?`${d.name}-র উত্তর এসেছে!`:`Proposal: ${answer}`;const date=new Date(d.createdAt).toLocaleString('bn-BD',{timeZone:'Asia/Dhaka',dateStyle:'full',timeStyle:'short'});const fields=feedback?[['অনুভূতি',d.feelings],['অভিযোগ',d.complaints||'—'],['মুড',d.mood||'—'],['রেটিং',d.rating==null?'—':`${d.rating}/10`]]:[['উত্তর',answer],['নিজের কথা',d.message||'—']];return{subject:(feedback?'💌 ':'💍 ')+title.replace(/[\r\n]+/g,' '),text:[title,date,...fields.map(([a,b])=>`${a}: ${b}`)].join('\n\n'),html:`<!doctype html><html lang="bn"><body style="background:#fff2f3;padding:20px;font-family:Arial,sans-serif;color:#401a2a"><div style="max-width:600px;margin:auto"><div style="background:#963555;color:white;border-radius:18px;padding:24px;text-align:center"><h1 style="font-size:23px">${esc(title)}</h1><p>${esc(date)}</p></div>${fields.map(([a,b])=>`<div style="background:white;border-radius:12px;margin:12px 0;padding:18px;border-left:4px solid #bc5373"><b>${esc(a)}</b><div style="white-space:pre-wrap;margin-top:8px;line-height:1.8">${esc(b)}</div></div>`).join('')}<p style="text-align:center">Made with ♡</p></div></body></html>`}}
export function createMailer(env=process.env){let transport;return async d=>{const provider=(env.EMAIL_PROVIDER||'resend').toLowerCase(),to=env.RECEIVER_EMAIL;if(!to)throw Error('RECEIVER_EMAIL missing');const content=template(d);if(provider==='resend'){if(!env.RESEND_API_KEY||!env.EMAIL_FROM)throw Error('RESEND_API_KEY / EMAIL_FROM missing');const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${env.RESEND_API_KEY}`,'Content-Type':'application/json','Idempotency-Key':`love-${d.type}-${d._id}`},body:JSON.stringify({from:env.EMAIL_FROM,to:[to],...content}),signal:AbortSignal.timeout(15000)});const data=await r.json().catch(()=>({}));if(!r.ok||!data.id)throw Error(`Resend HTTP ${r.status}: ${data.message||'Email not accepted'}`);return{provider,id:data.id}}if(provider!=='smtp')throw Error('Invalid EMAIL_PROVIDER');if(!env.EMAIL_USER||!env.EMAIL_APP_PASSWORD||env.EMAIL_APP_PASSWORD.startsWith('YOUR_'))throw Error('Gmail credentials missing');if(!transport){const nodemailer=(await import('nodemailer')).default;transport=nodemailer.createTransport({service:'gmail',auth:{user:env.EMAIL_USER,pass:env.EMAIL_APP_PASSWORD.replace(/\s/g,'')},connectionTimeout:10000,greetingTimeout:10000,socketTimeout:15000})}const info=await transport.sendMail({from:`"Love Letter" <${env.EMAIL_USER}>`,to,messageId:`<love-${d.type}-${d._id}@${env.EMAIL_USER.split('@').at(-1)}>`,...content});if(!info.accepted?.length)throw Error('SMTP did not accept recipient');return{provider,id:info.messageId}}}
export function validateEmailConfig(env=process.env){
  const provider=(env.EMAIL_PROVIDER||'resend').toLowerCase();
  if(!env.RECEIVER_EMAIL)throw Error('RECEIVER_EMAIL missing');
  if(provider==='resend'){
    if(!env.RESEND_API_KEY?.startsWith('re_')||env.RESEND_API_KEY.includes('YOUR_'))throw Error('Set a real RESEND_API_KEY');
    if(!env.EMAIL_FROM)throw Error('EMAIL_FROM missing');
  }else if(provider==='smtp'){
    if(!env.EMAIL_USER||!env.EMAIL_APP_PASSWORD||env.EMAIL_APP_PASSWORD.includes('YOUR_'))throw Error('Set Gmail credentials');
  }else throw Error('Invalid EMAIL_PROVIDER');
}
export function createWorker(repo,send,{interval=5000,maxAttempts=6,log=console}={}){
  let busy=false,timer,stopped=false;
  async function processDoc(d){
    if(d.emailAttempts>maxAttempts){await repo.finish(d,{emailStatus:'failed',emailSent:false,emailError:'Retry limit reached'});return;}
    try{
      const r=await send(d);
      await repo.finish(d,{emailStatus:'sent',emailSent:true,emailError:'',emailProvider:r.provider,emailMessageId:r.id,emailSentAt:new Date()});
      log.info?.(`Email accepted: ${d.type} ${d._id} (${r.provider})`);
    }catch(e){
      const msg=String(e.message||'Email error').replace(/[\r\n]/g,' ').replace(/re_[A-Za-z0-9_-]+/g,'[redacted]').slice(0,300);
      const failed=d.emailAttempts>=maxAttempts;
      await repo.finish(d,{emailStatus:failed?'failed':'pending',emailSent:false,emailError:msg,nextAttemptAt:new Date(Date.now()+Math.min(600000,30000*2**(d.emailAttempts-1)))});
      log.warn?.(`Email attempt ${d.emailAttempts}/${maxAttempts} failed: ${d.type} ${d._id}: ${msg}`);
    }
  }
  async function deliver(type,id){
    if(stopped)return;
    try{const d=await repo.claim(type,id);if(d)await processDoc(d);}
    catch(e){log.error?.('Queue error:',e.message);}
  }
  async function tick(){
    if(busy||stopped)return;busy=true;
    try{for(let i=0;i<10&&!stopped;i++){const d=await repo.claim();if(!d)break;await processDoc(d);}}
    catch(e){log.error?.('Queue error:',e.message);}finally{busy=false;}
  }
  return{deliver,tick,start(){stopped=false;timer=setInterval(tick,interval);timer.unref?.();void tick()},stop(){stopped=true;clearInterval(timer)}};
}
