// src/components/DeliveryDetailModal.jsx
import React, { useState } from 'react';
import {
  X, MapPin, Package, DollarSign, Clock,
  CheckCircle, Loader2, MessageCircle, XCircle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
// `declineDelivery` existia em orderService desde sempre e NUNCA foi chamada —
// código morto que passou no build e no lint por meses. Agora tem botão.
import { acceptDelivery, declineDelivery } from '../services/orderService';
import { rotuloDeStatus as rotuloDoStatus } from '../utils/rotuloDeStatus';
import { useToast } from '../context/ToastContext';
import { ChatModal } from './ChatModal';
import { brl } from '../utils/dinheiro';

// helpers
const toNumber = (v) => (typeof v === 'number' ? v : typeof v === 'string' ? parseFloat(v) || 0 : 0);

// Normaliza a lista de itens vinda em formatos variados (igual o restaurante):
// array puro, string JSON, ou objeto aninhado { items: [...] }. Sem isto, o
// pedido gravado como objeto aninhado mostrava "Nenhum item encontrado".
const parseItems = (raw) => {
  let items = raw;
  if (!items) return [];
  if (typeof items === 'string') {
    try { items = JSON.parse(items); } catch { return []; }
  }
  if (items && !Array.isArray(items) && Array.isArray(items.items)) {
    items = items.items;
  }
  return Array.isArray(items) ? items : [];
};

// Nome/quantidade/preço unitário tolerantes ao esquema (o app cliente grava
// title/unit_price; outros caminhos usam name/price/product_name).
const itemName = (it) => it.title || it.name || it.product_name || 'Item';
const itemQty = (it) => Number(it.quantity ?? it.qty ?? 1) || 1;
const itemUnit = (it) => toNumber(it.unit_price ?? it.price ?? it.preco ?? 0);
const isDeliveryFeeItem = (it) => /taxa de entrega/i.test(itemName(it));

// Navegação vem de utils/navegacao.js — MESMA implementação que o card da
// entrega usa. Havia uma cópia aqui dentro, e o efeito colateral foi que o
// card (onde o entregador realmente fica) não tinha navegação nenhuma.
/** Status em português. Sem isto a tela mostra o código do banco, em inglês. */

const parseAddress = (address) => {
  if (!address) return 'Endereço não disponível';
  if (typeof address === 'string') {
    try {
      const a = JSON.parse(address);
      return `${a.street || ''}, ${a.number || ''}, ${a.neighborhood || ''}, ${a.city || ''}`
        .replace(/,\s*,/g, ',').trim();
    } catch { return address; }
  }
  if (typeof address === 'object') {
    return `${address.street || ''}, ${address.number || ''}, ${address.neighborhood || ''}, ${address.city || ''}`
      .replace(/,\s*,/g, ',').trim();
  }
  return 'Endereço não disponível';
};

export function DeliveryDetailModal({
  order,
  onClose,
  isLoading,
  onUpdateStatus,
  isAvailable = false,
  onDecline
}) {
  const addToast = useToast();
  const [accepting, setAccepting] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [accepted, setAccepted] = useState(false);         // vira "Pedido aceito" + fecha sozinho
  const [chatOpen, setChatOpen] = useState(false);
  const [chatUnread, setChatUnread] = useState(0);

  if (!order) return null;

  const items = parseItems(order.items ?? order.itens).filter((it) => !isDeliveryFeeItem(it));
  const deliveryAddress = parseAddress(order.delivery_address);
  const restaurantAddress = order.restaurant_address || 'Endereço do restaurante não disponível';


  const subtotal = toNumber(order.total_amount_items ?? (order.total_amount - order.delivery_fee));
  const deliveryFee = toNumber(order.delivery_fee);
  const total = toNumber(order.total_amount);
  // O que o ENTREGADOR de fato recebe (frete menos a taxa da plataforma). A
  // "Taxa de Entrega" acima é a linha do pedido do cliente (subtotal+frete=total);
  // esta é a que o entregador ganha, pra não confundir o frete cheio com o ganho.
  // Mesma regra do cartao: numa OFERTA vale o `ganho_estimado`, que ja conta a
  // distancia ate a loja e o reforco por recusa. Fora da oferta ele nao vem, e
  // cai no valor gravado.
  const _oferta = toNumber(order.ganho_estimado);
  const _net = _oferta > 0 ? _oferta : toNumber(order.valor_repassado_entregador);
  const earn = _net > 0 ? _net : deliveryFee;

  // aceitar e já buscar o código
  const handleAcceptOrder = async () => {
    if (accepting || accepted) return;   // trava duplo clique
    try {
      setAccepting(true);
      await acceptDelivery(order.id);
      setAccepted(true);                 // botão vira "Pedido aceito"
      addToast('Pedido aceito com sucesso! 🎉', 'success');
      onUpdateStatus?.(order.id, 'accepted_by_delivery');
      // Fecha sozinho — o código de retirada já aparece no card da entrega
      // ativa (tela Entregas), não precisa segurar o modal aberto.
      setTimeout(() => onClose?.(), 1200);
    } catch (error) {
      console.error('Erro ao aceitar pedido:', error);
      addToast('Erro ao aceitar pedido. Tente novamente.', 'error');
    } finally {
      setAccepting(false);
    }
  };

  // RECUSAR A OFERTA.
  //
  // Sem este botão, quem não ia fazer a entrega só tinha um jeito de dizer
  // não: deixar os 60 segundos correrem. O pedido ficava parado esperando
  // alguém que já tinha decidido não ir, e o cliente pagava essa espera.
  //
  // ⚠️ TEM PREÇO, E O PREÇO É DITO ANTES. Recusar coloca o entregador em
  // cooldown (hoje 5 min sem receber ofertas). Esconder isso faria ele tocar
  // por engano e sentir uma punição que ninguém explicou — por isso a
  // confirmação diz o número, e o número vem do servidor, não daqui: quem
  // manda é `dispatch_decline_cooldown_min` no admin, e um valor cravado na
  // tela viraria mentira no dia em que ele mudasse.
  const handleDeclineOrder = async () => {
    if (declining || accepting || accepted) return;
    if (!window.confirm(
      'Recusar esta entrega?\n\n' +
      'Ela vai para o próximo entregador e você fica alguns minutos sem receber novas ofertas.'
    )) return;
    try {
      setDeclining(true);
      const r = await declineDelivery(order.id);
      // A mensagem do servidor traz o tempo real do cooldown.
      addToast(r?.message || 'Oferta recusada.', 'info');
      onDecline?.(order.id);
      onClose?.();
    } catch (error) {
      console.error('Erro ao recusar oferta:', error);
      addToast('Não consegui recusar agora. Tente de novo.', 'error');
    } finally {
      setDeclining(false);
    }
  };



  const canChat = ['accepted_by_delivery', 'delivering', 'picked_up', 'on_the_way'].includes(
    order.status || ''
  );

  return (
    <>
      <div className="fixed inset-0 bg-black/60 z-50 backdrop-blur-sm" onClick={onClose} />
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
        <div className="bg-white rounded-t-lg sm:rounded-lg shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto mx-0 sm:mx-4"
             onClick={(e) => e.stopPropagation()}>

          <div className="sticky top-0 bg-white border-b border-gray-200 p-4 sm:p-6 flex items-center justify-between">
            <h2 className="text-lg sm:text-xl font-bold flex items-center gap-2">
              <Package className="h-5 w-5 text-orange-500" />
              Detalhes do Pedido
            </h2>
            <button onClick={onClose} className="rounded-full p-2 hover:bg-gray-100 transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center">
              <X className="h-5 w-5" />
            </button>
          </div>

          {isLoading ? (
            <div className="flex justify-center items-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
            </div>
          ) : (
            <div className="p-4 sm:p-6 space-y-4 sm:space-y-6">
              {/* ITEM PARA MAIORES DE 18 — primeiro bloco do modal, acima até do
                  código de retirada. Vender álcool a menor é crime (ECA, art.
                  243) e quem está na porta é o entregador: se esta instrução
                  ficar no meio da tela, ele rola por cima dela.
                  A marca vem congelada do pedido (orders.age_restricted), lida
                  do catálogo no fechamento — não do que o app do cliente mandou. */}
              {order.age_restricted && (
                <div className="p-4 rounded-lg border-2 border-red-400 bg-red-50">
                  <p className="text-sm font-bold text-red-800 uppercase tracking-wide">
                    Confira documento com foto
                  </p>
                  <p className="text-sm text-red-900 mt-1">
                    Este pedido tem item <strong>proibido para menores de 18 anos</strong>.
                    Se quem receber for menor de idade, ou recusar apresentar documento,
                    <strong> não entregue</strong> — registre uma ocorrência.
                  </p>
                </div>
              )}

              {/* ⚠️ O BLOCO DO CÓDIGO SAIU DAQUI (20/09/2026). Quem tem o
                  código agora é o parceiro: ele mostra na tela dele e o
                  entregador digita no app, no botão "Retirada" da entrega
                  ativa. Um código que o entregador já tem não prova que ele
                  chegou na loja — e provar isso era a única função dele. */}

              {/* info entrega */}
              <div>
                <h3 className="font-semibold text-lg mb-3 flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-orange-500" />
                  Informações da Entrega
                </h3>
                <div className="space-y-3 bg-gray-50 p-4 rounded-lg">
                  {order.status && (
                    <div>
                      <p className="text-sm text-gray-600 font-medium">Status:</p>
                      {/* Estava `{order.status}` cru: o entregador lia
                          "accepted_by_delivery" na tela de detalhes. */}
                      <p className="text-gray-800">{rotuloDoStatus(order.status)}</p>
                    </div>
                  )}
                  <div>
                    <p className="text-sm text-gray-600 font-medium flex items-center gap-1">
                      <MapPin className="h-4 w-4 text-orange-500" />
                      Endereço de Coleta:
                    </p>
                    <p className="text-gray-800">{restaurantAddress}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600 font-medium flex items-center gap-1">
                      <MapPin className="h-4 w-4 text-green-500" />
                      Endereço de Entrega:
                    </p>
                    <p className="text-gray-800">{deliveryAddress}</p>
                  </div>
                </div>
              </div>

              {/* itens */}
              <div>
                <h3 className="font-semibold text-lg mb-3 flex items-center gap-2">
                  <Package className="h-5 w-5 text-orange-500" />
                  Itens do Pedido
                </h3>
                {items.length > 0 ? (
                  <div className="space-y-2">
                    {items.map((it, i) => (
                      <div key={i} className="flex justify-between items-center bg-gray-50 p-3 rounded-lg">
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-gray-800 break-words">{itemName(it)}</p>
                          <p className="text-sm text-gray-600">Qtd: {itemQty(it)}</p>
                        </div>
                        <p className="font-semibold text-gray-800 shrink-0">
                          {brl(itemUnit(it) * itemQty(it))}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-600 text-center py-4 bg-gray-50 rounded-lg">
                    Nenhum item encontrado.
                  </p>
                )}
              </div>

              {/* valores */}
              <div className="border-t pt-4">
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Subtotal:</span>
                    <span className="font-semibold">{brl(subtotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Taxa de Entrega:</span>
                    <span className="font-semibold text-green-600">{brl(deliveryFee)}</span>
                  </div>
                  <div className="flex justify-between text-lg font-bold border-t pt-2">
                    <span>Total do Pedido:</span>
                    <span className="text-orange-600">{brl(total)}</span>
                  </div>
                </div>

                {/* Ganho REAL do entregador nesta entrega (líquido, já sem a taxa
                    da plataforma) — destacado pra não confundir com o frete cheio. */}
                <div className="mt-3 flex justify-between items-center rounded-lg bg-green-50 border border-green-200 px-3 py-2">
                  <span className="text-sm font-semibold text-green-800">💰 Você recebe por esta entrega</span>
                  <span className="text-lg font-extrabold text-green-700">{brl(earn)}</span>
                </div>
              </div>

              {/* MAPA DA ROTA SAIU DAQUI (13/09/2026, a pedido do Diego).
                  Eram quatro botões (Waze/Maps × loja/cliente) num modal que
                  a pessoa precisa ABRIR — enquanto a tela da corrida já tem o
                  botão "Dirigir" na alça, sempre visível e escolhendo o
                  destino sozinho pelo status do pedido.
                  Quatro botões pedindo escolha, atrás de um toque, competindo
                  com um botão que não pede escolha nenhuma: o modal perdia.
                  A navegação vive em utils/navegacao.js e continua no card da
                  lista (BotaoWaze) e na alça da entrega ativa. */}

              {/* ações */}
              <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t">
                {isAvailable ? (
                  <Button
                    onClick={handleAcceptOrder}
                    disabled={accepting || accepted}
                    className="flex-1 bg-green-600 hover:bg-green-700 text-white font-semibold min-h-[44px] py-3 text-base disabled:opacity-100"
                  >
                    {accepted ? (
                      <>
                        <CheckCircle className="mr-2 h-5 w-5" />
                        Pedido aceito!
                      </>
                    ) : accepting ? (
                      <>
                        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                        Aceitando...
                      </>
                    ) : (
                      <>
                        <CheckCircle className="mr-2 h-5 w-5" />
                        Aceitar Pedido
                      </>
                    )}
                  </Button>
                ) : null}

                {/* RECUSAR, ao lado de aceitar e claramente secundário.
                    Cinza com borda, não vermelho: recusar é uma escolha
                    legítima do entregador (moto na oficina, já indo pra casa),
                    não um erro. Vermelho ensinaria que ele está fazendo algo
                    errado ao ser honesto — e o que a gente quer é que ele diga
                    não RÁPIDO, em vez de segurar o pedido por 60 segundos. */}
                {isAvailable && !accepted ? (
                  <Button
                    onClick={handleDeclineOrder}
                    disabled={declining || accepting}
                    variant="outline"
                    className="sm:w-auto border-gray-300 text-gray-700 hover:bg-gray-50 font-semibold min-h-[44px] py-3 text-base"
                  >
                    {declining ? (
                      <>
                        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                        Recusando...
                      </>
                    ) : (
                      <>
                        <XCircle className="mr-2 h-5 w-5" />
                        Recusar
                      </>
                    )}
                  </Button>
                ) : null}

                {canChat && (
                  <button
                    onClick={() => { setChatOpen(true); setChatUnread(0); }}
                    className="w-full flex items-center justify-center gap-2 bg-white border-2 border-orange-500 text-orange-600 font-bold py-3 min-h-[44px] rounded-xl mb-2 hover:bg-orange-50 transition-colors shadow-sm relative"
                  >
                    <MessageCircle className="w-5 h-5" />
                    Chat com cliente
                    {chatUnread > 0 && (
                      <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs font-bold rounded-full min-w-[20px] h-5 flex items-center justify-center px-1">
                        {chatUnread > 9 ? '9+' : chatUnread}
                      </span>
                    )}
                  </button>
                )}

                <Button onClick={onClose} variant="outline" className="flex-1 min-h-[44px] py-3 text-base">
                  Fechar
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      <ChatModal
        orderId={order.id}
        isOpen={chatOpen}
        onClose={() => setChatOpen(false)}
        senderType="delivery"
        onUnreadChange={(n) => { if (!chatOpen) setChatUnread(n); }}
      />
    </>
  );
}
