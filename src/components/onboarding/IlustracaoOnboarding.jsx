// src/components/onboarding/IlustracaoOnboarding.jsx
//
// AS ILUSTRAÇÕES DA PRIMEIRA TELA
//
// Até 26/12/2026 os três apps abriam com EMOJI DO SISTEMA em 96px. Três
// problemas nisso, medidos na varredura daquele dia:
//
// 1. A cor não era nossa. O 🛵 do Entregador saía rosa-choque e o 🏪 do
//    Parceiro era uma lojinha com letreiro "24 H" — que ainda por cima
//    mente, porque loja nenhuma do Inksa abre 24 horas.
// 2. O desenho muda com o aparelho. O mesmo emoji é uma arte no iPhone,
//    outra no Android e outra no Windows: a primeira tela do app, que é
//    onde a marca se apresenta, era desenhada por terceiros.
// 3. Os três apps não pareciam da mesma casa.
//
// Aqui são formas geométricas simples, na paleta da marca, iguais nos três
// apps. `aria-hidden` porque o título ao lado já diz o que a tela conta —
// o leitor de tela não ganha nada lendo "ilustração de uma scooter".

const LARANJA = '#F97316';
const ESCURO = '#C2410C';
const CLARO = '#FFEDD5';
const FUNDO = '#FFF7ED';

function Moldura({ children }) {
  return (
    <svg viewBox="0 0 120 120" width="120" height="120" aria-hidden="true" focusable="false">
      <circle cx="60" cy="60" r="58" fill={FUNDO} />
      {children}
    </svg>
  );
}

/** Sacola de compras — "peça de tudo". */
export function Sacola() {
  return (
    <Moldura>
      <path d="M46 44v-6a14 14 0 0 1 28 0v6" fill="none" stroke={ESCURO} strokeWidth="5" strokeLinecap="round" />
      <path d="M34 44h52l-5 44a8 8 0 0 1-8 7H47a8 8 0 0 1-8-7Z" fill={LARANJA} />
      <circle cx="47" cy="60" r="3.5" fill={CLARO} />
      <circle cx="73" cy="60" r="3.5" fill={CLARO} />
    </Moldura>
  );
}

/** Scooter — a entrega a caminho. */
export function Scooter() {
  return (
    <Moldura>
      <path d="M36 72h30l12-26h9" fill="none" stroke={LARANJA} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M62 72l8-18h12l4 18" fill={CLARO} stroke={LARANJA} strokeWidth="4" strokeLinejoin="round" />
      <circle cx="40" cy="78" r="11" fill="none" stroke={ESCURO} strokeWidth="6" />
      <circle cx="84" cy="78" r="11" fill="none" stroke={ESCURO} strokeWidth="6" />
      <path d="M26 50h12" stroke={LARANJA} strokeWidth="5" strokeLinecap="round" />
      <path d="M24 60h16" stroke={CLARO} strokeWidth="5" strokeLinecap="round" />
    </Moldura>
  );
}

/** Cartão — as formas de pagar. */
export function Cartao() {
  return (
    <Moldura>
      <rect x="26" y="40" width="68" height="44" rx="7" fill={LARANJA} />
      <rect x="26" y="52" width="68" height="9" fill={ESCURO} />
      <rect x="35" y="68" width="22" height="6" rx="3" fill={CLARO} />
      <rect x="72" y="66" width="13" height="10" rx="2.5" fill={CLARO} />
    </Moldura>
  );
}

/** Loja com toldo — o parceiro. */
export function Loja() {
  return (
    <Moldura>
      <path d="M30 48h60l6 14H24Z" fill={LARANJA} />
      <path d="M44 48v14M60 48v14M76 48v14" stroke={FUNDO} strokeWidth="4" />
      <path d="M30 62h60v30a4 4 0 0 1-4 4H34a4 4 0 0 1-4-4Z" fill={CLARO} stroke={ESCURO} strokeWidth="4" strokeLinejoin="round" />
      <rect x="52" y="74" width="16" height="22" fill={LARANJA} />
    </Moldura>
  );
}

/** Barras subindo — os números da loja. */
export function Grafico() {
  return (
    <Moldura>
      <rect x="32" y="68" width="14" height="26" rx="3" fill={CLARO} />
      <rect x="53" y="56" width="14" height="38" rx="3" fill={LARANJA} />
      <rect x="74" y="42" width="14" height="52" rx="3" fill={ESCURO} />
      <path d="M30 44l14-10 12 8 18-16" fill="none" stroke={LARANJA} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </Moldura>
  );
}

/** Foguete — crescer. */
export function Foguete() {
  return (
    <Moldura>
      <path d="M60 26c12 10 18 24 18 38l-7 10H49l-7-10c0-14 6-28 18-38Z" fill={LARANJA} />
      <circle cx="60" cy="52" r="8" fill={FUNDO} />
      <path d="M42 62l-10 12 14-2Z" fill={ESCURO} />
      <path d="M78 62l10 12-14-2Z" fill={ESCURO} />
      <path d="M54 84c2 6 4 9 6 11 2-2 4-5 6-11Z" fill={CLARO} />
    </Moldura>
  );
}

/** Nota com cifrão — os ganhos do entregador. */
export function Dinheiro() {
  return (
    <Moldura>
      <rect x="24" y="42" width="72" height="42" rx="6" fill={LARANJA} />
      <circle cx="60" cy="63" r="13" fill={FUNDO} />
      <path d="M60 55v16M64 58h-6a3.5 3.5 0 0 0 0 7h4a3.5 3.5 0 0 1 0 7h-6" fill="none" stroke={ESCURO} strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="35" cy="63" r="4" fill={CLARO} />
      <circle cx="85" cy="63" r="4" fill={CLARO} />
    </Moldura>
  );
}

/** Troféu — o ranking. */
export function Trofeu() {
  return (
    <Moldura>
      <path d="M42 30h36v22a18 18 0 0 1-36 0Z" fill={LARANJA} />
      <path d="M42 36H32v6a12 12 0 0 0 10 11.8" fill="none" stroke={ESCURO} strokeWidth="4.5" strokeLinecap="round" />
      <path d="M78 36h10v6a12 12 0 0 1-10 11.8" fill="none" stroke={ESCURO} strokeWidth="4.5" strokeLinecap="round" />
      <path d="M54 70h12v10H54Z" fill={ESCURO} />
      <rect x="42" y="80" width="36" height="9" rx="4" fill={ESCURO} />
      <path d="M60 38l3 6 6 .8-4.5 4.3 1.2 6.2L60 52.4 54.3 55.3l1.2-6.2L51 44.8l6-.8Z" fill={CLARO} />
    </Moldura>
  );
}

export default { Sacola, Scooter, Cartao, Loja, Grafico, Foguete, Dinheiro, Trofeu };
