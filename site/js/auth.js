// Login com Supabase Auth (e-mail e senha).
// Precisa de supabaseUrl e supabaseAnonKey em js/config.js.
(function () {
  const C = window.BRAVOS || {};
  const ok = !!(C.supabaseUrl && C.supabaseAnonKey && window.supabase);
  const sb = ok ? window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true } }) : null;

  function traduz(e) {
    const m = (e && (e.message || e.error_description)) || String(e || '');
    if (/Invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos.';
    if (/Email not confirmed/i.test(m)) return 'Confirme seu e-mail pelo link que enviamos antes de entrar.';
    if (/already registered|already exists/i.test(m)) return 'Este e-mail já tem conta. Use a aba Entrar.';
    if (/Password should be at least/i.test(m)) return 'A senha precisa ter pelo menos 6 caracteres.';
    if (/rate limit|too many/i.test(m)) return 'Muitas tentativas. Espere um minuto e tente de novo.';
    if (/fetch|network/i.test(m)) return 'Sem conexão. Verifique sua internet.';
    return m || 'Algo deu errado. Tente de novo.';
  }

  window.Auth = {
    configurado: ok,
    async sessao() { if (!sb) return null; const { data } = await sb.auth.getSession(); return data.session; },
    async entrar(email, senha) { const { data, error } = await sb.auth.signInWithPassword({ email, password: senha }); if (error) throw new Error(traduz(error)); return data; },
    async criar(nome, email, senha) {
      const { data, error } = await sb.auth.signUp({ email, password: senha, options: { data: { nome }, emailRedirectTo: location.origin + '/checkout.html' } });
      if (error) throw new Error(traduz(error)); return data;
    },
    async esqueci(email) { const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/entrar.html' }); if (error) throw new Error(traduz(error)); },
    async sair() { if (sb) await sb.auth.signOut(); },
    aoRecuperar(cb) { if (sb) sb.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY') cb(); }); },
    async novaSenha(senha) { const { error } = await sb.auth.updateUser({ password: senha }); if (error) throw new Error(traduz(error)); },
    async exigir(destino) {
      const s = await this.sessao();
      if (!s) { location.replace('entrar.html?voltar=' + encodeURIComponent(destino || location.pathname.replace(/^\//, ''))); return null; }
      return s;
    }
  };
})();
