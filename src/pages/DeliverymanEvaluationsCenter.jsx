// src/pages/DeliverymanEvaluationsCenter.jsx - VERSÃO ATUALIZADA

import React, { useState, useEffect } from 'react';
import { Star, ThumbsUp, MessageSquare, User, Clock, Award, TrendingUp, AlertCircle, Loader2 } from 'lucide-react';
import { useProfile } from '../context/DeliveryProfileContext';
import { getMyDeliveryReviews } from '../services/reviewService';
import useDeliveredOrders from '../hooks/useDeliveredOrders';
import ClientReviewForm from '../components/ClientReviewForm';
import RestaurantReviewForm from '../components/RestaurantReviewForm';
import { useToast } from '../context/ToastContext';
import { mensagemDeErro } from '../utils/mensagemDeErro.js';

// Card para uma avaliação recebida (com mais estilo)
const ReviewReceivedCard = ({ review }) => (
  <div className="bg-white p-4 rounded-lg border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
    <div className="flex items-start justify-between mb-2">
      <div className="flex items-center gap-3">
        <div className="bg-gray-100 p-2 rounded-full">
          <User className="h-4 w-4 text-gray-500" />
        </div>
        <div>
          <p className="text-sm font-semibold text-gray-800">{review.reviewer_name || 'Cliente Anônimo'}</p>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map(s => <Star key={s} className={`h-3 w-3 ${s <= review.rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-300'}`} />)}
          </div>
        </div>
      </div>
      <span className="text-xs text-gray-400">{new Date(review.created_at).toLocaleDateString('pt-BR')}</span>
    </div>
    {review.comment && <p className="text-sm text-gray-700 mt-2 pl-10 italic">"{review.comment}"</p>}
  </div>
);

export default function DeliverymanEvaluationsCenter() {
  const { profile, loading: loadingProfile } = useProfile();
  const addToast = useToast();
  const [receivedReviews, setReceivedReviews] = useState(null);
  const [loadingReceived, setLoadingReceived] = useState(true);
  const [receivedReviewsError, setReceivedReviewsError] = useState(null);
  
  // ✅ CORREÇÃO: Adiciona refetch ao hook
  const { orders: ordersToReview, loading: loadingOrders, refetch } = useDeliveredOrders(profile?.id);
  
  const [highlightOrderId, setHighlightOrderId] = useState(null);

  useEffect(() => {
    if (profile) {
      setLoadingReceived(true);
      setReceivedReviewsError(null);
      getMyDeliveryReviews()
        .then(data => setReceivedReviews(data))
        .catch(err => {
          console.error("Erro ao buscar avaliações recebidas:", err);
          setReceivedReviewsError(mensagemDeErro(err, 'Não foi possível carregar as avaliações.',
          'Sem conexão. As avaliações aparecem assim que o sinal voltar.'));
        })
        .finally(() => setLoadingReceived(false));
    }
  }, [profile]);

  if (loadingProfile) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-orange-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4 sm:p-6 lg:p-8">
      <div className="max-w-4xl mx-auto space-y-6 sm:space-y-8">
        {/* Header */}
        <div className="mb-4 sm:mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-800">Minhas Avaliações</h1>
          <p className="text-gray-500 mt-1 text-sm sm:text-base">Veja seu desempenho e avalie seus clientes.</p>
        </div>

        {/* Seção 1: Como você foi avaliado */}
        <div className="bg-white rounded-xl shadow-lg border border-gray-100 overflow-hidden">
          {/* ⚠️ 21/12/2026 — ESTA TELA NÃO TINHA UMA ÚNICA COR DA MARCA.
              Contado no arquivo: 0 ocorrências de laranja, contra 4 azuis, 4
              verdes e 3 roxos. Os dois cabeçalhos eram gradientes
              azul→índigo e verde→esmeralda; nenhuma das duas cores dizia nada,
              e o entregador saltava do laranja do app pra uma tela que parecia
              de outro produto.
              Agora o laranja fica no cabeçalho do DESEMPENHO (o assunto da
              tela) e o segundo card vai de neutro escuro — continua distinto
              do primeiro sem disputar atenção com ele.
              As estrelas amarelas e os vermelhos de erro FICAM: aqueles têm
              significado, não são decoração. */}
          <div className="bg-gradient-to-r from-orange-500 to-orange-600 p-4 sm:p-6">
            <div className="flex items-center gap-3">
              <Award className="h-5 w-5 sm:h-6 sm:w-6 text-white" />
              <h2 className="text-xl sm:text-2xl font-bold text-white">Seu Desempenho</h2>
            </div>
          </div>
          <div className="p-4 sm:p-6">
            {loadingReceived ? (
              <div className="space-y-3 animate-pulse">
                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div className="h-20 bg-gray-200 rounded-lg" />
                  <div className="h-20 bg-gray-200 rounded-lg" />
                </div>
                {[1,2,3].map(i => <div key={i} className="h-16 bg-gray-200 rounded-lg" />)}
              </div>
            ) : receivedReviewsError ? (
              <div className="flex flex-col items-center gap-3 py-8">
                <AlertCircle className="h-10 w-10 text-red-400" />
                <p className="text-red-600 text-center text-sm">{receivedReviewsError}</p>
              </div>
            ) : receivedReviews && Array.isArray(receivedReviews.reviews) && receivedReviews.reviews.length > 0 ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4 text-center mb-6">
                  <div>
                    <p className="text-4xl font-bold text-orange-600 tabular-nums">{Number(receivedReviews.average_rating || 0).toFixed(1)}</p>
                    <p className="text-sm text-gray-500">Média Geral</p>
                  </div>
                  <div>
                    <p className="text-4xl font-bold text-gray-900 tabular-nums">{receivedReviews.total_reviews || 0}</p>
                    <p className="text-sm text-gray-500">Total de Avaliações</p>
                  </div>
                </div>
                <div className="space-y-3">
                  {receivedReviews.reviews.map((review, index) => (
                    <ReviewReceivedCard key={index} review={review} />
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-center text-gray-500 py-8">Nenhuma avaliação recebida ainda.</p>
            )}
          </div>
        </div>

        {/* Seção 2: Avalie seus clientes */}
        <div className="bg-white rounded-xl shadow-lg border border-gray-100 overflow-hidden">
          <div className="bg-gradient-to-r from-slate-700 to-slate-800 p-4 sm:p-6">
            <div className="flex items-center gap-3">
              <MessageSquare className="h-5 w-5 sm:h-6 sm:w-6 text-white" />
              <h2 className="text-xl sm:text-2xl font-bold text-white">Avaliações Pendentes</h2>
            </div>
          </div>
          <div className="p-4 sm:p-6">
            {loadingOrders ? (
              <div className="space-y-3 animate-pulse">
                {[1,2].map(i => <div key={i} className="h-20 bg-gray-200 rounded-lg" />)}
              </div>
            ) : ordersToReview?.length > 0 ? (
              <div className="space-y-4">
                {ordersToReview.map(order => (
                  <div key={order.id} className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                    <div className="flex flex-wrap justify-between items-start gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-gray-800 break-words">Pedido para {order.client_name}</p>
                        <p className="text-sm text-gray-500 flex items-center gap-1.5">
                          <Clock className="h-4 w-4 shrink-0" />
                          Entregue em: {new Date(order.delivered_at || order.completed_at).toLocaleDateString('pt-BR')}
                        </p>
                      </div>
                      <button
                        onClick={() => setHighlightOrderId(highlightOrderId === order.id ? null : order.id)}
                        className={`min-h-[44px] px-4 py-2 rounded-lg font-semibold text-sm transition-all duration-200 shrink-0 ${
                          highlightOrderId === order.id
                            // Fechar é só recolher o painel: não apaga nem
                            // desfaz nada, então não merece vermelho — vermelho
                            // gasto em ação inofensiva some quando for preciso.
                            ? "bg-gray-200 hover:bg-gray-300 text-gray-700"
                            : "bg-orange-500 hover:bg-orange-600 text-white shadow-md"
                        }`}
                      >
                        {highlightOrderId === order.id ? 'Fechar' : 'Avaliar'}
                      </button>
                    </div>
                    {highlightOrderId === order.id && (
                      <div className="mt-4 pt-4 border-t border-gray-200 space-y-5">
                        {/* Cliente */}
                        <div>
                          <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">
                            🙋 Avaliar o cliente
                          </p>
                          <ClientReviewForm
                            clientId={order.client_id}
                            orderId={order.id}
                            onSuccess={() => {
                              addToast('Avaliação do cliente enviada!', 'success');
                              refetch();
                            }}
                          />
                        </div>

                        {/* Parceiro/restaurante — o entregador também avalia de
                            quem retirou o pedido (espera, organização). Antes só
                            existia o formulário do cliente aqui. */}
                        {order.restaurant_id && (
                          <div className="pt-4 border-t border-gray-200">
                            <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">
                              🍔 Avaliar o parceiro
                            </p>
                            <RestaurantReviewForm
                              restaurantId={order.restaurant_id}
                              restaurantName={order.restaurant_name}
                              orderId={order.id}
                              onSuccess={() => {
                                addToast('Avaliação do parceiro enviada!', 'success');
                                refetch();
                              }}
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center text-gray-500 py-8">Nenhum cliente para avaliar no momento. Bom trabalho!</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
