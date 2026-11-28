import { json, clientIp, isPhone, verifyPassword, captchaOk, tooMany, startSession } from '../../_lib/util.js';

export async function onRequestPost({ request, env }) {
  try {
    const { phone, password, captchaVerifyParam } = await request.json();
    const p = String(phone || '').trim(), pw = String(password || '');
    if (!isPhone(p) || !pw || pw.length > 128) return json({ error: '手机号或密码不正确。' }, 401);

    // 先过人机验证再限流：验证没通过的请求不计入尝试次数，别人无法靠乱试把你的账号锁住
    if (!await captchaOk(String(captchaVerifyParam || ''), env)) return json({ error: '安全验证未通过，请重试。', captchaPassed: false }, 400);
    const J = (v, st = 200) => json({ ...v, captchaPassed: true }, st);   // captchaPassed 供前端验证码弹窗判断

    if (await tooMany(env, `login-ip:${clientIp(request)}`, 20, 900) || await tooMany(env, `login-phone:${p}`, 10, 900))
      return J({ error: '尝试次数过多，请15分钟后再试。' }, 429);

    const row = await env.DB.prepare('SELECT id,password_hash,password_salt FROM members WHERE phone=?').bind(p).first();
    if (!row || !await verifyPassword(pw, row.password_salt, row.password_hash)) return J({ error: '手机号或密码不正确。' }, 401);
    return await startSession(env, row.id);
  } catch (err) {
    console.error('login failed:', err && err.message);
    return json({ error: '登录暂时不可用，请稍后再试。', captchaPassed: true }, 500);
  }
}
