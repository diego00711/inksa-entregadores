// Os dois gráficos da tela de Ganhos, num arquivo só.
//
// ⚠️ POR QUE ELES SAÍRAM DA PÁGINA (10/09/2026)
//
// O recharts sozinho responde por quase todo o peso da EarningsPage: 388 KB
// (108 KB comprimidos), o maior pedaço do app inteiro. Enquanto ele morava
// dentro da página, o entregador não via NADA — nem o quanto ganhou, nem as
// entregas do dia — antes de baixar a biblioteca de gráfico inteira. Numa
// conexão de rua isso é uma tela vazia por vários segundos, pra ver um número
// que já tinha chegado da API.
//
// Agora a página carrega e mostra os números na hora; o gráfico entra depois,
// no lugar reservado pra ele. Quem só quer conferir quanto fez no dia não
// espera por biblioteca nenhuma.
//
// O espaço reservado vive em EsqueletoGraficos.jsx, num arquivo SEPARADO —
// ver o aviso lá. Daqui só vem a altura, pra que os dois combinem sempre.
import React from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, BarChart, Bar,
} from 'recharts';
import { format } from 'date-fns';
import { Card, CardTitle } from '@/components/ui/card';
import { TrendingUp } from 'lucide-react';
import { ALTURA_GRAFICO as ALTURA } from './EsqueletoGraficos';
import { brl, brlSemCentavos } from '../utils/dinheiro';

// ⚠️ NÃO USE `new Date('2026-09-05')` AQUI. Data pura em ISO é interpretada
// como MEIA-NOITE EM UTC; no nosso fuso (UTC-3) isso volta pro dia anterior, e
// o eixo saía um dia atrasado — o ganho de segunda aparecia como domingo. O bug
// já existia antes de os gráficos virem pra este arquivo; apareceu ao medir com
// datas conhecidas (mandei 05, 06 e 07/09 e o eixo rotulou 04, 05 e 06).
//
// Aqui a string já vem no formato do banco (YYYY-MM-DD), então recortar é mais
// honesto que converter: não existe fuso envolvido num rótulo de dia.
const dia = (tick) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(tick ?? ''));
  if (m) return `${m[3]}/${m[2]}`;
  // Formato inesperado (timestamp completo, Date): aí sim converte.
  try { return format(new Date(tick), 'dd/MM'); } catch { return tick; }
};

export default function GraficosGanhos({ dados }) {
  const lista = Array.isArray(dados) ? dados : [];

  // ⚠️ 21/12/2026 — SEM DADO, NÃO SE DESENHA GRÁFICO.
  // Antes os dois quadros vinham completos mesmo com zero entregas no
  // período: eixo, grade e uma escala INVENTADA de R$ 0 a R$ 4 (o recharts
  // chuta um domínio quando todos os valores são zero). Quem batia o olho
  // via movimento perto de R$ 4 e precisava ler a escala pra descobrir que
  // não tinha nada. Eram ~700px de tela pra dizer "zero".
  // Grade vazia não é neutra: ela sugere um dado que não existe.
  const temDado = lista.some(
    (d) => Number(d?.total_earned_daily) > 0 || Number(d?.total_deliveries_daily) > 0
  );

  if (!temDado) {
    return (
      <Card className="shadow-sm p-6 lg:col-span-2">
        <div className="flex flex-col items-center text-center gap-1 py-2">
          <TrendingUp className="h-8 w-8 text-gray-300" strokeWidth={1.5} />
          <p className="text-gray-700 font-medium mt-1">Sem entregas neste período</p>
          <p className="text-gray-500 text-sm">
            O gráfico aparece assim que você concluir a primeira.
          </p>
        </div>
      </Card>
    );
  }

  return (
    <>
      <Card className="shadow-lg p-4">
        <CardTitle className="text-lg font-semibold mb-4 text-gray-700">Ganhos Diários</CardTitle>
        <ResponsiveContainer width="100%" height={ALTURA}>
          <LineChart data={lista}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
            <XAxis dataKey="earning_date" tickFormatter={dia} />
            {/* Eixo SEM centavos, tooltip COM: cinco rótulos "R$ 1.234,56"
                empilhados na lateral de um celular só roubam largura do
                gráfico. O valor exato quem quer, toca na barra. */}
            <YAxis tickFormatter={(tick) => brlSemCentavos(tick)} />
            <Tooltip formatter={(value) => [brl(value), 'Ganhos']} />
            <Legend />
            {/* Laranja da marca (#F97316): o dinheiro é o assunto da tela, e
                é onde a cor forte deve ser gasta. Era verde, sem significado. */}
            <Line type="monotone" dataKey="total_earned_daily" stroke="#F97316"
                  strokeWidth={2.5} activeDot={{ r: 8 }} name="Ganhos" />
          </LineChart>
        </ResponsiveContainer>
      </Card>

      <Card className="shadow-lg p-4">
        <CardTitle className="text-lg font-semibold mb-4 text-gray-700">Entregas Diárias</CardTitle>
        <ResponsiveContainer width="100%" height={ALTURA}>
          <BarChart data={lista}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
            <XAxis dataKey="earning_date" tickFormatter={dia} />
            <YAxis />
            <Tooltip formatter={(value) => [value, 'Entregas']} />
            <Legend />
            {/* Contagem em neutro escuro de propósito: ela acompanha o
                dinheiro, não disputa com ele. Era azul. */}
            <Bar dataKey="total_deliveries_daily" fill="#475569"
                 radius={[4, 4, 0, 0]} name="Entregas" />
          </BarChart>
        </ResponsiveContainer>
      </Card>
    </>
  );
}
