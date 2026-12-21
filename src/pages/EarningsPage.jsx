// Ficheiro: src/pages/EarningsPage.jsx (VERSÃO TURBINADA)

import React, { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react';
import DeliveryService from '../services/deliveryService';
import { useProfile } from '../context/DeliveryProfileContext';
import { useToast } from '../context/ToastContext';
import { brl } from '../utils/dinheiro';
import { rotuloDeStatus, classeDeStatus, CLASSES_GANHOS } from '../utils/rotuloDeStatus';
// ⚠️ O recharts NÃO é importado aqui — é o maior pedaço do app (108 KB
// comprimidos) e ninguém precisa dele pra ver quanto ganhou. Ele vem no
// GraficosGanhos, sob demanda. O esqueleto é import NORMAL de propósito: ele é
// o fallback do Suspense e precisa estar pronto na hora; se viesse do mesmo
// arquivo do gráfico, arrastaria o recharts de volta pro pedaço principal.
const GraficosGanhos = lazy(() => import('../components/GraficosGanhos'));
import EsqueletoGraficos from '../components/EsqueletoGraficos';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'; // Para os cards de sumário
import { CalendarIcon, DollarSign, Truck } from 'lucide-react'; // Ícones
import { format, subDays } from 'date-fns'; // Para formatação e manipulação de datas
import { getPageCache, setPageCache } from '../lib/pageCache.js';
import { mensagemDeErro } from '../utils/mensagemDeErro.js';

const EARNINGS_CACHE_KEY = 'delivery:ganhos';

/**
 * Converte "YYYY-MM-DD" num Date à MEIA-NOITE LOCAL.
 *
 * ⚠️ 21/12/2026 — ISTO ERA UM BUG DE DINHEIRO, NÃO DE ESTILO.
 * `new Date('2026-12-01')` NÃO devolve 1º de dezembro aqui. A string só com
 * data é lida como meia-noite **UTC**, e em São Paulo (UTC-3) isso é
 * **30/11 às 21h**. Medido no app: o entregador escolhia 01/12, o próprio
 * campo voltava pra 30/11, e era 30/11 que ia pra API — um dia a menos de
 * ganhos, sem aviso nenhum.
 *
 * O mesmo acontecia no rótulo "Período:": o filtro dizia 15/12–21/12 e o
 * card embaixo dizia 14/12–20/12. Dois dias diferentes na mesma tela, sobre
 * o mesmo dinheiro — do tipo que vira reclamação de pagamento faltando.
 *
 * Passando ano/mês/dia separados, o Date nasce no fuso de quem olha, que é o
 * único que importa aqui: o entregador trabalha em dias locais, não em UTC.
 * Ver [[inksa-timestamp-sem-fuso]].
 */
const dataLocal = (ymd) => {
    if (!ymd) return null;
    const [ano, mes, dia] = String(ymd).slice(0, 10).split('-').map(Number);
    if (!ano || !mes || !dia) return null;
    return new Date(ano, mes - 1, dia);
};

// Se você usa o componente DatePicker de Shadcn/ui (ou similar)
// import { DatePicker } from '@/components/ui/date-picker'; // Ajuste o caminho se necessário
// Se não, você precisará de um input de data HTML simples ou outra biblioteca.

// Traduz e estiliza o status do pedido (mesmo padrão do DeliveryCard)

// O que o entregador REALMENTE recebe pela corrida.
//
// Antes esta tela mostrava `delivery_fee` — o frete cobrado do cliente — sob o
// rotulo "Sua corrida". Desde 10/12/2026 o repasse e frete + TAXA DE COLETA (a
// ida ate a loja, bancada pela plataforma), entao o frete ficou MENOR que o
// ganho: a tela mentiria pra menos, e nao bateria com o total somado pelo
// backend, que ja usa valor_repassado_entregador.
//
// Fallback no frete para pedidos antigos, cujo campo nasceu NULL. Mesma regra
// do DeliveryCard e do backend (delivery_stats_earnings.py).
function ganhoDaCorrida(d) {
  const liquido = parseFloat(d?.valor_repassado_entregador);
  if (isFinite(liquido) && liquido > 0) return liquido;
  return parseFloat(d?.delivery_fee || 0) || 0;
}

const StatusBadge = ({ status }) => (
    <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${classeDeStatus(status, CLASSES_GANHOS)}`}>
        {rotuloDeStatus(status)}
    </span>
);


export function EarningsPage() {
    const { profile, loading: profileLoading } = useProfile();
    const addToast = useToast();

    // Mostra os últimos dados vistos na hora (sem tela de carregamento) se já
    // visitou essa tela antes na mesma sessão, atualizando por baixo.
    const earningsCached = getPageCache(EARNINGS_CACHE_KEY);
    const [earningsData, setEarningsData] = useState(earningsCached ?? {
        periodStartDate: '',
        periodEndDate: '',
        totalEarningsPeriod: 0,
        totalDeliveriesPeriod: 0,
        dailyEarnings: [], // Para o gráfico de ganhos diários
        detailedDeliveries: [] // Para a tabela detalhada
    });
    const [loading, setLoading] = useState(!earningsCached);
    const [error, setError] = useState('');
    const hasLoadedOnceRef = useRef(!!earningsCached);

    // Estado para o período de datas
    const [startDate, setStartDate] = useState(subDays(new Date(), 6)); // Padrão: 7 dias atrás
    const [endDate, setEndDate] = useState(new Date()); // Padrão: hoje

    // Função para buscar os dados de ganhos
    const fetchEarningsData = useCallback(async () => {
        if (profileLoading || !profile?.id) {
            setLoading(false);
            return;
        }
        if (!hasLoadedOnceRef.current) setLoading(true);
        setError('');
        try {
            // Formata as datas para YYYY-MM-DD para a API
            const formattedStartDate = format(startDate, 'yyyy-MM-dd');
            const formattedEndDate = format(endDate, 'yyyy-MM-dd');

            const data = await DeliveryService.getEarningsHistory(formattedStartDate, formattedEndDate);
            setEarningsData(data);
            setPageCache(EARNINGS_CACHE_KEY, data);
        } catch (err) {
            console.error("Erro ao buscar histórico de ganhos:", err);
            setError(mensagemDeErro(err, 'Não foi possível carregar o histórico de ganhos.',
        'Sem conexão. Seus ganhos aparecem assim que o sinal voltar.'));
            addToast(mensagemDeErro(err, 'Erro ao carregar ganhos',
        'Sem conexão. Seus ganhos aparecem assim que o sinal voltar.'), 'error');
        } finally {
            setLoading(false);
            hasLoadedOnceRef.current = true;
        }
    }, [profile, profileLoading, startDate, endDate, addToast]); // Dependências: profile, datas

    useEffect(() => {
        fetchEarningsData();
    }, [fetchEarningsData]); // Dispara a busca quando fetchEarningsData muda (e, portanto, quando as datas ou profile mudam)

    // Handler para selecionar períodos pré-definidos
    const handlePeriodChange = (days) => {
        const newEndDate = new Date();
        const newStartDate = subDays(newEndDate, days - 1); // -1 para incluir o dia atual
        setStartDate(newStartDate);
        setEndDate(newEndDate);
    };

    if (profileLoading || loading) {
        return (
            <div className="p-6 bg-gray-50 min-h-screen">
                <div className="h-8 bg-gray-200 rounded-lg w-1/3 mb-2 animate-pulse" />
                <div className="h-4 bg-gray-200 rounded w-1/4 mb-8 animate-pulse" />
                <div className="flex gap-3 mb-8">
                    {[1,2,3].map(i => <div key={i} className="h-10 bg-gray-200 rounded-md w-28 animate-pulse" />)}
                </div>
                <div className="grid gap-4 md:grid-cols-3 mb-8">
                    {[1,2,3].map(i => <div key={i} className="h-28 bg-gray-200 rounded-lg animate-pulse" />)}
                </div>
                <div className="grid gap-6 lg:grid-cols-2">
                    {[1,2].map(i => <div key={i} className="h-80 bg-gray-200 rounded-lg animate-pulse" />)}
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="p-6 bg-gray-50 min-h-screen flex flex-col items-center justify-center gap-4">
                <div className="text-5xl">😕</div>
                <h2 className="text-xl font-bold text-gray-800">Erro ao carregar ganhos</h2>
                <p className="text-red-600 text-center max-w-sm">{error}</p>
                <button
                    onClick={fetchEarningsData}
                    className="px-6 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-lg font-semibold transition-colors"
                >
                    Tentar Novamente
                </button>
            </div>
        );
    }

    return (
        <div className="earnings-container p-4 sm:p-6 bg-gray-50 min-h-screen">
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-800 mb-2">Relatório de Ganhos</h1>
            <p className="text-gray-500 mb-4 sm:mb-6 text-sm sm:text-base">Veja o seu desempenho e histórico de entregas.</p>

            {/* Seleção de Período */}
            <div className="mb-6 sm:mb-8 flex flex-col gap-3 p-4 bg-white rounded-lg shadow-md">
                <span className="font-medium text-gray-700 text-sm">Filtrar por:</span>
                <div className="flex flex-wrap gap-2">
                    <button
                        onClick={() => handlePeriodChange(7)}
                        className="min-h-[44px] px-4 py-2 rounded-md bg-orange-100 text-orange-700 hover:bg-orange-200 transition-colors text-sm"
                    >
                        Últimos 7 dias
                    </button>
                    <button
                        onClick={() => handlePeriodChange(30)}
                        className="min-h-[44px] px-4 py-2 rounded-md bg-orange-100 text-orange-700 hover:bg-orange-200 transition-colors text-sm"
                    >
                        Últimos 30 dias
                    </button>
                    <button
                        onClick={() => { setStartDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1)); setEndDate(new Date()); }}
                        className="min-h-[44px] px-4 py-2 rounded-md bg-orange-100 text-orange-700 hover:bg-orange-200 transition-colors text-sm"
                    >
                        Mês Atual
                    </button>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-sm text-gray-700">
                    <CalendarIcon className="h-4 w-4 text-gray-500" />
                    <input
                        type="date"
                        value={format(startDate, 'yyyy-MM-dd')}
                        onChange={(e) => { const d = dataLocal(e.target.value); if (d) setStartDate(d); }}
                        className="p-2 border border-gray-300 rounded-md text-base flex-1 min-w-0"
                    />
                    <span>até</span>
                    <input
                        type="date"
                        value={format(endDate, 'yyyy-MM-dd')}
                        onChange={(e) => { const d = dataLocal(e.target.value); if (d) setEndDate(d); }}
                        className="p-2 border border-gray-300 rounded-md text-base flex-1 min-w-0"
                    />
                </div>
            </div>

            {/* Cards de Sumário do Período */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6 sm:mb-8">
                <Card className="shadow-lg">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-gray-600">Total de Ganhos</CardTitle>
                        {/* ⚠️ 21/12/2026 — os três cartões eram verde, azul e roxo.
                            Nenhuma dessas cores significava nada: não é escala de
                            bom/ruim, são três números neutros. Três cores fortes
                            disputando atenção fazem o olho não pousar em nenhuma, e
                            a marca (#F97316) sumia da própria tela de ganhos.
                            Agora o dinheiro leva o laranja e os outros dois ficam
                            neutros — a cor forte se gasta num lugar só. */}
                        <DollarSign className="h-5 w-5 text-orange-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-3xl font-bold text-orange-600 tabular-nums">{brl(earningsData.totalEarningsPeriod)}</div>
                        <p className="text-xs text-gray-500">
                            Período: {format(dataLocal(earningsData.periodStartDate) || startDate, 'dd/MM/yyyy')} - {format(dataLocal(earningsData.periodEndDate) || endDate, 'dd/MM/yyyy')}
                        </p>
                    </CardContent>
                </Card>
                <Card className="shadow-lg">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-gray-600">Total de Entregas</CardTitle>
                        <Truck className="h-5 w-5 text-gray-400" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-3xl font-bold text-gray-900 tabular-nums">{earningsData.totalDeliveriesPeriod}</div>
                    </CardContent>
                </Card>
                <Card className="shadow-lg">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-gray-600">Média por Entrega</CardTitle>
                        <DollarSign className="h-5 w-5 text-gray-400" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-3xl font-bold text-gray-900 tabular-nums">
                            {brl(earningsData.totalDeliveriesPeriod > 0 ? (earningsData.totalEarningsPeriod / earningsData.totalDeliveriesPeriod) : 0)}
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Gráficos — carregados DEPOIS da página (ver GraficosGanhos.jsx).
                O recharts é 108 KB comprimidos, o maior pedaço do app. Enquanto
                ele morava aqui, o entregador não via quanto ganhou antes de
                baixar a biblioteca inteira. */}
            <h2 className="text-xl sm:text-2xl font-bold text-gray-800 mb-4 sm:mb-5 border-b pb-2">Gráficos de Desempenho</h2>
            <div className="grid gap-4 sm:gap-6 lg:grid-cols-2 mb-6 sm:mb-8">
                <Suspense fallback={<EsqueletoGraficos />}>
                    <GraficosGanhos dados={earningsData.dailyEarnings} />
                </Suspense>
            </div>

            {/* Tabela Detalhada de Entregas */}
            <h2 className="text-xl sm:text-2xl font-bold text-gray-800 mb-4 sm:mb-5 border-b pb-2">Histórico Detalhado de Entregas</h2>
            {earningsData.detailedDeliveries?.length > 0 ? (
                <>
                    {/* Mobile: cada entrega vira um card (a tabela de 7 colunas
                        não cabe no celular — encolhia e embolava tudo). */}
                    <div className="space-y-3 sm:hidden">
                        {earningsData.detailedDeliveries.map(delivery => (
                            <div key={delivery.id} className="bg-white rounded-lg shadow-sm p-4">
                                <div className="flex items-start justify-between gap-2 mb-2">
                                    <div className="min-w-0">
                                        <p className="font-semibold text-gray-800 truncate">
                                            {delivery.restaurant_name || 'Restaurante'}
                                        </p>
                                        <p className="text-xs text-gray-500">
                                            {format(new Date(delivery.created_at), "dd/MM/yyyy 'às' HH:mm")}
                                        </p>
                                    </div>
                                    <StatusBadge status={delivery.status} />
                                </div>
                                <div className="flex items-center justify-between border-t border-gray-100 pt-2 mt-2">
                                    <div>
                                        <p className="text-[11px] text-gray-500 uppercase tracking-wide">Sua corrida</p>
                                        <p className="text-lg font-bold text-green-700">
                                            {brl(ganhoDaCorrida(delivery))}
                                        </p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-[11px] text-gray-500 uppercase tracking-wide">Total do pedido</p>
                                        <p className="text-sm font-semibold text-gray-700">
                                            {brl(parseFloat(delivery.total_amount || 0))}
                                        </p>
                                    </div>
                                </div>
                                {delivery.client_name && (
                                    <p className="text-xs text-gray-400 mt-2 truncate">
                                        Cliente: {delivery.client_name} · #{delivery.id?.substring(0, 8)}
                                    </p>
                                )}
                            </div>
                        ))}
                    </div>

                    {/* Desktop/tablet: tabela completa, com scroll horizontal e
                        sem quebra de linha nas células. */}
                    <Card className="shadow-lg p-0 sm:p-4 hidden sm:block">
                        <CardContent className="p-0">
                            <div className="overflow-x-auto w-full">
                                <table className="min-w-full leading-normal text-sm whitespace-nowrap">
                                    <thead>
                                        <tr className="bg-gray-100 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                                            <th className="px-5 py-3 border-b-2 border-gray-200">ID Pedido</th>
                                            <th className="px-5 py-3 border-b-2 border-gray-200">Data</th>
                                            <th className="px-5 py-3 border-b-2 border-gray-200">Restaurante</th>
                                            <th className="px-5 py-3 border-b-2 border-gray-200">Cliente</th>
                                            <th className="px-5 py-3 border-b-2 border-gray-200 text-right">Corrida (R$)</th>
                                            <th className="px-5 py-3 border-b-2 border-gray-200 text-right">Total Pedido (R$)</th>
                                            <th className="px-5 py-3 border-b-2 border-gray-200">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {earningsData.detailedDeliveries.map(delivery => (
                                            <tr key={delivery.id} className="hover:bg-gray-50">
                                                <td className="px-5 py-4 border-b border-gray-200 bg-white text-sm">
                                                    {delivery.id?.substring(0, 8)}...
                                                </td>
                                                <td className="px-5 py-4 border-b border-gray-200 bg-white text-sm">
                                                    {format(new Date(delivery.created_at), 'dd/MM/yyyy HH:mm')}
                                                </td>
                                                <td className="px-5 py-4 border-b border-gray-200 bg-white text-sm">
                                                    {delivery.restaurant_name}
                                                </td>
                                                <td className="px-5 py-4 border-b border-gray-200 bg-white text-sm">
                                                    {delivery.client_name}
                                                </td>
                                                {/* brl(), não toFixed(2): esta tabela ficou pra trás
                                                    quando os cards acima passaram a usar o formatador,
                                                    e mostrava "6.90" (sem R$ e com ponto) ao lado de
                                                    "R$ 6,90" na mesma tela. Aparece de sm pra cima:
                                                    tablet, celular deitado e a versão web. */}
                                                <td className="px-5 py-4 border-b border-gray-200 bg-white text-sm text-right tabular-nums">
                                                    {brl(ganhoDaCorrida(delivery))}
                                                </td>
                                                <td className="px-5 py-4 border-b border-gray-200 bg-white text-sm text-right tabular-nums">
                                                    {brl(parseFloat(delivery.total_amount || 0))}
                                                </td>
                                                <td className="px-5 py-4 border-b border-gray-200 bg-white text-sm">
                                                    <StatusBadge status={delivery.status} />
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </CardContent>
                    </Card>
                </>
            ) : (
                <p className="text-center text-gray-600 p-8 bg-white rounded-lg shadow-sm">
                    Nenhuma entrega concluída no período selecionado.
                </p>
            )}
        </div>
    );
}