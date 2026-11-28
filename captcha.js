// 阿里云验证码 2.0（弹窗模式）——会员中心和首页联系表单共用。
// 只需改下面两个值：控制台「概览」里的身份标（prefix）、「场景管理」里的场景 ID（sceneId）。
// 后端环境变量 CAPTCHA_SCENE_ID 要与这里的 sceneId 一致。
(function () {
  const CONFIG = { prefix: '1ihsl1', sceneId: '1plt2nun' };

  let state = CONFIG.prefix && CONFIG.sceneId ? 'idle' : 'unconfigured';   // idle | loading | ready | failed | unconfigured
  let ready = null, pending = null;

  // 把结果交给页面（只执行一次）
  function finish() { const p = pending; if (p && p.out) { pending = null; p.done(p.out); } }

  function preload() {
    if (state !== 'idle') return ready;
    state = 'loading';
    ready = new Promise(resolve => {
      if (!document.querySelector('#captcha-element')) {
        const el = document.createElement('div'); el.id = 'captcha-element';
        const btn = document.createElement('button'); btn.type = 'button'; btn.id = 'captcha-btn'; btn.tabIndex = -1; btn.setAttribute('aria-hidden', 'true'); btn.style.display = 'none';
        document.body.append(el, btn);
      }
      window.AliyunCaptchaConfig = { region: 'cn', prefix: CONFIG.prefix };
      const sc = document.createElement('script');
      sc.src = 'https://o.alicdn.com/captcha-frontend/aliyunCaptcha/AliyunCaptcha.js';
      sc.async = true;
      sc.onerror = () => { state = 'failed'; resolve(false); };
      sc.onload = () => {
        try {
          window.initAliyunCaptcha({
            SceneId: CONFIG.sceneId, mode: 'popup', element: '#captcha-element', button: '#captcha-btn',
            language: 'cn', slideStyle: { width: 320, height: 40 },
            getInstance: () => {},
            // 验证通过后，把 captchaVerifyParam 连同业务参数一起 POST；后端先验证码、再做业务
            captchaVerifyCallback: async param => {
              const p = pending;
              if (!p) return { captchaResult: false, bizResult: false };
              try {
                const r = await fetch(p.url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...p.body, captchaVerifyParam: param }) });
                const j = await r.json().catch(() => ({}));
                p.out = { ok: r.ok, data: j };
                const passed = r.ok || j.captchaPassed === true;
                if (passed) setTimeout(finish, 0);   // 验证已通过：请求一返回就显示结果，不依赖 onBizResultCallback
                return { captchaResult: passed, bizResult: r.ok };
              } catch {
                p.out = { ok: false, data: { error: '网络异常，请稍后再试。' } };
                setTimeout(finish, 0);
                return { captchaResult: true, bizResult: false };
              }
            },
            onBizResultCallback: finish,   // 兜底；finish 只会执行一次
            onError: () => { state = 'failed'; }
          });
          state = 'ready'; resolve(true);
        } catch { state = 'failed'; resolve(false); }
      };
      document.head.append(sc);
    });
    return ready;
  }

  // 弹出验证并提交。done({ ok, data })：ok 为业务是否成功，data 为后端返回的 JSON。
  // beforePopup（可选）：验证弹窗即将出现前调用，例如先关闭会盖住弹窗的 <dialog>。
  function run(url, body, done, beforePopup) {
    if (state === 'unconfigured') { done({ ok: false, data: { error: '安全验证尚未配置，请联系站长。' } }); return; }
    Promise.resolve(state === 'idle' ? preload() : ready).then(() => {
      if (state !== 'ready') { done({ ok: false, data: { error: '安全验证组件加载失败，请检查网络后刷新页面。' } }); return; }
      pending = { url, body, done };
      if (beforePopup) beforePopup();
      document.querySelector('#captcha-btn').click();
    });
  }

  window.PBCaptcha = { preload, run };
})();
