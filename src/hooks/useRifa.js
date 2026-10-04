// "Existe campanha de números agora, e quantos eu tenho?"
//
// Gêmeo do hook dos apps do Cliente e do Parceiro — muda só a rota. Quem
// decide se a campanha existe é o SERVIDOR: com ela desligada a resposta é
// `{ligada: false}` e some tudo, o item do menu e a tela.
//
// ⚠️ A campanha nasce desligada e só liga depois da autorização do sorteio.
// Então `ligada: false` é o estado NORMAL hoje, não erro nem falha de rede.
//
// ⚠️ ENTREGA PRÓPRIA DA LOJA NÃO GERA NÚMERO para o entregador — nela não
// houve entregador Inksa. A regra mora no servidor; este hook só mostra.
//
// Uma busca por sessão, guardada em memória do módulo. Importa mais aqui que
// nos outros apps: este fica o dia inteiro aberto no bolso, e repetir a busca
// a cada tela gastaria dado e bateria de quem está na rua.
import { useEffect, useState } from 'react';
import { DELIVERY_API_URL, createAuthHeaders } from '../services/api';

const VAZIO = { ligada: false, numeros: [], total: 0 };

let cache = null;
let voando = null;

export function limparCacheDaRifa() {
  cache = null;
  voando = null;
}

async function buscar() {
  if (cache) return cache;
  if (voando) return voando;
  voando = (async () => {
    try {
      const r = await fetch(`${DELIVERY_API_URL}/api/delivery/rifa`, {
        headers: createAuthHeaders(),
      });
      if (!r.ok) return VAZIO;
      const j = await r.json();
      cache = j?.data || VAZIO;
      return cache;
    } catch {
      // Sem sinal na rua é o normal aqui, não exceção. Trata como "não sei" e
      // esconde: errar pro lado de esconder é melhor que anunciar campanha
      // que pode não existir.
      return VAZIO;
    } finally {
      voando = null;
    }
  })();
  return voando;
}

export function useRifa() {
  const [dados, setDados] = useState(cache || VAZIO);
  const [carregando, setCarregando] = useState(!cache);

  useEffect(() => {
    let vivo = true;
    buscar().then((d) => {
      if (!vivo) return;
      setDados(d);
      setCarregando(false);
    });
    return () => { vivo = false; };
  }, []);

  return { ...dados, carregando };
}
