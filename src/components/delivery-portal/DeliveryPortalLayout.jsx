import React, { useState, useEffect } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { DELIVERY_API_URL, createAuthHeaders } from '../../services/api.js';
import apiFetch from '../../services/apiClient.js';
// ⚠️ Import na MESMA edição em que o uso entrou. Duas telas brancas deste
// projeto (o ícone Lightbulb e a PrecificacaoPage) nasceram de um símbolo
// usado sem importar: o build passa, o deploy passa, e o app morre em
// produção com "não está definido".
import { tempoInicial, buscarTempo } from '../../utils/tempoInatividade.js';
import {
  Home,
  Package,
  DollarSign,
  Star,
  Trophy,
  Medal,
  User,
  LogOut,
  Menu,
  X,
  Wifi,
  WifiOff,
  Loader2,
  LifeBuoy,
  Banknote,
  // ⚠️ Lightbulb entrou na lista de navegacao em 05/09/2026 SEM entrar aqui. O
  // build passou, o deploy passou, e o app morria com "Lightbulb is not
  // defined" — tela branca em TODA tela logada, porque este layout envolve
  // todas. Icone novo na navegacao entra nesta lista NO MESMO COMMIT.
  Lightbulb,
  // Campanha de números — entrou junto com o item do menu, seguindo a regra
  // escrita logo acima.
  Gift,
} from 'lucide-react';
import { useProfile } from '../../context/DeliveryProfileContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
// ⚠️ Import na MESMA edição do uso — a mesma regra do bloco de ícones acima.
import { useRifa } from '../../hooks/useRifa.js';
import { haptics } from '../../lib/haptics.js';
import authService from '../../services/authService.js';
import { useNewOrderAlarm } from '../../hooks/useNewOrderAlarm.js';
import { useChatAlarm, ChatAlarmContext } from '../../hooks/useChatAlarm.js';
import { useIdleLogout } from '../../hooks/useIdleLogout.js';
import { ligarTurno, desligarTurno } from '../../services/turnoNativo.js';
import { ChatModal } from '../ChatModal.jsx';
import AvisoAtualizarApp from '../AvisoAtualizarApp.jsx';

// O padrão de 1h mudou de casa: agora é PADRAO_MS em utils/tempoInatividade.js,
// junto da busca que o consome. Duas cópias do mesmo número em arquivos
// diferentes é como um deles envelhece sozinho.

// Intenção do entregador: ele QUER estar online? Só o botão escreve aqui, e o
// logout apaga. É diferente de `is_available` do servidor, que é o estado —
// e que o servidor derruba sozinho quando o app passa tempo demais sem dar
// sinal de vida (celular bloqueado no bolso congela os temporizadores do JS).
//
// Sem esta memória o entregador abria o app e se descobria OFFLINE sem ter
// desligado nada. Com ela, o app percebe a divergência e volta pra online.
const QUER_ONLINE_KEY = 'inksa.entregador.quer_online';

function querEstarOnline() {
  try { return localStorage.getItem(QUER_ONLINE_KEY) === 'true'; } catch { return false; }
}
function anotarQuerOnline(valor) {
  try { localStorage.setItem(QUER_ONLINE_KEY, valor ? 'true' : 'false'); } catch {}
}

// Navegação principal (aparece na sidebar e na barra inferior)
const NAVIGATION = [
  { name: 'Início', href: '/delivery/dashboard', icon: Home, primary: true },
  { name: 'Entregas', href: '/delivery/entregas', icon: Package, primary: true },
  { name: 'Ganhos', href: '/delivery/ganhos', icon: DollarSign, primary: true },
  { name: 'Avaliações', href: '/delivery/avaliacoes', icon: Star, primary: false },
  { name: 'Clube Inksa', href: '/delivery/clube', icon: Trophy, primary: false },
  // "Pagamento em Dinheiro" não cabia numa linha da gaveta e quebrava; o título
  // completo continua no topo da própria página. Rótulo de menu aqui é de uma
  // ou duas palavras — Início, Entregas, Ganhos, Suporte, Sugestões.
  { name: 'Dinheiro', href: '/delivery/pagamento-dinheiro', icon: Banknote, primary: false },
  { name: 'Suporte', href: '/delivery/suporte', icon: LifeBuoy, primary: false },
  // Porta separada da do suporte de proposito: quem tem uma ideia nao se
  // ve "abrindo um chamado". Mesmo destino, convite diferente.
  { name: 'Sugestões', href: '/delivery/suporte?sugestao=1', icon: Lightbulb, primary: false },
  { name: 'Meu Perfil', href: '/delivery/meu-perfil', icon: User, primary: true },
];

// Tabs da barra inferior no mobile (somente os principais)
const BOTTOM_TABS = NAVIGATION.filter((n) => n.primary);

// O item da campanha NÃO entra no NAVIGATION acima porque depende de uma
// resposta do servidor, e NAVIGATION é constante de módulo. Entra na gaveta
// (primary: false): a barra de baixo é para o que o entregador usa na rua, e
// uma campanha não disputa espaço com Início, Entregas e Ganhos.
const ITEM_RIFA = {
  name: 'Meus números', href: '/delivery/numeros', icon: Gift, primary: false,
};

export default function DeliveryPortalLayout() {
  const location = useLocation();
  const addToast = useToast();
  const { profile, loading, updateProfile } = useProfile();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [savingStatus, setSavingStatus] = useState(false);

  // Campanha de números: o item só existe quando há campanha valendo, e quem
  // decide é o servidor. Entra antes de "Meu Perfil", que fecha a lista.
  const { ligada: rifaLigada } = useRifa();
  const navegacao = rifaLigada
    ? [...NAVIGATION.slice(0, -1), ITEM_RIFA, NAVIGATION[NAVIGATION.length - 1]]
    : NAVIGATION;

  const fullName =
    `${profile?.first_name || ''} ${profile?.last_name || ''}`.trim() || 'Entregador';
  const avatarUrl = profile?.avatar_url || null;
  const isOnline = !!profile?.is_available;

  // Alarme de novo pedido em qualquer tela enquanto online (não só no Início)
  useNewOrderAlarm(isOnline);

  // Aviso de mensagem do cliente — fonte ÚNICA (compartilhada via
  // ChatAlarmContext). O SOM + toast tocam em qualquer tela (pra não perder
  // mensagem), mas o chat só se abre pelo botão "Chat com cliente" do card da
  // entrega ativa (aba Entregas) — não tem mais FAB flutuante na Início. O
  // ChatModal vive aqui no layout e abre via chat.setOpen.
  const chat = useChatAlarm();

  // Logoff automático por inatividade — tempo CONFIGURÁVEL no admin
  // (platform_settings.idle_logout_minutes; 0 = desligado). authService.logout()
  // marca is_available=false antes de sair.
  //
  // A busca (com repetição e memória do último valor) mora em
  // utils/tempoInatividade.js — ver lá por que ela deixou de ser um
  // `.catch(() => {})` solto aqui.
  const [idleMs, setIdleMs] = useState(tempoInicial);
  useEffect(() => {
    let alive = true;
    buscarTempo(DELIVERY_API_URL).then((ms) => {
      if (alive && ms !== null) setIdleMs(ms);
    });
    return () => { alive = false; };
  }, []);
  useIdleLogout({
    timeoutMs: idleMs,
    enabled: idleMs > 0,
    onIdle: () => {
      try { addToast('Sessão encerrada por inatividade.', 'info'); } catch {}
      authService.logout();
    },
  });

  // Heartbeat: prova de vida a cada 2 min ENQUANTO ONLINE. Sem isso,
  // `is_available` era pegajosa — só voltava a false pelo botão de sair ou
  // pelo timer de inatividade acima, que morre junto com o app. Havia
  // entregador marcado como online havia 25 horas, e o motor de despacho
  // gastava oferta de pedido com quem tinha ido embora.
  //
  // Manda o GPS junto: o mesmo ping que prova que ele está vivo alimenta
  // current_lat/lng, que é o que o despacho usa pra achar quem está perto.
  // O servidor devolve o is_available dele — se o job já tiver desligado,
  // o botão do app se corrige sozinho no ping seguinte.
  // updateProfile por ref: se o contexto recriar a função a cada render, tê-la
  // nas deps faria o efeito remontar sem parar — o intervalo seria descartado e
  // recriado, disparando um ping a cada render em vez de a cada 2 min.
  const updateProfileRef = React.useRef(updateProfile);
  useEffect(() => { updateProfileRef.current = updateProfile; }, [updateProfile]);

  // Serviço de turno do Android, espelhando o botão. O JS acima continua
  // batendo enquanto o app está acordado: os dois juntos não incomodam ninguém
  // (o heartbeat só carimba a hora), e o do JS é o único que existe no
  // navegador e no iPhone.
  //
  // Ligar aqui, e não dentro do toggleOnline, cobre também quem abre o app já
  // online — celular reiniciado, app fechado à força, APK recém-instalado.
  useEffect(() => {
    if (loading || !profile) return;
    if (isOnline) { ligarTurno(); } else { desligarTurno(); }
  }, [isOnline, loading, profile]);

  // Religa o entregador que o job desligou enquanto o app dormia.
  const religar = React.useCallback(async () => {
    try {
      await updateProfileRef.current?.({ is_available: true });
      try { addToast('Você voltou pra ONLINE 🟢', 'info'); } catch {}
    } catch {
      // Não conseguiu religar: aceita o offline, senão o botão mente e ele
      // fica esperando pedido que não vem.
      try { await updateProfileRef.current?.({ is_available: false }); } catch {}
    }
  }, [addToast]);

  // App que foi FECHADO e reaberto entra aqui: o perfil já chega do servidor
  // com is_available=false, então o efeito do heartbeat abaixo nem roda (ele
  // só vive enquanto online) e ninguém perceberia a divergência. Uma vez, na
  // montagem, basta — de lá em diante o heartbeat cuida.
  const jaConferiu = React.useRef(false);
  useEffect(() => {
    if (jaConferiu.current || loading || !profile) return;
    jaConferiu.current = true;
    if (!isOnline && querEstarOnline()) religar();
  }, [loading, profile, isOnline, religar]);

  useEffect(() => {
    if (!isOnline) return undefined;

    const enviar = (latitude, longitude) => {
      apiFetch(`${DELIVERY_API_URL}/api/delivery/heartbeat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...createAuthHeaders() },
        body: JSON.stringify(latitude != null ? { latitude, longitude } : {}),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          const server = d?.data?.is_available;
          if (typeof server !== 'boolean' || server === isOnline) return;

          // Servidor diz que ele está OFFLINE e ele não desligou na mão: foi o
          // job de inatividade. O app estava dormindo, não o entregador — ele
          // está aqui agora, com a tela aberta. Volta pra online em vez de
          // aceitar o desligamento em silêncio.
          //
          // A intenção é a fonte da verdade porque só o BOTÃO a escreve. Quem
          // se desligou de propósito tem 'false' guardado e não é religado por
          // abrir o app pra ver os ganhos.
          if (server === false && querEstarOnline()) {
            religar();
            return;
          }

          updateProfileRef.current?.({ is_available: server });
        })
        .catch(() => {});
    };

    // No APK o `navigator.geolocation` puro não dispara o pedido de permissão
    // nativa — o WebView do Capacitor devolve erro em silêncio e o GPS nunca
    // chega. Tem que passar pelo plugin, que é quem abre o diálogo do Android.
    // No navegador o import falha e cai no caminho de sempre.
    const pegarCoords = async () => {
      try {
        const { Geolocation } = await import('@capacitor/geolocation');
        try { await Geolocation.requestPermissions(); } catch { /* web ignora */ }
        const p = await Geolocation.getCurrentPosition({
          enableHighAccuracy: false, timeout: 8000, maximumAge: 60000,
        });
        return [p.coords.latitude, p.coords.longitude];
      } catch {
        if (!navigator.geolocation) return [null, null];
        return new Promise((resolve) => {
          navigator.geolocation.getCurrentPosition(
            (pos) => resolve([pos.coords.latitude, pos.coords.longitude]),
            () => resolve([null, null]),
            { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 },
          );
        });
      }
    };

    // GPS é um bônus: se negar a permissão ou demorar, bate sem coordenada —
    // o que importa é não perder o sinal de vida.
    const ping = () => { pegarCoords().then(([la, ln]) => enviar(la, ln)); };

    ping();
    const id = setInterval(ping, 2 * 60 * 1000);
    // Voltou pro app depois de um tempo em segundo plano: bate na hora, em vez
    // de esperar o próximo ciclo e correr o risco de já ter sido desligado.
    const onVisible = () => { if (document.visibilityState === 'visible') ping(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [isOnline]);

  const closeSidebar = () => setSidebarOpen(false);

  const handleLogout = () => {
    // authService.logout() marca is_available=false no servidor antes de
    // sair -- sem isso, quem estava online continuava aparecendo
    // disponível pra receber entregas mesmo deslogado.
    authService.logout();
  };

  const toggleOnline = async () => {
    if (savingStatus || loading) return;
    const next = !isOnline;
    haptics.tap();
    setSavingStatus(true);
    try {
      await updateProfile({ is_available: next });
      // ESTE é o único lugar que escreve a intenção: desligar aqui significa
      // "quero ficar offline" e o app não religa sozinho depois.
      anotarQuerOnline(next);
      haptics.success();
      addToast(`Você está ${next ? 'ONLINE 🟢' : 'OFFLINE 🔴'}!`, 'success');
    } catch {
      haptics.error();
      addToast('Não foi possível atualizar seu status.', 'error');
    } finally {
      setSavingStatus(false);
    }
  };

  const isActive = (href) => location.pathname.startsWith(href);

  const renderAvatar = (size = 'h-11 w-11') => {
    const initials =
      fullName.split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2) || 'EN';
    return (
      <div className="relative shrink-0">
        {avatarUrl ? (
          <div className={`${size} rounded-full overflow-hidden ring-2 ring-orange-400 bg-gray-700`}>
            <img
              src={avatarUrl}
              alt="Avatar"
              className="w-full h-full object-cover"
              onError={(e) => { e.target.style.display = 'none'; }}
            />
          </div>
        ) : (
          <div className={`${size} rounded-full ring-2 ring-orange-400 bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center`}>
            <span className="text-white font-bold text-sm">{initials}</span>
          </div>
        )}
        <span
          className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-gray-900 ${
            isOnline ? 'bg-green-400 animate-pulse' : 'bg-gray-400'
          }`}
        />
      </div>
    );
  };

  // ── Toggle ONLINE/OFFLINE reaproveitado (sidebar + drawer) ──────────────────
  const OnlineToggle = () => (
    <button
      onClick={toggleOnline}
      disabled={savingStatus || loading}
      className={`w-full flex items-center justify-between gap-2 px-4 py-3 rounded-xl font-bold text-sm transition-all duration-300 shadow-lg disabled:opacity-70 ${
        isOnline
          ? 'bg-gradient-to-r from-green-500 to-emerald-600 text-white'
          : 'bg-gradient-to-r from-gray-700 to-gray-800 text-gray-200'
      }`}
    >
      <span className="flex items-center gap-2">
        <span className={`w-2.5 h-2.5 rounded-full bg-white ${isOnline ? 'animate-pulse' : 'opacity-50'}`} />
        {isOnline ? 'ONLINE' : 'OFFLINE'}
      </span>
      {savingStatus ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : isOnline ? (
        <Wifi className="h-4 w-4" />
      ) : (
        <WifiOff className="h-4 w-4" />
      )}
    </button>
  );

  // ── Conteúdo da sidebar (compartilhado entre desktop e drawer mobile) ───────
  const SidebarBody = () => (
    <div className="flex flex-col h-full">
      {/* Marca */}
      <div
        className="flex items-center justify-between px-4 pb-4 border-b border-white/10 shrink-0"
        style={{ paddingTop: 'calc(1.25rem + env(safe-area-inset-top))' }}
      >
        <Link to="/delivery/dashboard" onClick={closeSidebar} className="flex items-center gap-2.5 min-w-0">
          <img src="/inksa-marca.png" alt="Inksa" className="h-9 w-auto" />
          <div className="min-w-0">
            <p className="font-extrabold text-white leading-tight truncate">Inksa</p>
            <p className="text-[11px] uppercase tracking-wider text-orange-400 font-semibold leading-tight">
              Entregadores
            </p>
          </div>
        </Link>
        <button onClick={closeSidebar} className="lg:hidden p-1.5 rounded-lg hover:bg-white/10 text-white">
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Perfil + status */}
      <div className="px-4 py-4 border-b border-white/10 space-y-3">
        <div className="flex items-center gap-3">
          {renderAvatar()}
          <div className="min-w-0">
            <p className="font-semibold text-white truncate">{loading ? 'Carregando...' : fullName}</p>
            <p className={`text-xs font-medium ${isOnline ? 'text-green-400' : 'text-gray-400'}`}>
              {isOnline ? 'Disponível para entregas' : 'Indisponível'}
            </p>
          </div>
        </div>
        <OnlineToggle />
      </div>

      {/* Navegação — min-h-0 é essencial: sem isso, um flex item com
          overflow-y-auto não encolhe de verdade e o conteúdo empurra o
          botão "Sair" pra fora da tela em vez de a lista rolar.

          No mobile, os itens que já estão na barra inferior (primary) ficam
          ocultos aqui pra não duplicar o menu (barra de baixo = principais,
          drawer = só os extras). No desktop (sem barra inferior) mostra tudo. */}
      <nav className="flex-1 min-h-0 p-3 space-y-1 overflow-y-auto">
        {navegacao.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.name}
              to={item.href}
              onClick={closeSidebar}
              aria-current={active ? 'page' : undefined}
              /* ⚠️ GRID, NÃO FLEX — e é de propósito.
                 O App.css tem, dentro de @media (max-width: 1023px), um
                 `.flex { flex-wrap: wrap !important }` que pega TODO elemento
                 com a classe `flex` do Tailwind (são 377 no app). Aqui isso
                 jogava o rótulo comprido pra linha de baixo, começando na
                 margem esquerda, embaixo do ícone em vez de ao lado dele — foi
                 o que o Diego viu em "Pagamento em Dinheiro" (09/09/2026).
                 Sem a classe `flex`, a regra não alcança. E como bônus: se um
                 rótulo crescer, ele quebra DENTRO da própria coluna, alinhado,
                 em vez de escorregar pra debaixo do ícone. */
              className={`${item.primary ? 'hidden lg:grid' : 'grid'} grid-cols-[auto_1fr] items-center gap-3 px-3 py-2.5 rounded-xl font-medium transition-all min-h-[44px] ${
                active
                  ? 'bg-gradient-to-r from-orange-500 to-orange-600 text-white shadow-lg shadow-orange-900/30'
                  : 'text-gray-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span>{item.name}</span>
            </Link>
          );
        })}
      </nav>

      {/* Sair */}
      <div
        className="p-3 border-t border-white/10 shrink-0"
        style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom))' }}
      >
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-gray-300 hover:bg-red-600 hover:text-white transition-colors min-h-[44px]"
        >
          <LogOut className="w-5 h-5 shrink-0" />
          <span className="font-medium">Sair</span>
        </button>
      </div>
    </div>
  );

  return (
    <ChatAlarmContext.Provider value={chat}>
    <div className="min-h-screen bg-gray-50 flex">
      {/* Overlay mobile */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 lg:hidden" onClick={closeSidebar} />
      )}

      {/* Sidebar — sem h-screen (100vh pode ser maior que a área visível de
          verdade no WebView Android, empurrando o "Sair" pra fora); com
          inset-y-0 + fixed, a altura já se ajusta sozinha à área visível. */}
      <aside
        className={`fixed lg:sticky lg:top-0 inset-y-0 left-0 z-50 w-64 min-w-[16rem]
          bg-gradient-to-b from-gray-900 to-gray-950 transform transition-transform duration-300 ease-in-out
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}
      >
        <SidebarBody />
      </aside>

      {/* Conteúdo */}
      <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
        {/* Header mobile com a marca */}
        <header
          className="lg:hidden sticky top-0 z-30 bg-gradient-to-r from-orange-500 to-orange-600 text-white shadow-md"
          style={{ paddingTop: 'env(safe-area-inset-top)' }}
        >
          <div className="flex items-center justify-between px-3 py-2.5">
            <button
              onClick={() => setSidebarOpen(true)}
              className="p-2 rounded-lg hover:bg-white/15 min-h-[44px] min-w-[44px] flex items-center justify-center"
              aria-label="Abrir menu"
            >
              <Menu className="w-7 h-7" />
            </button>
            <div className="flex items-center gap-2">
              {/* ⚠️ VERSÃO BRANCA AQUI, não a laranja. Este cabeçalho é
                  `from-orange-500 to-orange-600` — marca laranja sobre barra
                  laranja não se lê, e era o que estava no ar (o Diego marcou no
                  print em 10/09/2026). Mesma silhueta, tinta branca.
                  Em fundo claro, a laranja continua sendo a certa. */}
              <img src="/inksa-marca-branca.png" alt="Inksa" className="h-7 w-auto" />
              <span className="font-bold text-sm">Inksa Entregadores</span>
            </div>
            {/* Pill de status rápido */}
            <button
              onClick={toggleOnline}
              disabled={savingStatus || loading}
              className={`flex items-center gap-1.5 px-2.5 h-9 rounded-full text-xs font-bold transition-colors disabled:opacity-70 ${
                isOnline ? 'bg-green-500/90 text-white' : 'bg-black/20 text-white'
              }`}
            >
              {savingStatus ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <span className={`w-2 h-2 rounded-full bg-white ${isOnline ? 'animate-pulse' : 'opacity-60'}`} />
              )}
              {isOnline ? 'ON' : 'OFF'}
            </button>
          </div>
        </header>

        {/* Página */}
        {/* pb no mobile reserva a zona do BottomNav (56px) + FAB de chat (56px
            flutuando 1rem acima do nav, z-50) + folga. Sem isso, o último botão
            de QUALQUER tela ficava por baixo do FAB e o toque não pegava — foi
            o "Aceitar" e o código de retirada no E2E. 9rem = 144px > 128px da
            zona ocupada. */}
        {/* ⚠️ SEM style inline aqui (removido em 10/09/2026). Havia um
            `paddingBottom: calc(5rem + safe)` que contradizia a classe acima
            (9rem) e vencia dela — e o app.css ainda forçava os mesmos 5rem com
            !important por cima dos dois. Resultado medido: 80px valendo, contra
            os 144px que o comentário aqui em cima explica serem necessários. A
            barra de baixo seguia cobrindo o fim da página. Uma definição só. */}
        <main className="flex-1 overflow-x-hidden pb-[calc(env(safe-area-inset-bottom)+9rem)] lg:pb-0">
          {/* Mora no layout, e não na tela de Início, porque ele também é o
              placar que diz quando a chave do som pode virar: precisa rodar em
              toda abertura do app, entre por qual tela for. Some sozinho em
              quem já está no APK novo. */}
          <AvisoAtualizarApp />
          <Outlet />
        </main>
      </div>

      {/* Barra de navegação inferior (mobile) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-gray-200 shadow-[0_-2px_10px_rgba(0,0,0,0.06)] pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-4">
          {BOTTOM_TABS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.name}
                to={item.href}
                aria-current={active ? 'page' : undefined}
                aria-label={item.name}
                className={`relative flex flex-col items-center justify-center gap-0.5 py-2 min-h-[56px] transition-colors ${
                  active ? 'text-orange-600' : 'text-gray-400'
                }`}
              >
                {active && (
                  <span className="absolute top-0 left-1/2 -translate-x-1/2 h-0.5 w-8 rounded-full bg-orange-500" />
                )}
                <Icon className={`w-5 h-5 ${active ? 'scale-110' : ''} transition-transform`} />
                <span className="text-[10px] font-semibold">{item.name}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* ChatModal global — vive aqui no layout e abre pelo botão "Chat com
          cliente" do card (aba Entregas) via chat.setOpen. Sem FAB flutuante. */}
      <ChatModal
        orderId={chat.orderId}
        isOpen={chat.open && !!chat.orderId}
        onClose={() => chat.setOpen(false)}
        senderType="delivery"
      />
    </div>
    </ChatAlarmContext.Provider>
  );
}
