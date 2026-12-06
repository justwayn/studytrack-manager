(function () {
  const params = new URLSearchParams(location.search);
  if (params.get('action') !== 'register') return;
  const form = document.querySelector('.auth-card form');
  const password = form?.querySelector('input[name="password"]');
  if (!form || !password) return;

  password.pattern = '(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z\\d]).{8,}';
  password.title = 'Use at least 8 characters with uppercase, lowercase, a number, and a special character.';

  const confirmLabel = document.createElement('label');
  confirmLabel.innerHTML = 'Confirm password<div class="password-wrap"><input name="password_confirmation" type="password" minlength="8" required autocomplete="new-password"><button type="button" class="password-eye" aria-label="Show password">◉</button></div>';
  password.closest('label').after(confirmLabel);
  const confirm = confirmLabel.querySelector('input');

  const rules = document.createElement('div');
  rules.className = 'password-rules';
  rules.innerHTML = '<strong>Password requirements</strong><span data-rule="length">○ At least 8 characters</span><span data-rule="case">○ Uppercase and lowercase letters</span><span data-rule="number">○ At least one number (0–9)</span><span data-rule="special">○ At least one special character</span><span data-rule="match">○ Passwords must match exactly</span><div class="strength-head"><strong>Password strength</strong><b data-strength-label>TOO SHORT</b></div><div class="strength-bar"><i></i><i></i><i></i><i></i></div>';
  confirmLabel.after(rules);

  const css = document.createElement('style');
  css.textContent = '.password-wrap{position:relative}.password-wrap input{padding-right:48px!important}.password-eye{position:absolute;right:8px;top:50%;transform:translateY(-50%);border:0;background:transparent;color:#91aaae;cursor:pointer;padding:8px}.password-rules{display:grid;gap:7px;margin:-4px 0 18px;padding:15px;border:1px solid #ffffff0d;border-radius:10px;background:#ffffff04;color:#8fa9ad;font-size:11px}.password-rules strong{color:#d3e2df;text-transform:uppercase;font-size:10px;letter-spacing:.4px}.password-rules span.valid{color:#9be2ce}.strength-head{display:flex;justify-content:space-between;margin-top:8px;text-transform:uppercase;font-size:10px;color:#839da2}.strength-bar{display:flex;gap:4px}.strength-bar i{height:5px;flex:1;border-radius:4px;background:#304149}.auth-stagebar{display:flex;gap:8px;margin:0 0 25px}.auth-stage{flex:1;padding:9px 10px;border-radius:8px;border:1px solid #ffffff18;color:#789398;font-size:11px;text-align:center}.auth-stage.active{background:#9be2ce18;border-color:#9be2ce66;color:#d8eee8}.auth-stage-actions{display:flex;gap:10px}.auth-stage-actions button{flex:1}.auth-card{max-height:calc(100svh - 36px);overflow:auto}';
  document.head.append(css);

  function addEye(input, button) {
    const wrap = document.createElement('div');
    wrap.className = 'password-wrap';
    input.parentNode.insertBefore(wrap, input);
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.5"/></svg>';
    wrap.append(input, button);
    button.onclick = () => {
      const hidden = input.type === 'password';
      input.type = hidden ? 'text' : 'password';
      button.setAttribute('aria-label', hidden ? 'Hide password' : 'Show password');
      button.classList.toggle('is-visible', hidden);
    };
  }
  const firstEye = document.createElement('button');
  firstEye.type = 'button'; firstEye.className = 'password-eye'; firstEye.textContent = '◉'; firstEye.setAttribute('aria-label', 'Show password');
  addEye(password, firstEye);
  addEye(confirm, confirmLabel.querySelector('.password-eye'));

  function updateStrength() {
    const value = password.value;
    const checks = {
      length: value.length >= 8,
      case: /[a-z]/.test(value) && /[A-Z]/.test(value),
      number: /\d/.test(value),
      special: /[^A-Za-z\d]/.test(value),
      match: value.length > 0 && value === confirm.value
    };
    Object.entries(checks).forEach(([key, ok]) => {
      const item = rules.querySelector('[data-rule="' + key + '"]');
      item.classList.toggle('valid', ok);
      item.textContent = (ok ? '✓ ' : '○ ') + item.textContent.replace(/^[✓○] /, '');
    });
    const score = Object.values(checks).slice(0, 4).filter(Boolean).length;
    rules.querySelectorAll('.strength-bar i').forEach((bar, index) => {
      bar.style.background = index < score ? (score < 2 ? '#e89595' : score < 4 ? '#e8c17d' : '#9be2ce') : '#304149';
    });
    const label = rules.querySelector('[data-strength-label]');
    label.textContent = score < 2 ? 'TOO SHORT' : score < 4 ? 'MEDIUM' : 'STRONG';
    label.style.color = score < 2 ? '#f29a9a' : score < 4 ? '#e8c17d' : '#9be2ce';
    confirm.setCustomValidity(checks.match ? '' : 'Passwords do not match.');
  }
  password.addEventListener('input', updateStrength);
  confirm.addEventListener('input', updateStrength);

  const fields = [...form.querySelectorAll('label')];
  const names = fields.map(label => label.querySelector('input,select')?.name);
  const stageOne = ['first_name', 'last_name', 'age', 'education_level'];
  const stageTwo = ['email', 'password', 'password_confirmation'];
  const submit = form.querySelector('button[type="submit"],button:not([type])');
  const bar = document.createElement('div');
  bar.className = 'auth-stagebar';
  bar.innerHTML = '<div class="auth-stage active">1 · About you</div><div class="auth-stage">2 · Secure account</div>';
  form.before(bar);
  const actions = document.createElement('div');
  actions.className = 'auth-stage-actions';
  const back = document.createElement('button'); back.type = 'button'; back.className = 'btn btn-outline'; back.textContent = 'Back';
  const next = document.createElement('button'); next.type = 'button'; next.className = 'btn btn-white'; next.textContent = 'Continue';
  actions.append(back, next); form.insertBefore(actions, submit);
  let stage = 1;
  function valid() {
    for (const field of fields) {
      const input = field.querySelector('input,select');
      if (field.style.display !== 'none' && !input.checkValidity()) { input.reportValidity(); return false; }
    }
    return true;
  }
  function show(number) {
    stage = number;
    fields.forEach((field, index) => { field.style.display = (number === 1 ? stageOne : stageTwo).includes(names[index]) ? 'grid' : 'none'; });
    rules.style.display = number === 2 ? 'grid' : 'none';
    bar.children[0].classList.toggle('active', number === 1);
    bar.children[1].classList.toggle('active', number === 2);
    back.style.display = number === 2 ? 'block' : 'none';
    next.textContent = number === 1 ? 'Continue' : 'Create account';
    submit.style.display = 'none';
  }
  next.onclick = () => { if (!valid()) return; if (stage === 1) show(2); else form.submit(); };
  back.onclick = () => show(1);
  show(1);
})();
