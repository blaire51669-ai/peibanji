import { clientIp, captchaOk, tooMany } from '../_lib/util.js';
const json=(value,status=200)=>Response.json(value,{status});
export async function onRequestPost({request,env}) { try {
  const data=await request.json();
  const guestId=String(data.guest_id||'').trim(),requesterContact=String(data.requester_contact||'').trim(),message=String(data.message||'').trim();
  // 先过阿里云验证码，再限流；captchaPassed 供前端验证码弹窗判断
  if(!await captchaOk(String(data.captchaVerifyParam||''),env))return json({error:'安全验证未通过，请重试。',captchaPassed:false},400);
  const J=(v,st=200)=>json({...v,captchaPassed:true},st);
  if(await tooMany(env,`contact-ip:${clientIp(request)}`,10,3600))return J({error:'提交太频繁，请稍后再试。'},429);
  if(!guestId||!requesterContact||requesterContact.length>60||message.length>200)return J({error:'资料格式不正确。'},400);
  const guest=await env.DB.prepare("SELECT id FROM guests WHERE id=? AND status='published'").bind(guestId).first();
  if(!guest)return J({error:'会员不存在或未公开展示。'},404);
  const id=crypto.randomUUID();
  await env.DB.prepare("INSERT INTO contact_requests (id,guest_id,requester_contact,message,status) VALUES (?,?,?,?,'pending')").bind(id,guestId,requesterContact,message).run();
  return J({ok:true});
}catch{return json({error:'提交失败，请稍后再试。',captchaPassed:true},500)} }
