(() => {
  'use strict';
  const app = document.querySelector('#app');
  const topbar = document.querySelector('#topbar-actions');
  const announce = document.querySelector('#announcer');
  const state = { user: null, scripts: [], selectedId: null, detail: null, versions: [], runs: [], settings: null, oneTimeToken: null };
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const req = async (path, options = {}) => {
    const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), 45000);
    try {
      const response = await fetch(path, { credentials: 'same-origin', ...options, signal: controller.signal, headers: { ...(options.body ? {'Content-Type':'application/json'} : {}), ...(options.headers || {}) } });
      const text = await response.text(); let data = null;
      if (text) { try { data = JSON.parse(text); } catch { data = { message: text }; } }
      if (!response.ok) { if (response.status === 401) { state.user = null; renderAuth('login', 'Your session expired. Please sign in again.'); } throw new Error(data?.error || data?.message || `Request failed (${response.status}).`); }
      return data;
    } catch (e) { if (e.name === 'AbortError') throw new Error('The request timed out. Please try again.'); throw e; }
    finally { clearTimeout(timer); }
  };
  const json = (method, body) => ({ method, body: JSON.stringify(body) });
  const tell = text => { announce.textContent = text; };
  function message(text, kind = 'error') { return text ? `<div class="notice ${kind}" role="${kind === 'error' ? 'alert' : 'status'}">${esc(text)}</div>` : ''; }
  function field(label, name, type = 'text', attrs = '') { const control = type === 'password' ? `<span class="password-control"><input name="${esc(name)}" type="password" ${attrs} required><button class="password-toggle" type="button" aria-label="Show ${esc(label)}" aria-pressed="false"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/></svg><span>Show</span></button></span>` : `<input name="${esc(name)}" type="${type}" ${attrs} required>`; return `<label>${esc(label)}${control}</label>`; }
  function renderAuth(mode, notice = '', noticeKind = 'error') {
    state.mode = mode;
    topbar.innerHTML = '';
    const params = new URLSearchParams(location.search); const inviteToken = params.get('invite'); const resetToken = params.get('reset');
    if (inviteToken && mode !== 'accept') mode = 'accept'; if (resetToken && mode !== 'reset') mode = 'reset';
    if (mode === 'bootstrap') app.innerHTML = `<section class="auth-card"><p class="eyebrow">Owner setup</p><h1>Create the owner account</h1><p class="muted">Bootstrap is available only while no owner account exists.</p>${message(notice, noticeKind)}<form data-action="bootstrap">${field('Email','email','email','autocomplete="email"')}${field('Password','password','password','autocomplete="new-password" minlength="12"')}<p class="hint">Use at least 12 characters.</p>${field('Bootstrap secret','secret','password','autocomplete="off"')}<button class="primary">Create owner account</button></form><p class="auth-switch"><button class="link" data-mode="login">Already have an account? Sign in</button></p></section>`;
    else if (mode === 'accept') app.innerHTML = `<section class="auth-card"><p class="eyebrow">Invitation</p><h1>Set your password</h1><p class="muted">Choose a password to join this workspace.</p>${message(notice, noticeKind)}<form data-action="accept">${field('Password','password','password','autocomplete="new-password" minlength="12"')}<button class="primary">Accept invitation</button></form><p class="auth-switch"><button class="link" data-mode="login">Back to sign in</button></p></section>`;
    else if (mode === 'reset') app.innerHTML = `<section class="auth-card"><p class="eyebrow">Account recovery</p><h1>Choose a new password</h1>${message(notice, noticeKind)}<form data-action="reset-complete">${field('New password','password','password','autocomplete="new-password" minlength="12"')}<button class="primary">Update password</button></form><p class="auth-switch"><button class="link" data-mode="login">Back to sign in</button></p></section>`;
    else app.innerHTML = `<section class="auth-card"><p class="eyebrow">Private Python APIs</p><h1>Sign in</h1><p class="muted">Manage your scripts, API access, and runs.</p>${message(notice, noticeKind)}<form data-action="login">${field('Email','email','email','autocomplete="username"')}${field('Password','password','password','autocomplete="current-password"')}<button class="primary">Sign in</button></form><details class="recovery"><summary>Forgot your password?</summary><form data-action="reset-request">${field('Account email','email','email','autocomplete="email"')}<button class="secondary">Send reset link</button></form></details></section>`;
  }
  function render() {
    topbar.innerHTML = `<span class="user-label">${esc(state.user.email || '')}</span><button class="secondary small" data-action="logout">Sign out</button>`;
    const active = state.detail; const options = state.scripts.map(s => `<option value="${esc(s.id)}" ${String(s.id)===String(state.selectedId)?'selected':''}>${esc(s.name || 'Untitled API')}</option>`).join('');
    app.innerHTML = `<div class="layout"><aside class="sidebar"><div class="side-title">Your APIs</div><label class="visually-hidden" for="script-picker">Select API</label><select id="script-picker" data-action="select-script"><option value="">Choose an API…</option>${options}</select><button class="primary full" data-action="new-script">＋ New API</button><nav aria-label="Dashboard sections"><a href="#editor">Script</a><a href="#access">Access &amp; secrets</a><a href="#activity">Run history</a></nav>${state.user.role === 'owner' ? '<a class="side-link" href="#account-settings">Account limits</a><a class="side-link" href="#invites">Invite a user</a>' : ''}</aside><div class="content">${active ? detailMarkup(active) : emptyMarkup()}${state.user.role === 'owner' ? settingsMarkup() + inviteMarkup() : ''}</div></div>`;
    if (state.oneTimeToken) showTokenResult(state.oneTimeToken);
  }
  function emptyMarkup() { return `<section class="welcome"><p class="eyebrow">Dashboard</p><h1>Your Python scripts, as APIs.</h1><p class="muted">Create an API to inspect supported arguments, publish versions, and manage access.</p><button class="primary" data-action="new-script">Create your first API</button></section>`; }
  function detailMarkup(s) {
    const id = encodeURIComponent(s.id); const options = s.options || s.arguments || [];
    const args = Array.isArray(options) && options.length ? `<div class="table-wrap"><table><caption>Detected request fields</caption><thead><tr><th scope="col">JSON field</th><th scope="col">Type</th><th scope="col">Required</th><th scope="col">Default</th></tr></thead><tbody>${options.map(o=>`<tr><td><code>${esc(o.dest || o.name || '')}</code>${o.option_strings?.length?`<span class="subtext">${esc(o.option_strings.join(', '))}</span>`:''}</td><td>${esc(o.type || 'string')}</td><td>${o.required ? 'Yes':'No'}</td><td>${o.default == null ? '—':esc(o.default)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Publish a draft to inspect supported argparse inputs.</p>';
    const endpoint = `${location.origin}/v1/apis/${encodeURIComponent(s.id)}/run`;
    return `<header class="page-head"><div><p class="eyebrow">API workspace</p><h1>${esc(s.name || 'Untitled API')}</h1><p class="muted">${esc(s.description || 'Manage your script and endpoint.')}</p></div><span class="status-pill ${s.publishedVersion || s.published_version ? 'live':'draft'}">${s.publishedVersion || s.published_version ? 'Published':'Draft'}</span></header><section class="panel" id="editor"><div class="panel-heading"><div><h2>Script</h2><p>One Python script backs this stable endpoint.</p></div><span class="muted">${esc(s.id)}</span></div><form data-action="save-script"><input type="hidden" name="id" value="${esc(s.id)}"><label>API name<input name="name" value="${esc(s.name || '')}" required maxlength="120"></label><label>Python source<textarea name="source" rows="18" spellcheck="false" autocapitalize="off" autocomplete="off" required>${esc(s.source || s.script || '')}</textarea></label><div class="button-row"><button class="primary">Save draft</button><button type="button" class="secondary" data-action="publish" data-id="${esc(s.id)}">Publish new version</button><button type="button" class="danger subtle" data-action="delete-script" data-id="${esc(s.id)}">Delete API</button></div></form><details class="arg-details"><summary>Supported request fields</summary>${args}</details><div class="endpoint"><h3>Stable endpoint</h3><code>${esc(endpoint)}</code><p>Send a POST request with JSON fields matching the supported <code>dest</code> names.</p><pre><code>curl -X POST '${esc(endpoint)}' \\\n  -H 'Authorization: Bearer YOUR_TOKEN' \\\n  -H 'Content-Type: application/json' \\\n  -d '{"your_option": "value"}'</code></pre></div><details class="versions"><summary>Published versions &amp; rollback</summary><div id="versions">${versionMarkup()}</div></details></section><section id="access" class="panel"><div class="panel-heading"><div><h2>Access &amp; secrets</h2><p>Tokens are shown only once. Store them securely.</p></div></div><form data-action="create-token" class="inline-form"><input type="hidden" name="id" value="${esc(s.id)}"><label>Token label<input name="label" required maxlength="100" placeholder="e.g. production worker"></label><label>Expires <span class="optional">(optional)</span><input name="expiresAt" type="datetime-local"></label><button class="primary">Create token</button></form>${tokenMarkup(s)}<hr><div class="panel-heading"><div><h3>Environment secrets</h3><p>Available to your script as environment variables.</p></div></div>${secretMarkup(s)}<hr><h3>Outbound networking</h3><form data-action="network-settings"><input type="hidden" name="id" value="${esc(s.id)}"><label class="check-row"><input type="checkbox" name="networkEnabled" ${s.networkEnabled || s.network_enabled ? 'checked':''}> Enable unrestricted outbound network access</label><div class="warning">Your script can connect to arbitrary hosts and send data outside this service.</div><label class="check-row"><input type="checkbox" name="allowSecretsWithNetwork" ${s.allowSecretsWithNetwork || s.allow_secrets_with_network ? 'checked':''}> I explicitly acknowledge that network-enabled scripts can transmit secrets anywhere</label><button class="secondary">Save network settings</button></form></section><section id="activity" class="panel"><div class="panel-heading"><div><h2>Run history</h2><p>Execution metadata is retained for 30 days.</p></div><button class="secondary small" data-action="refresh-runs" data-id="${esc(s.id)}">Refresh</button></div>${runsMarkup()}</section>`;
  }
  function tokenMarkup(s) { const tokens = s.tokens || []; return tokens.length ? `<ul class="records">${tokens.map(t=>`<li><span><strong>${esc(t.label || 'Token')}</strong><br><code>${esc(t.prefix || '')}••••</code><span class="subtext">${esc(t.status || (t.revokedAt ? 'revoked':'active'))}${t.expiresAt ? ` · expires ${esc(new Date(Number(t.expiresAt)).toLocaleString())}`:''}</span></span><button class="danger small" data-action="revoke-token" data-id="${esc(s.id)}" data-token="${esc(t.id)}">Revoke</button></li>`).join('')}</ul>` : '<p class="muted">No tokens created.</p>'; }
  function secretMarkup(s) { const secrets = s.secrets || []; return `<form data-action="set-secret" class="inline-form"><input type="hidden" name="id" value="${esc(s.id)}"><label>Secret name<input name="name" required pattern="[A-Za-z_][A-Za-z0-9_]*" title="Use letters, numbers, and underscores; do not start with a number."></label>${field('Secret value','value','password','autocomplete="new-password"')}<button class="primary">Save secret</button></form>${secrets.length ? `<ul class="records">${secrets.map(x=>{const n=typeof x==='string'?x:x.name;return `<li><span><strong>${esc(n)}</strong><span class="subtext">Value hidden</span></span><button class="danger small" data-action="delete-secret" data-id="${esc(s.id)}" data-name="${esc(n)}">Delete</button></li>`}).join('')}</ul>`:'<p class="muted">No secrets configured.</p>'}`; }
  function versionMarkup() { return state.versions.length ? `<ul class="records">${state.versions.map(v=>`<li><span><strong>Version ${esc(v.version ?? v.number ?? v.id)}</strong><span class="subtext">${esc(v.createdAt || v.created_at || '')}</span></span><button class="secondary small" data-action="rollback" data-version="${esc(v.version ?? v.number ?? v.id)}">Roll back</button></li>`).join('')}</ul>` : '<p class="muted">No published versions.</p>'; }
  function runsMarkup() { return state.runs.length ? `<div class="table-wrap"><table><caption>Recent runs</caption><thead><tr><th scope="col">Time</th><th scope="col">Status</th><th scope="col">Exit</th><th scope="col">Duration (ms)</th></tr></thead><tbody>${state.runs.map(r=>`<tr><td>${esc(r.createdAt || r.created_at || r.timestamp || '')}</td><td>${esc(r.status || '')}</td><td>${esc(r.exit_code ?? r.exitCode ?? '')}</td><td>${esc(r.elapsed_ms ?? r.elapsedMs ?? '')}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">No runs recorded in the last 30 days.</p>'; }
  function settingsMarkup() { const x=state.settings || {}; return `<section class="panel" id="account-settings"><div class="panel-heading"><div><h2>Account limits</h2><p>Owner controls for request and concurrency limits.</p></div></div><form data-action="save-settings" class="settings-form"><label>Requests per minute per token<input type="number" name="requestsPerMinute" min="1" max="10000" value="${esc(x.requests_per_minute ?? x.requestsPerMinute ?? 60)}" required></label><label>Maximum concurrent runs per user<input type="number" name="concurrencyPerUser" min="1" max="100" value="${esc(x.concurrency_per_user ?? x.concurrencyPerUser ?? 2)}" required></label><button class="secondary">Save limits</button></form></section>`; }
  function inviteMarkup() { return `<section class="panel" id="invites"><h2>Invite a user</h2><p class="muted">An invitation link will be sent to this email address.</p><form data-action="invite" class="inline-form">${field('Email','email','email','autocomplete="email"')}<button class="primary">Send invitation</button></form></section>`; }
  function showTokenResult(token) { const box = document.createElement('section'); box.className='token-result'; box.setAttribute('role','alertdialog'); box.setAttribute('aria-labelledby','token-title'); box.innerHTML=`<div class="token-dialog"><p class="eyebrow">Shown once</p><h2 id="token-title">Copy your API token now</h2><p>This token will not be shown again. Add it to your client’s secure secret store.</p><label for="new-token">Bearer token</label><div class="copy-row"><input id="new-token" readonly value="${esc(token)}"><button class="secondary" data-action="copy-token">Copy</button></div><button class="primary" data-action="dismiss-token">I’ve saved it</button></div>`; document.body.append(box); box.querySelector('#new-token').focus(); state.oneTimeToken=null; }
  async function loadDashboard() {
    const data = await req('/api/scripts'); state.scripts = Array.isArray(data) ? data : data?.scripts || [];
    if (state.selectedId && !state.scripts.some(x=>String(x.id)===String(state.selectedId))) state.selectedId=null;
    if (!state.selectedId && state.scripts.length) state.selectedId=state.scripts[0].id;
    if (state.selectedId) await loadDetail(state.selectedId); else { state.detail=null; render(); }
    if (state.user.role === 'owner') { try { state.settings=await req('/api/settings'); render(); } catch(e) { tell(e.message); } }
  }
  async function loadDetail(id) {
    state.selectedId=id; const [detail, versions, runs, tokens] = await Promise.all([req(`/api/scripts/${encodeURIComponent(id)}`), req(`/api/scripts/${encodeURIComponent(id)}/versions`), req(`/api/runs?scriptId=${encodeURIComponent(id)}`), req(`/api/scripts/${encodeURIComponent(id)}/tokens`)]);
    state.detail=detail?.script || detail; state.detail.tokens=Array.isArray(tokens)?tokens:tokens?.tokens||[]; state.versions=Array.isArray(versions)?versions:versions?.versions||[]; state.runs=Array.isArray(runs)?runs:runs?.runs||[];
    try { const secrets=await req(`/api/scripts/${encodeURIComponent(id)}/secrets`); state.detail.secrets=Array.isArray(secrets)?secrets:secrets?.secrets||[]; } catch(e) { tell(e.message); }
    render();
  }
  async function refreshStatus() {
    const params = new URLSearchParams(location.search);
    if (params.has('invite')) { renderAuth('accept'); return; }
    if (params.has('reset')) { renderAuth('reset'); return; }
    try { const result=await req('/api/auth/status'); if(result.user){state.user=result.user; await loadDashboard();} else renderAuth(result.needsBootstrap?'bootstrap':'login'); }
    catch(e) { renderAuth('login', e.message); }
  }
  function formData(form) { return Object.fromEntries(new FormData(form).entries()); }
  app.addEventListener('submit', async event => {
    const form=event.target.closest('form[data-action]'); if(!form)return; event.preventDefault(); const action=form.dataset.action; const submit=form.querySelector('button[type="submit"],button:not([type])'); if(submit){submit.disabled=true; submit.dataset.old=submit.textContent; submit.textContent='Working…';}
    try {
      const d=formData(form); let result;
      if(action==='bootstrap') { result=await req('/api/auth/bootstrap',{...json('POST',{email:d.email,password:d.password}),headers:{Authorization:`Bearer ${d.secret}`}}); }
      else if(action==='login') result=await req('/api/auth/login',json('POST',{email:d.email,password:d.password}));
      else if(action==='accept') result=await req('/api/invitations/accept',json('POST',{token:new URLSearchParams(location.search).get('invite'),password:d.password}));
      else if(action==='reset-request') { await req('/api/auth/password-reset/request',json('POST',{email:d.email})); renderAuth('login','If an account matches that email, a reset link has been sent.','success'); return; }
      else if(action==='reset-complete') { await req('/api/auth/password-reset/complete',json('POST',{token:new URLSearchParams(location.search).get('reset'),password:d.password})); history.replaceState(null,'',location.pathname); renderAuth('login','Password updated. Sign in with your new password.','success'); return; }
      else if(action==='save-script') { result=await req(`/api/scripts/${encodeURIComponent(d.id)}`,json('PUT',{name:d.name,source:d.source})); }
      else if(action==='create-token') { result=await req(`/api/scripts/${encodeURIComponent(d.id)}/tokens`,json('POST',{label:d.label,...(d.expiresAt?{expiresAt:new Date(d.expiresAt).getTime()}:{})})); state.oneTimeToken=result.token; }
      else if(action==='set-secret') { await req(`/api/scripts/${encodeURIComponent(d.id)}/secrets/${encodeURIComponent(d.name)}`,json('PUT',{value:d.value})); }
      else if(action==='network-settings') { const allowed=form.elements.allowSecretsWithNetwork.checked; const enabled=form.elements.networkEnabled.checked; if(enabled && !allowed) throw new Error('Explicitly acknowledge that network-enabled scripts can transmit secrets before saving.'); await req(`/api/scripts/${encodeURIComponent(d.id)}/settings`,json('PUT',{networkEnabled:enabled,allowSecretsWithNetwork:allowed,acknowledgeSecretRisk:allowed})); }
      else if(action==='save-settings') { await req('/api/settings',json('PUT',{requestsPerMinute:Number(d.requestsPerMinute),concurrencyPerUser:Number(d.concurrencyPerUser)})); }
      else if(action==='invite') { result=await req('/api/invitations',json('POST',{email:d.email})); }
      if(['bootstrap','login','accept'].includes(action)){history.replaceState(null,'',location.pathname); const status=await req('/api/auth/status'); state.user=status.user; await loadDashboard();}
      else if(action==='save-script') { await loadDashboard(); tell('Draft saved.'); }
      else if(action==='create-token') { await loadDetail(d.id); }
      else if(action==='set-secret'||action==='network-settings') { await loadDetail(d.id); tell(action==='set-secret'?'Secret saved.':'Network settings saved.'); }
      else if(action==='save-settings') { state.settings=await req('/api/settings'); render(); tell('Account limits saved.'); }
      else if(action==='invite') { form.reset(); const url=result?.invitationUrl || result?.url; announce.textContent=url?`Invitation created: ${url}`:'Invitation sent.'; form.insertAdjacentHTML('afterend',message(url?`Invitation link: ${url}`:'Invitation sent.','success')); }
    } catch(e) { form.insertAdjacentHTML('afterbegin',message(e.message)); tell(e.message); }
    finally { if(submit){submit.disabled=false; submit.textContent=submit.dataset.old||'Save';} }
  });
  document.addEventListener('click', event => {
    const toggle = event.target.closest('.password-toggle'); if (!toggle) return;
    const input = toggle.closest('.password-control').querySelector('input');
    const visible = input.type === 'password'; input.type = visible ? 'text' : 'password';
    toggle.querySelector('span').textContent = visible ? 'Hide' : 'Show'; toggle.setAttribute('aria-label', `${visible ? 'Hide' : 'Show'} ${input.closest('label').childNodes[0].textContent.trim()}`); toggle.setAttribute('aria-pressed', String(visible));
  });
  document.addEventListener('click', async event => {
    const button=event.target.closest('[data-action], [data-mode]'); if(!button)return;
    if(button.dataset.mode){renderAuth(button.dataset.mode);return;}
    const action=button.dataset.action;
    try {
      if(action==='logout'){await req('/api/auth/logout',{method:'POST'});state.user=null;state.scripts=[];renderAuth('login');}
      else if(action==='new-script'){const data=await req('/api/scripts',json('POST',{name:'Untitled API',source:''})); const item=data?.script||data; await loadDashboard(); if(item?.id) await loadDetail(item.id);}
      else if(action==='publish'){await req(`/api/scripts/${encodeURIComponent(button.dataset.id)}/publish`,json('POST',{}));await loadDashboard();tell('A new immutable version was published.');}
      else if(action==='delete-script'){if(!confirm('Delete this API and its configuration? This cannot be undone.'))return;await req(`/api/scripts/${encodeURIComponent(button.dataset.id)}`,{method:'DELETE'});state.selectedId=null;await loadDashboard();}
      else if(action==='rollback'){const version=button.dataset.version;if(!confirm(`Roll back to version ${version}? A new immutable version will be created.`))return;await req(`/api/scripts/${encodeURIComponent(state.selectedId)}/rollback/${encodeURIComponent(version)}`,json('POST',{}));await loadDashboard();tell('Rollback published as a new version.');}
      else if(action==='revoke-token'){if(!confirm('Revoke this token? Applications using it will lose access.'))return;await req(`/api/scripts/${encodeURIComponent(button.dataset.id)}/tokens/${encodeURIComponent(button.dataset.token)}`,{method:'DELETE'});await loadDetail(button.dataset.id);}
      else if(action==='delete-secret'){if(!confirm(`Delete secret ${button.dataset.name}?`))return;await req(`/api/scripts/${encodeURIComponent(button.dataset.id)}/secrets/${encodeURIComponent(button.dataset.name)}`,{method:'DELETE'});await loadDetail(button.dataset.id);}
      else if(action==='refresh-runs'){state.runs=[];const r=await req(`/api/runs?scriptId=${encodeURIComponent(button.dataset.id)}`);state.runs=Array.isArray(r)?r:r?.runs||[];render();}
      else if(action==='copy-token'){const input=document.querySelector('#new-token');await navigator.clipboard.writeText(input.value);button.textContent='Copied';}
      else if(action==='dismiss-token'){document.querySelector('.token-result')?.remove();}
    } catch(e) { tell(e.message); const panel=app.querySelector('.content')||app; panel.insertAdjacentHTML('afterbegin',message(e.message)); }
  });
  app.addEventListener('change', async event => { if(event.target.matches('[data-action="select-script"]') && event.target.value) { try { await loadDetail(event.target.value); } catch(e) { tell(e.message); } } });
  refreshStatus();
})();
