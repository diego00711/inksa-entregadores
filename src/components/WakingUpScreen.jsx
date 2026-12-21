import { useEffect, useRef, useState } from 'react';

// Endpoint leve do backend (só confirma que o processo web está de pé — sem DB).
const API = import.meta.env.VITE_API_URL || 'https://inksa-auth-flask-dev.onrender.com';
const MAX_WAIT_MS = 60000; // não prende o usuário para sempre

// Uma vez que o app ficou pronto NESTA sessão, a cortina nunca mais aparece —
// nem se o componente remontar. Sem isto, qualquer remontagem trazia de volta
// a tela branca da xícara POR CIMA de tudo (z-9999) — mesma família da "tela
// em branco" do chat no E2E do app do cliente.
const READY_FLAG = 'inksa_server_ready';

export default function WakingUpScreen({ onReady }) {
  // `ready` controla a própria visibilidade: o App renderiza este componente
  // de forma incondicional, então ele PRECISA sumir sozinho quando termina.
  const [ready, setReady] = useState(() => sessionStorage.getItem(READY_FLAG) === '1');
  const [slow, setSlow] = useState(false);
  const done = useRef(ready);

  // Guarda a versão mais recente de onReady sem colocá-la nas dependências
  // do efeito abaixo: se o componente pai passar uma função nova a cada
  // render (comum com callbacks inline), o efeito reiniciaria do zero toda
  // vez — reiniciando também o timer de 60s, fazendo a tela de "acordando
  // servidor" nunca sumir mesmo com o backend respondendo normalmente.
  const onReadyRef = useRef(onReady);
  useEffect(() => { onReadyRef.current = onReady; }, [onReady]);

  useEffect(() => {
    let alive = true;
    const start = Date.now();

    const finish = () => {
      // Esconder e liberar SEMPRE vem antes da guarda: se o ping de uma
      // montagem anterior (StrictMode) resolver tarde e marcar done, a
      // montagem viva ainda PRECISA se esconder — senão a cortina fica presa
      // pra sempre com o app rodando por baixo.
      if (alive) setReady(true); // esconde a tela
      onReadyRef.current();      // libera as rotas no App (idempotente)
      if (done.current) return;
      done.current = true;
      try { sessionStorage.setItem(READY_FLAG, '1'); } catch { /* modo privado */ }
    };

    // Ja estava pronto (flag da sessao): so libera as rotas, sem cortina.
    if (done.current) {
      onReadyRef.current();
      return () => { alive = false; };
    }

    // Rede de seguranca ABSOLUTA: a corrente de pings pode morrer (cleanup do
    // StrictMode, SW interceptando fetch) sem nunca chamar finish — e a
    // cortina ficava presa. Este timeout independe da corrente.
    const hardStop = setTimeout(finish, MAX_WAIT_MS);

    const ping = async () => {
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 4000);
        const r = await fetch(`${API}/healthz`, { signal: ctrl.signal, cache: 'no-store' });
        clearTimeout(t);
        if (r.ok) return finish();
      } catch {
        /* backend ainda acordando — tenta de novo */
      }
      if (!alive || done.current) return;
      const elapsed = Date.now() - start;
      if (elapsed > 4000) setSlow(true);
      if (elapsed > MAX_WAIT_MS) return finish();
      setTimeout(ping, 1500);
    };

    ping();
    return () => { alive = false; clearTimeout(hardStop); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // roda uma única vez — onReady é lido via ref (onReadyRef)

  if (ready) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-white">
      <div className="text-center max-w-xs px-6">
        {/* ⚠️ 21/12/2026 — AQUI TINHA UMA XÍCARA DE CAFÉ (☕) QUICANDO.
            Era a PRIMEIRA coisa que o entregador via ao abrir o app, e a única
            tela do produto sem nada da marca. Num app de moto, café diz
            "senta e espera" — o oposto do momento: ele abre o app justamente
            pra começar a rodar.
            A marca colorida (e não a branca) porque o fundo aqui é branco;
            a branca é a da barra laranja. Ver [[inksa-marca-cor-e-logo]].
            `animate-pulse` no lugar de `animate-bounce`: espera calma, não
            agitação — a barra embaixo já mostra que algo acontece. */}
        <img
          src="/inksa-marca.png"
          alt="Inksa"
          className="h-16 w-auto mx-auto mb-5 animate-pulse select-none"
        />
        <h2 className="text-xl font-semibold text-gray-800 mb-2">Carregando...</h2>
        <p className="text-gray-500 text-sm mb-6">
          {slow ? 'Iniciando o servidor, só um instante...' : 'Só um momento.'}
        </p>
        <div className="w-full bg-gray-100 rounded-full h-1.5 overflow-hidden">
          <div className="h-1.5 bg-orange-500 rounded-full waking-bar" />
        </div>
      </div>
      <style>{`
        .waking-bar { animation: waking 1.5s ease-in-out infinite; width: 40%; }
        @keyframes waking { 0% { transform: translateX(-150%); } 100% { transform: translateX(350%); } }
      `}</style>
    </div>
  );
}
